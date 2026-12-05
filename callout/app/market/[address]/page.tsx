"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  Flame,
  RefreshCw,
  Shield,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  decodeName,
  type CommitPositionAccount,
  type CommitmentVaultAccount,
  type MarketAccount,
  type SwapDirection,
} from "@pm-amm/sdk";
import { i80f48ToNumber } from "@pm-amm/sdk/math";
import { Header } from "@/components/Header";
import { ReceiptCard } from "@/components/ReceiptCard";
import { useCallOut } from "@/components/Providers";
import {
  SUPPORTED_ASSETS,
  USDC_DECIMALS,
  explorerAddressUrl,
  explorerTxUrl,
  parsePythCallName,
  shortenAddress,
} from "@/lib/constants";
import {
  fetchUserCommitPosition,
  fetchUserMarketBalances,
  formatCountdown,
  formatPmAmmError,
  getReadOnlyClient,
  getSignerClient,
  type UserMarketBalances,
} from "@/lib/pm-amm";
import { marketState, minOutput, quoteSwap } from "@/lib/pm-amm-helpers";
import type { LivePriceResult } from "@/app/api/price/route";

export default function MarketOrVaultPage() {
  const params = useParams<{ address: string }>();
  const router = useRouter();
  const wallet = useWallet();
  const { balances, refreshBalances } = useCallOut();

  const address = params.address;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [market, setMarket] = useState<MarketAccount | null>(null);
  const [vault, setVault] = useState<CommitmentVaultAccount | null>(null);
  const [userMarketBal, setUserMarketBal] = useState<UserMarketBalances | null>(null);
  const [userCommitPos, setUserCommitPos] = useState<CommitPositionAccount | null>(null);
  const [spotPrice, setSpotPrice] = useState<LivePriceResult | null>(null);

  // Trade / Commit state
  const [tradeDir, setTradeDir] = useState<SwapDirection>("usdcToYes");
  const [amountInput, setAmountInput] = useState<string>("5");
  const [commitSide, setCommitSide] = useState<"yes" | "no">("yes");
  const [lpDepositAmt, setLpDepositAmt] = useState<string>("10");
  const [redeemAmt, setRedeemAmt] = useState<string>("1");

  const [txPending, setTxPending] = useState(false);
  const [lastTx, setLastTx] = useState<string | null>(null);
  const [txError, setTxError] = useState<string | null>(null);

  const loadAccount = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const pk = new PublicKey(address);
      const client = getReadOnlyClient();
      const [m, v] = await Promise.all([
        client.fetchMarket(pk).catch(() => null),
        client.fetchVault(pk).catch(() => null),
      ]);

      if (!m && !v) {
        setError("Account not found as a pm-AMM Market or Commitment Vault on Devnet.");
        setMarket(null);
        setVault(null);
        return;
      }

      setMarket(m);
      setVault(v);

      const title = m ? decodeName(m.name) : v ? decodeName(v.name) : "";
      const pythMeta = parsePythCallName(title);
      if (pythMeta) {
        fetch(`/api/price?symbol=${pythMeta.asset}`, { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d) setSpotPrice(d as LivePriceResult);
          })
          .catch(() => {});
      }

      if (wallet.publicKey) {
        if (m) {
          const bal = await fetchUserMarketBalances(m, pk, wallet.publicKey);
          setUserMarketBal(bal);
        }
        if (v) {
          const pos = await fetchUserCommitPosition(pk, wallet.publicKey);
          setUserCommitPos(pos);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid Devnet address");
    } finally {
      setLoading(false);
    }
  }, [address, wallet.publicKey]);

  useEffect(() => {
    loadAccount();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") loadAccount();
    }, 15_000);
    return () => clearInterval(id);
  }, [loadAccount]);

  const runTx = async (fn: () => Promise<string>, onDone?: () => void) => {
    setTxError(null);
    setTxPending(true);
    try {
      const sig = await fn();
      setLastTx(sig);
      await Promise.all([loadAccount(), refreshBalances()]);
      onDone?.();
    } catch (err) {
      setTxError(formatPmAmmError(err));
    } finally {
      setTxPending(false);
    }
  };

  // Market derived state
  const mState = useMemo(() => (market ? marketState(market) : null), [market]);
  const quote = useMemo(() => {
    if (!market || !mState || mState.resolved || mState.expired) return null;
    const raw = Math.floor((Number(amountInput) || 0) * 10 ** USDC_DECIMALS);
    if (raw <= 0) return null;
    try {
      return quoteSwap(market, tradeDir, raw);
    } catch {
      return null;
    }
  }, [market, mState, amountInput, tradeDir]);

  const title = market
    ? decodeName(market.name)
    : vault
    ? decodeName(vault.name)
    : "Loading...";
  const pythMeta = parsePythCallName(title);

  return (
    <div className="min-h-screen flex flex-col bg-[#071A14]">
      <Header />

      <main className="mx-auto w-full max-w-5xl flex-1 min-w-0 px-4 py-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to CallOut Feed
          </Link>
          <div className="flex items-center gap-2">
            <a
              href={explorerAddressUrl(address)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-sky-400 hover:underline"
            >
              Explorer <ExternalLink className="h-3 w-3" />
            </a>
            <button
              type="button"
              onClick={loadAccount}
              className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 hover:text-white cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300">
            {error}
          </div>
        )}

        {txError && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            {txError}
          </div>
        )}

        {lastTx && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300 flex flex-wrap items-center justify-between gap-2">
            <span>Transaction confirmed on Solana Devnet!</span>
            <a
              href={explorerTxUrl(lastTx)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sky-400 underline font-mono break-all"
            >
              {shortenAddress(lastTx, 6)} <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          </div>
        )}

        {/* Pyth Live Tracker Banner */}
        {pythMeta && (
          <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-300">
                <Sparkles className="h-4 w-4 shrink-0" />
                Pyth Price Call ({SUPPORTED_ASSETS[pythMeta.asset].pair})
              </div>
              <div className="text-xs text-zinc-300 break-words">
                Target:{" "}
                <strong className="font-mono text-white">
                  {pythMeta.direction} ${pythMeta.strike.toFixed(SUPPORTED_ASSETS[pythMeta.asset].decimals)}
                </strong>
                {pythMeta.expiryTs && (
                  <span className="ml-2 text-zinc-400">
                    @ {new Date(pythMeta.expiryTs * 1000).toUTCString()}
                  </span>
                )}
              </div>
              <div className="font-mono text-[10px] text-zinc-400 break-all">
                Feed ID: 0x{pythMeta.feedId}
              </div>
            </div>

            {spotPrice && (
              <div className="text-right">
                <div className="text-[11px] text-zinc-400">
                  Live Spot ({spotPrice.source.toUpperCase()})
                </div>
                <div className="font-mono text-lg font-bold text-emerald-300">
                  ${spotPrice.price.toFixed(SUPPORTED_ASSETS[pythMeta.asset].decimals)}
                </div>
                <div className="font-mono text-[11px] text-zinc-300">
                  Distance:{" "}
                  {(((spotPrice.price - pythMeta.strike) / pythMeta.strike) * 100).toFixed(2)}%
                </div>
              </div>
            )}
          </div>
        )}

        {/* COMMITMENT VAULT VIEW */}
        {vault && (
          <VaultDetailSection
            vaultAddress={address}
            vault={vault}
            title={title}
            pythMeta={pythMeta}
            userCommitPos={userCommitPos}
            commitSide={commitSide}
            setCommitSide={setCommitSide}
            amountInput={amountInput}
            setAmountInput={setAmountInput}
            usdcBalance={balances.usdc}
            txPending={txPending}
            lastTx={lastTx}
            onCommit={() =>
              runTx(async () => {
                const client = getSignerClient(wallet);
                return client.send.vaultCommit(
                  new PublicKey(address),
                  commitSide,
                  Number(amountInput)
                );
              })
            }
            onLaunch={() =>
              runTx(async () => {
                const client = getSignerClient(wallet);
                const res = await client.send.launchVaultMarket(new PublicKey(address));
                router.push(`/market/${res.marketPda}`);
                return res.signature;
              })
            }
            onClaimLp={() =>
              runTx(async () => {
                const client = getSignerClient(wallet);
                return client.send.claimCommitter(new PublicKey(address), vault.market);
              })
            }
            onRefund={() =>
              runTx(async () => {
                const client = getSignerClient(wallet);
                return client.send.refundCommit(new PublicKey(address));
              })
            }
          />
        )}

        {/* LIVE PM-AMM MARKET VIEW */}
        {market && mState && (
          <MarketDetailSection
            marketAddress={address}
            market={market}
            mState={mState}
            title={title}
            pythMeta={pythMeta}
            spotPrice={spotPrice}
            userBal={userMarketBal}
            usdcBalance={balances.usdc}
            walletPubkey={wallet.publicKey?.toBase58() ?? null}
            tradeDir={tradeDir}
            setTradeDir={setTradeDir}
            amountInput={amountInput}
            setAmountInput={setAmountInput}
            quote={quote}
            lpDepositAmt={lpDepositAmt}
            setLpDepositAmt={setLpDepositAmt}
            redeemAmt={redeemAmt}
            setRedeemAmt={setRedeemAmt}
            txPending={txPending}
            lastTx={lastTx}
            onSwap={() =>
              runTx(async () => {
                if (!quote) throw new Error("Enter a valid swap amount");
                const client = getSignerClient(wallet);
                const rawIn = Math.floor(Number(amountInput) * 10 ** USDC_DECIMALS);
                return client.send.swap(
                  new PublicKey(address),
                  tradeDir,
                  rawIn,
                  minOutput(quote)
                );
              })
            }
            onRedeemPair={() =>
              runTx(async () => {
                const client = getSignerClient(wallet);
                const raw = Math.floor(Number(redeemAmt) * 10 ** USDC_DECIMALS);
                return client.send.redeemPair(new PublicKey(address), raw);
              })
            }
            onDepositLp={() =>
              runTx(async () => {
                const client = getSignerClient(wallet);
                return client.send.depositLiquidity(
                  new PublicKey(address),
                  Number(lpDepositAmt)
                );
              })
            }
            onWithdrawLp={() =>
              runTx(async () => {
                if (!userMarketBal?.lpPosition) throw new Error("No LP position");
                const client = getSignerClient(wallet);
                return client.send.withdrawLiquidity(
                  new PublicKey(address),
                  userMarketBal.lpPosition.shares
                );
              })
            }
            onClaimResiduals={() =>
              runTx(async () => {
                const client = getSignerClient(wallet);
                return client.send.claimLpResiduals(new PublicKey(address));
              })
            }
            onResolve={(side) =>
              runTx(async () => {
                const client = getSignerClient(wallet);
                return client.send.resolveMarket(new PublicKey(address), side);
              })
            }
            onClaimWinnings={() =>
              runTx(async () => {
                const client = getSignerClient(wallet);
                return client.send.claimWinnings(new PublicKey(address));
              })
            }
          />
        )}
      </main>
    </div>
  );
}

function VaultDetailSection({
  vaultAddress,
  vault,
  title,
  pythMeta,
  userCommitPos,
  commitSide,
  setCommitSide,
  amountInput,
  setAmountInput,
  usdcBalance,
  txPending,
  lastTx,
  onCommit,
  onLaunch,
  onClaimLp,
  onRefund,
}: {
  vaultAddress: string;
  vault: CommitmentVaultAccount;
  title: string;
  pythMeta: ReturnType<typeof parsePythCallName>;
  userCommitPos: CommitPositionAccount | null;
  commitSide: "yes" | "no";
  setCommitSide: (s: "yes" | "no") => void;
  amountInput: string;
  setAmountInput: (s: string) => void;
  usdcBalance: number;
  txPending: boolean;
  lastTx: string | null;
  onCommit: () => void;
  onLaunch: () => void;
  onClaimLp: () => void;
  onRefund: () => void;
}) {
  const yesUsdc = vault.yesTotal.toNumber() / 10 ** USDC_DECIMALS;
  const noUsdc = vault.noTotal.toNumber() / 10 ** USDC_DECIMALS;
  const totalUsdc = yesUsdc + noUsdc;
  const minTotalUsdc = vault.minTotal.toNumber() / 10 ** USDC_DECIMALS;
  const yesPct = totalUsdc > 0 ? Math.round((yesUsdc / totalUsdc) * 100) : 50;
  const pctTarget = minTotalUsdc > 0 ? Math.min(100, (totalUsdc / minTotalUsdc) * 100) : 100;
  const now = Math.floor(Date.now() / 1000);
  const commitSecsLeft = Math.max(0, vault.commitEndTs.toNumber() - now);
  const thresholdMet = totalUsdc >= minTotalUsdc;
  const canLaunch = !vault.launched && thresholdMet;
  const canRefund = !vault.launched && commitSecsLeft === 0 && !thresholdMet;

  const userYes = userCommitPos ? userCommitPos.yesAmount.toNumber() / 10 ** USDC_DECIMALS : 0;
  const userNo = userCommitPos ? userCommitPos.noAmount.toNumber() / 10 ** USDC_DECIMALS : 0;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300 border border-amber-500/30">
            <Flame className="h-3.5 w-3.5" />
            Commitment Vault
          </span>
          <span className="font-mono text-xs text-zinc-400">
            {vault.launched
              ? "Launched to pm-AMM"
              : commitSecsLeft > 0
              ? `Commit window: ${formatCountdown(vault.commitEndTs.toNumber(), now)}`
              : "Commit window closed"}
          </span>
        </div>

        <h1 className="text-xl font-bold text-white break-words">{title}</h1>

        {!pythMeta && (
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-300 flex items-center gap-2">
            <Shield className="h-4 w-4 text-amber-400 shrink-0" />
            <span>
              Resolution Authority:{" "}
              <Link
                href={`/profile/${vault.authority.toBase58()}`}
                className="font-mono text-sky-400 underline"
              >
                {vault.authority.toBase58()}
              </Link>
            </span>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-zinc-400">
              Pool Target:{" "}
              <strong className="font-mono text-white">
                ${totalUsdc.toFixed(2)} / ${minTotalUsdc.toFixed(2)} mUSDC
              </strong>
            </span>
            <span className="font-mono text-amber-300">{pctTarget.toFixed(0)}% funded</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full bg-amber-400 transition-all" style={{ width: `${pctTarget}%` }} />
          </div>
          <div className="flex justify-between font-mono text-xs">
            <span className="text-emerald-400">YES: ${yesUsdc.toFixed(2)} ({yesPct}%)</span>
            <span className="text-rose-400">NO: ${noUsdc.toFixed(2)} ({100 - yesPct}%)</span>
          </div>
        </div>

        {vault.launched && (
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href={`/market/${vault.market.toBase58()}`}
              className="rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
            >
              Go to Live pm-AMM Market →
            </Link>
            {userCommitPos && !userCommitPos.claimed && (userYes > 0 || userNo > 0) && (
              <button
                type="button"
                disabled={txPending}
                onClick={onClaimLp}
                className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
              >
                Claim LP Shares
              </button>
            )}
          </div>
        )}

        {!vault.launched && (
          <div className="grid gap-4 md:grid-cols-2 pt-2">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 space-y-3">
              <div className="text-xs font-bold text-zinc-200">
                Commit Liquidity (Sets Opening Odds)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCommitSide("yes")}
                  className={`rounded-xl py-2 text-xs font-bold border cursor-pointer ${
                    commitSide === "yes"
                      ? "border-emerald-500 bg-emerald-500/20 text-emerald-300"
                      : "border-zinc-800 text-zinc-400"
                  }`}
                >
                  Commit YES
                </button>
                <button
                  type="button"
                  onClick={() => setCommitSide("no")}
                  className={`rounded-xl py-2 text-xs font-bold border cursor-pointer ${
                    commitSide === "no"
                      ? "border-rose-500 bg-rose-500/20 text-rose-300"
                      : "border-zinc-800 text-zinc-400"
                  }`}
                >
                  Commit NO
                </button>
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                  <span>Amount (mUSDC)</span>
                  <span>Bal: {usdcBalance.toFixed(2)}</span>
                </div>
                <input
                  type="number"
                  min="0.1"
                  step="any"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 font-mono text-sm text-white"
                />
              </div>
              <button
                type="button"
                disabled={txPending || commitSecsLeft === 0}
                onClick={onCommit}
                className="w-full rounded-xl bg-amber-400 py-2.5 text-xs font-bold text-zinc-950 hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
              >
                {txPending ? "Confirming..." : `Commit ${amountInput} mUSDC on ${commitSide.toUpperCase()}`}
              </button>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 flex flex-col justify-between space-y-3">
              <div className="space-y-1.5 text-xs">
                <div className="font-bold text-zinc-200">Your Commit Position</div>
                <div className="font-mono text-emerald-400">YES Committed: ${userYes.toFixed(2)}</div>
                <div className="font-mono text-rose-400">NO Committed: ${userNo.toFixed(2)}</div>
              </div>

              <div className="space-y-2">
                {canLaunch && (
                  <button
                    type="button"
                    disabled={txPending}
                    onClick={onLaunch}
                    className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
                  >
                    Launch Live pm-AMM Pool
                  </button>
                )}
                {canRefund && (userYes > 0 || userNo > 0) && (
                  <button
                    type="button"
                    disabled={txPending}
                    onClick={onRefund}
                    className="w-full rounded-xl border border-rose-500/40 bg-rose-500/15 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                  >
                    Claim 1:1 Refund (${(userYes + userNo).toFixed(2)} mUSDC)
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <ReceiptCard
        address={vaultAddress}
        title={title}
        yesPct={yesPct}
        statusLabel={vault.launched ? "VAULT LAUNCHED" : "COMMITMENT VAULT"}
        lastTx={lastTx}
        positionSummary={
          userYes + userNo > 0
            ? `Staked: $${userYes.toFixed(2)} YES / $${userNo.toFixed(2)} NO`
            : null
        }
      />
    </div>
  );
}

function MarketDetailSection({
  marketAddress,
  market,
  mState,
  title,
  pythMeta,
  spotPrice,
  userBal,
  usdcBalance,
  walletPubkey,
  tradeDir,
  setTradeDir,
  amountInput,
  setAmountInput,
  quote,
  lpDepositAmt,
  setLpDepositAmt,
  redeemAmt,
  setRedeemAmt,
  txPending,
  lastTx,
  onSwap,
  onRedeemPair,
  onDepositLp,
  onWithdrawLp,
  onClaimResiduals,
  onResolve,
  onClaimWinnings,
}: {
  marketAddress: string;
  market: MarketAccount;
  mState: ReturnType<typeof marketState>;
  title: string;
  pythMeta: ReturnType<typeof parsePythCallName>;
  spotPrice: LivePriceResult | null;
  userBal: UserMarketBalances | null;
  usdcBalance: number;
  walletPubkey: string | null;
  tradeDir: SwapDirection;
  setTradeDir: (d: SwapDirection) => void;
  amountInput: string;
  setAmountInput: (s: string) => void;
  quote: ReturnType<typeof quoteSwap> | null;
  lpDepositAmt: string;
  setLpDepositAmt: (s: string) => void;
  redeemAmt: string;
  setRedeemAmt: (s: string) => void;
  txPending: boolean;
  lastTx: string | null;
  onSwap: () => void;
  onRedeemPair: () => void;
  onDepositLp: () => void;
  onWithdrawLp: () => void;
  onClaimResiduals: () => void;
  onResolve: (side: "yes" | "no") => void;
  onClaimWinnings: () => void;
}) {
  const yesPct = Math.round(mState.price * 100);
  const noPct = 100 - yesPct;
  const lZero = i80f48ToNumber(market.lZero);
  const decayPct = lZero > 0 ? Math.min(100, (mState.lEff / (lZero * Math.sqrt(Math.max(market.endTs.toNumber() - market.startTs.toNumber(), 1)))) * 100) : 0;
  const isAuthority = walletPubkey === market.authority.toBase58();

  const pythSuggestedWinner: "yes" | "no" | null =
    pythMeta && spotPrice
      ? pythMeta.direction === ">"
        ? spotPrice.price > pythMeta.strike
          ? "yes"
          : "no"
        : spotPrice.price < pythMeta.strike
        ? "yes"
        : "no"
      : null;

  return (
    <div className="space-y-5">
      {/* Market Header Card */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 border border-emerald-500/30">
              <TrendingUp className="h-3.5 w-3.5" />
              pm-AMM Pool
            </span>
            <Link
              href={`/profile/${market.authority.toBase58()}`}
              className="text-xs text-zinc-400 hover:text-sky-400"
            >
              Creator: <span className="font-mono">{shortenAddress(market.authority.toBase58())}</span>
            </Link>
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-xs text-zinc-300">
            <Clock className="h-3.5 w-3.5 text-zinc-400" />
            {mState.resolved
              ? `Resolved: ${mState.winner?.toUpperCase()}`
              : mState.expired
              ? "Expired — Ready to Resolve"
              : formatCountdown(market.endTs.toNumber())}
          </span>
        </div>

        <h1 className="text-xl font-bold text-white break-words">{title}</h1>

        <div className="space-y-2">
          <div className="flex justify-between font-mono text-sm font-bold">
            <span className="text-emerald-400">YES {yesPct}%</span>
            <span className="text-rose-400">NO {noPct}%</span>
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-rose-500/40">
            <div className="h-full bg-emerald-400 transition-all" style={{ width: `${yesPct}%` }} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 pt-1 text-xs">
          <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-2.5">
            <div className="text-[10px] text-zinc-500 uppercase">L_eff Decay</div>
            <div className="font-mono font-semibold text-zinc-200">{decayPct.toFixed(1)}%</div>
          </div>
          <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-2.5">
            <div className="text-[10px] text-zinc-500 uppercase">Pool TVL</div>
            <div className="font-mono font-semibold text-zinc-200">
              ${(Math.max(mState.x, mState.y) / 10 ** USDC_DECIMALS).toFixed(2)}
            </div>
          </div>
          <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-2.5">
            <div className="text-[10px] text-zinc-500 uppercase">Your YES</div>
            <div className="font-mono font-semibold text-emerald-400">
              {userBal ? userBal.yesBalance.toFixed(2) : "0.00"}
            </div>
          </div>
          <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-2.5">
            <div className="text-[10px] text-zinc-500 uppercase">Your NO</div>
            <div className="font-mono font-semibold text-rose-400">
              {userBal ? userBal.noBalance.toFixed(2) : "0.00"}
            </div>
          </div>
        </div>
      </div>

      {/* Trading & LP Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Atomic Trade Panel */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white">Trade Outcome</h2>
            <span className="text-[11px] text-zinc-400">2% fee (1% DAO / 1% Creator)</span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: "usdcToYes", label: "Buy YES" },
                { id: "usdcToNo", label: "Buy NO" },
                { id: "yesToUsdc", label: "Sell YES" },
                { id: "noToUsdc", label: "Sell NO" },
              ] as { id: SwapDirection; label: string }[]
            ).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setTradeDir(d.id)}
                className={`rounded-xl py-2 text-xs font-bold border cursor-pointer ${
                  tradeDir === d.id
                    ? d.id.includes("Yes")
                      ? "border-emerald-500 bg-emerald-500/20 text-emerald-300"
                      : "border-rose-500 bg-rose-500/20 text-rose-300"
                    : "border-zinc-800 bg-zinc-950 text-zinc-400"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
              <span>
                Amount ({tradeDir.startsWith("usdc") ? "mUSDC" : tradeDir.startsWith("yes") ? "YES" : "NO"})
              </span>
              <span>
                Bal:{" "}
                {tradeDir.startsWith("usdc")
                  ? usdcBalance.toFixed(2)
                  : tradeDir.startsWith("yes")
                  ? (userBal?.yesBalance ?? 0).toFixed(2)
                  : (userBal?.noBalance ?? 0).toFixed(2)}
              </span>
            </div>
            <input
              type="number"
              min="0.01"
              step="any"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white"
            />
          </div>

          {quote && (
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 space-y-1 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-zinc-400">Est. Output:</span>
                <span className="text-emerald-300 font-bold">
                  {(quote.out / 10 ** USDC_DECIMALS).toFixed(4)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Avg Price:</span>
                <span className="text-zinc-200">${quote.avgPrice.toFixed(4)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Fee (2%):</span>
                <span className="text-zinc-300">
                  {(quote.fee / 10 ** USDC_DECIMALS).toFixed(4)} mUSDC
                </span>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={txPending || mState.resolved || mState.expired || !quote}
            onClick={onSwap}
            className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
          >
            {txPending ? "Executing Swap..." : "Execute Atomic Swap"}
          </button>

          {/* Redeem Pair */}
          <div className="border-t border-zinc-800 pt-3 flex items-center gap-2">
            <input
              type="number"
              min="0.1"
              step="any"
              value={redeemAmt}
              onChange={(e) => setRedeemAmt(e.target.value)}
              className="w-24 rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-white"
            />
            <button
              type="button"
              disabled={txPending}
              onClick={onRedeemPair}
              className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
            >
              Redeem YES+NO → mUSDC (0% fee)
            </button>
          </div>
        </div>

        {/* Resolution, Claim & LP Panel */}
        <div className="space-y-4">
          {/* Resolution & Claim */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-3">
            <h2 className="text-sm font-bold text-white">Resolution & Settlement</h2>

            {mState.resolved ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                  Market resolved: <strong>{mState.winner?.toUpperCase()}</strong> wins! (1 winning token = 1 mUSDC, 0% fee)
                </div>
                <button
                  type="button"
                  disabled={txPending}
                  onClick={onClaimWinnings}
                  className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
                >
                  Claim Winnings
                </button>
              </div>
            ) : (
              <div className="space-y-2 text-xs text-zinc-400">
                <p>
                  {mState.expired
                    ? "Market expired. Authority can now resolve YES or NO."
                    : "Market is active. Resolution unlocks after expiry."}
                </p>
                {pythSuggestedWinner && mState.expired && (
                  <div className="rounded-lg bg-sky-500/10 border border-sky-500/30 p-2 text-sky-300">
                    Pyth Verification: Spot (${spotPrice?.price.toFixed(2)}) vs Strike ($
                    {pythMeta?.strike}) → Suggested winner:{" "}
                    <strong>{pythSuggestedWinner.toUpperCase()}</strong>
                  </div>
                )}
                {isAuthority && mState.expired && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={txPending}
                      onClick={() => onResolve("yes")}
                      className="rounded-xl bg-emerald-500 py-2 text-xs font-bold text-zinc-950 cursor-pointer"
                    >
                      Resolve YES
                    </button>
                    <button
                      type="button"
                      disabled={txPending}
                      onClick={() => onResolve("no")}
                      className="rounded-xl bg-rose-500 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      Resolve NO
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* LP Panel */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-3">
            <h2 className="text-sm font-bold text-white">Liquidity Provider</h2>
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                step="any"
                value={lpDepositAmt}
                onChange={(e) => setLpDepositAmt(e.target.value)}
                className="w-28 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-white"
              />
              <button
                type="button"
                disabled={txPending || mState.resolved || mState.expired}
                onClick={onDepositLp}
                className="flex-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50 cursor-pointer"
              >
                Add Liquidity (mUSDC)
              </button>
            </div>
            {userBal?.lpPosition && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={txPending}
                  onClick={onWithdrawLp}
                  className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                >
                  Withdraw LP
                </button>
                <button
                  type="button"
                  disabled={txPending}
                  onClick={onClaimResiduals}
                  className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                >
                  Claim LP Yield
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <ReceiptCard
        address={marketAddress}
        title={title}
        yesPct={yesPct}
        statusLabel={mState.resolved ? `RESOLVED ${mState.winner?.toUpperCase()}` : "LIVE PM-AMM"}
        lastTx={lastTx}
        positionSummary={
          userBal && (userBal.yesBalance > 0 || userBal.noBalance > 0)
            ? `Holdings: ${userBal.yesBalance.toFixed(2)} YES / ${userBal.noBalance.toFixed(2)} NO`
            : null
        }
      />
    </div>
  );
}
