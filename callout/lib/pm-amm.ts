import { Connection, LAMPORTS_PER_SOL, PublicKey, Transaction, VersionedTransaction } from "@solana/web3.js";
import { AnchorProvider } from "@anchor-lang/core";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import {
  PmAmmClient,
  decodeName,
  mapAnchorError,
  type CommitmentVaultAccount,
  type CommitPositionAccount,
  type LpPositionAccount,
  type MarketAccount,
} from "@pm-amm/sdk";
import { i80f48ToNumber } from "@pm-amm/sdk/math";
import type { WalletContextState } from "@solana/wallet-adapter-react";
import {
  COLLATERAL_MINT,
  MARKET_ACCOUNT_SIZE,
  PM_AMM_PROGRAM_ID,
  SOLANA_RPC_URL,
  USDC_DECIMALS,
  parsePythCallName,
} from "@/lib/constants";
import { marketState } from "@/lib/pm-amm-helpers";

let sharedConnection: Connection | null = null;
let sharedReadOnlyClient: PmAmmClient | null = null;

export function getConnection(): Connection {
  if (!sharedConnection) {
    sharedConnection = new Connection(SOLANA_RPC_URL, "confirmed");
  }
  return sharedConnection;
}

export function getReadOnlyClient(): PmAmmClient {
  if (!sharedReadOnlyClient) {
    sharedReadOnlyClient = PmAmmClient.readOnly(
      getConnection(),
      PM_AMM_PROGRAM_ID,
      COLLATERAL_MINT
    );
  }
  return sharedReadOnlyClient;
}

export function getSignerClient(wallet: WalletContextState): PmAmmClient {
  if (!wallet.publicKey || !wallet.signTransaction) {
    throw new Error("Connect a Solana Devnet wallet first.");
  }
  const anchorWallet = {
    publicKey: wallet.publicKey,
    signTransaction: async <T extends Transaction | VersionedTransaction>(tx: T): Promise<T> => {
      if (!wallet.signTransaction) throw new Error("Wallet does not support signing.");
      return wallet.signTransaction(tx);
    },
    signAllTransactions: async <T extends Transaction | VersionedTransaction>(txs: T[]): Promise<T[]> => {
      if (wallet.signAllTransactions) {
        return wallet.signAllTransactions(txs);
      }
      if (!wallet.signTransaction) throw new Error("Wallet does not support signing.");
      const out: T[] = [];
      for (const tx of txs) {
        out.push(await wallet.signTransaction(tx));
      }
      return out;
    },
  };

  const provider = new AnchorProvider(getConnection(), anchorWallet as never, {
    commitment: "confirmed",
  });
  return PmAmmClient.fromProvider(provider, PM_AMM_PROGRAM_ID, COLLATERAL_MINT);
}

export function formatPmAmmError(err: unknown): string {
  const mapped = mapAnchorError(err);
  if (mapped) {
    return `${mapped.name} (${mapped.code})${mapped.msg ? `: ${mapped.msg}` : ""}`;
  }
  if (err instanceof Error) return err.message;
  return String(err);
}

export interface WalletBalances {
  sol: number;
  usdc: number;
}

export async function fetchWalletBalances(owner: PublicKey): Promise<WalletBalances> {
  const connection = getConnection();
  const usdcAta = getAssociatedTokenAddressSync(COLLATERAL_MINT, owner, true);
  const [lamports, tokenInfo] = await Promise.all([
    connection.getBalance(owner, "confirmed"),
    connection.getParsedAccountInfo(usdcAta, "confirmed"),
  ]);

  let usdc = 0;
  const parsed = tokenInfo.value?.data;
  if (parsed && typeof parsed === "object" && "parsed" in parsed) {
    const uiAmount = (parsed.parsed as { info?: { tokenAmount?: { uiAmount?: number } } })
      ?.info?.tokenAmount?.uiAmount;
    if (typeof uiAmount === "number") usdc = uiAmount;
  }

  return {
    sol: lamports / LAMPORTS_PER_SOL,
    usdc,
  };
}

export interface MarketItem {
  address: string;
  name: string;
  account: MarketAccount;
  yesPrice: number;
  endTs: number;
  secondsLeft: number;
  expired: boolean;
  resolved: boolean;
  winner: "yes" | "no" | null;
  lEff: number;
  lZero: number;
  liquidityUsdc: number;
  isCallOut: boolean;
}

export function normalizeUnixSeconds(ts: number): number {
  return ts > 1e12 ? Math.floor(ts / 1000) : Math.floor(ts);
}

export function isMarketExpired(
  market: Pick<MarketItem, "resolved" | "endTs">,
  nowSec = Math.floor(Date.now() / 1000)
): boolean {
  return market.resolved || normalizeUnixSeconds(market.endTs) <= nowSec;
}

export function isVaultExpired(
  vault: Pick<VaultItem, "launched" | "commitEndTs" | "marketEndTs" | "totalUsdc" | "minTotalUsdc">,
  nowSec = Math.floor(Date.now() / 1000)
): boolean {
  const commitEnd = normalizeUnixSeconds(vault.commitEndTs);
  const marketEnd = normalizeUnixSeconds(vault.marketEndTs);
  if (vault.launched) return true;
  if (marketEnd <= nowSec) return true;
  // If commit window ended without meeting minTotalUsdc, it is expired/refundable
  if (commitEnd <= nowSec && vault.totalUsdc < vault.minTotalUsdc) return true;
  return false;
}

export function formatCountdown(
  endTs: number,
  nowSec = Math.floor(Date.now() / 1000)
): string {
  const remaining = normalizeUnixSeconds(endTs) - nowSec;
  if (remaining <= 0) return "Expired";
  const days = Math.floor(remaining / 86400);
  const hours = Math.floor((remaining % 86400) / 3600);
  const mins = Math.floor((remaining % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  if (mins > 0) return `${mins}m left`;
  return `${remaining}s left`;
}

export interface VaultItem {
  address: string;
  name: string;
  account: CommitmentVaultAccount;
  yesUsdc: number;
  noUsdc: number;
  totalUsdc: number;
  minTotalUsdc: number;
  commitEndTs: number;
  marketEndTs: number;
  launched: boolean;
  marketAddress: string | null;
}

export interface TractionMetrics {
  activeVaults: number;
  liveMarkets: number;
  resolvedMarkets: number;
  totalCommitsAndPools: number;
  totalLiquidityUsdc: number;
  uniqueWallets: number;
}

export interface LiveFeedSnapshot {
  markets: MarketItem[];
  vaults: VaultItem[];
  metrics: TractionMetrics;
  fetchedAt: number;
}

const DEFAULT_PK = PublicKey.default.toBase58();

export async function fetchLiveFeedSnapshot(): Promise<LiveFeedSnapshot> {
  const client = getReadOnlyClient();
  const [rawMarkets, rawVaults] = await Promise.all([
    client.fetchAllMarkets(MARKET_ACCOUNT_SIZE),
    client.fetchAllVaults(),
  ]);

  const now = Math.floor(Date.now() / 1000);
  const walletSet = new Set<string>();

  let liveMarkets = 0;
  let resolvedMarkets = 0;
  let totalLiquidityUsdc = 0;

  const markets: MarketItem[] = rawMarkets.map(({ publicKey, account }) => {
    const endTs = normalizeUnixSeconds(account.endTs.toNumber());
    const st = marketState(account, now);
    const lZero = i80f48ToNumber(account.lZero);
    // Approximate pool collateral/TVL from active reserves (in 6-dp USDC)
    const liquidityUsdc = Math.max(st.x, st.y) / 10 ** USDC_DECIMALS;
    const name = decodeName(account.name);
    const expired = account.resolved || endTs <= now;
    walletSet.add(account.authority.toBase58());

    if (account.resolved) {
      resolvedMarkets += 1;
    } else if (!expired) {
      liveMarkets += 1;
      totalLiquidityUsdc += liquidityUsdc;
    }

    return {
      address: publicKey.toBase58(),
      name,
      account,
      yesPrice: st.price,
      endTs,
      secondsLeft: Math.max(0, endTs - now),
      expired,
      resolved: account.resolved,
      winner: st.winner,
      lEff: st.lEff,
      lZero,
      liquidityUsdc,
      isCallOut: Boolean(parsePythCallName(name)),
    };
  });

  // Sort: CallOut-created markets first, then live markets by soonest upcoming expiry, then archived
  markets.sort((a, b) => {
    const aLive = !isMarketExpired(a, now);
    const bLive = !isMarketExpired(b, now);
    if (aLive !== bLive) return aLive ? -1 : 1;
    if (aLive && bLive) {
      if (a.isCallOut !== b.isCallOut) return a.isCallOut ? -1 : 1;
      return a.endTs - b.endTs;
    }
    return b.endTs - a.endTs;
  });

  let activeVaults = 0;
  let totalCommitCount = 0;

  const vaults: VaultItem[] = rawVaults.map(({ publicKey, account }) => {
    const yesUsdc = account.yesTotal.toNumber() / 10 ** USDC_DECIMALS;
    const noUsdc = account.noTotal.toNumber() / 10 ** USDC_DECIMALS;
    const totalUsdc = yesUsdc + noUsdc;
    const minTotalUsdc = account.minTotal.toNumber() / 10 ** USDC_DECIMALS;
    const commitEndTs = account.commitEndTs.toNumber();
    const marketEndTs = account.marketEndTs.toNumber();
    const marketStr = account.market.toBase58();
    const marketAddress = marketStr === DEFAULT_PK ? null : marketStr;

    walletSet.add(account.authority.toBase58());
    totalCommitCount += account.commitCount;

    if (!account.launched) {
      totalLiquidityUsdc += totalUsdc;
      if (commitEndTs > now || totalUsdc >= minTotalUsdc) {
        activeVaults += 1;
      }
    }

    return {
      address: publicKey.toBase58(),
      name: decodeName(account.name),
      account,
      yesUsdc,
      noUsdc,
      totalUsdc,
      minTotalUsdc,
      commitEndTs,
      marketEndTs,
      launched: account.launched,
      marketAddress,
    };
  });

  vaults.sort((a, b) => {
    if (a.launched !== b.launched) return a.launched ? 1 : -1;
    return b.commitEndTs - a.commitEndTs;
  });

  return {
    markets,
    vaults,
    metrics: {
      activeVaults,
      liveMarkets,
      resolvedMarkets,
      totalCommitsAndPools: markets.length + totalCommitCount,
      totalLiquidityUsdc,
      uniqueWallets: walletSet.size,
    },
    fetchedAt: Date.now(),
  };
}

export interface UserMarketBalances {
  yesBalance: number;
  noBalance: number;
  yesRaw: number;
  noRaw: number;
  lpPosition: LpPositionAccount | null;
}

export async function fetchUserMarketBalances(
  market: MarketAccount,
  marketPda: PublicKey,
  owner: PublicKey
): Promise<UserMarketBalances> {
  const connection = getConnection();
  const client = getReadOnlyClient();
  const yesAta = getAssociatedTokenAddressSync(market.yesMint, owner, true);
  const noAta = getAssociatedTokenAddressSync(market.noMint, owner, true);

  const [accounts, lpPosition] = await Promise.all([
    connection.getMultipleParsedAccounts([yesAta, noAta], { commitment: "confirmed" }),
    client.fetchLpPosition(marketPda, owner).catch(() => null),
  ]);

  const parseTokenBal = (idx: number) => {
    const info = accounts.value[idx]?.data;
    if (info && typeof info === "object" && "parsed" in info) {
      const ta = (
        info.parsed as { info?: { tokenAmount?: { amount?: string; uiAmount?: number } } }
      )?.info?.tokenAmount;
      return {
        raw: Number(ta?.amount ?? 0),
        ui: Number(ta?.uiAmount ?? 0),
      };
    }
    return { raw: 0, ui: 0 };
  };

  const yes = parseTokenBal(0);
  const no = parseTokenBal(1);

  return {
    yesBalance: yes.ui,
    noBalance: no.ui,
    yesRaw: yes.raw,
    noRaw: no.raw,
    lpPosition,
  };
}

export async function fetchUserCommitPosition(
  vaultPda: PublicKey,
  owner: PublicKey
): Promise<CommitPositionAccount | null> {
  const client = getReadOnlyClient();
  return client.fetchCommitPosition(vaultPda, owner).catch(() => null);
}
