import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
} from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { PmAmmClient, decodeName } from "@pm-amm/sdk";
import { formatPythCallName, SUPPORTED_ASSETS } from "../lib/constants.ts";
import { marketState, minOutput, quoteSwap } from "../lib/pm-amm-helpers.ts";

const require = createRequire(import.meta.url);
const { AnchorProvider, Wallet } = require("@anchor-lang/core") as typeof import("@anchor-lang/core");

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function decodeBase58(input: string): Uint8Array {
  const bytes = [0];
  for (const ch of input.trim()) {
    const val = BASE58_ALPHABET.indexOf(ch);
    if (val < 0) throw new Error("Invalid Base58 character in PRIVATE_KEY");
    let carry = val;
    for (let j = 0; j < bytes.length; j++) {
      carry += bytes[j] * 58;
      bytes[j] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  for (const ch of input.trim()) {
    if (ch !== "1") break;
    bytes.push(0);
  }
  return new Uint8Array(bytes.reverse());
}

function loadEnvFileSilent(path: string): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    const raw = readFileSync(path, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^([^#=]+)=(.*)$/);
      if (m) out[m[1].trim()] = m[2].trim();
    }
  } catch {
    // ignore missing file
  }
  return out;
}

function loadKeypairFromEnv(): Keypair {
  const rootEnv = loadEnvFileSilent(resolve(process.cwd(), "../.env"));
  const localEnv = loadEnvFileSilent(resolve(process.cwd(), ".env.local"));
  const rawKey =
    process.env.PRIVATE_KEY ||
    localEnv.PRIVATE_KEY ||
    rootEnv.PRIVATE_KEY;

  if (!rawKey) {
    throw new Error("PRIVATE_KEY not found in ../.env or .env.local");
  }

  const trimmed = rawKey.trim().replace(/^["']|["']$/g, "");
  if (trimmed.startsWith("[")) {
    const arr = JSON.parse(trimmed) as number[];
    return Keypair.fromSecretKey(Uint8Array.from(arr));
  }
  const hexClean = trimmed.startsWith("0x") ? trimmed.slice(2) : trimmed;
  if (/^[0-9a-fA-F]{64}$/.test(hexClean)) {
    return Keypair.fromSeed(Uint8Array.from(Buffer.from(hexClean, "hex")));
  }
  if (/^[0-9a-fA-F]{128}$/.test(hexClean)) {
    return Keypair.fromSecretKey(Uint8Array.from(Buffer.from(hexClean, "hex")));
  }
  return Keypair.fromSecretKey(decodeBase58(trimmed));
}

async function getBalances(connection: Connection, owner: PublicKey, mint: PublicKey) {
  const ata = getAssociatedTokenAddressSync(mint, owner, true);
  const [lamports, tokenInfo] = await Promise.all([
    connection.getBalance(owner, "confirmed"),
    connection.getParsedAccountInfo(ata, "confirmed"),
  ]);
  let usdc = 0;
  const parsed = tokenInfo.value?.data;
  if (parsed && typeof parsed === "object" && "parsed" in parsed) {
    const ui = (parsed.parsed as { info?: { tokenAmount?: { uiAmount?: number } } })?.info?.tokenAmount?.uiAmount;
    if (typeof ui === "number") usdc = ui;
  }
  return { sol: lamports / LAMPORTS_PER_SOL, usdc };
}

async function main() {
  const localEnv = loadEnvFileSilent(resolve(process.cwd(), ".env.local"));
  const rpcUrl = localEnv.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";
  const programId = new PublicKey(
    localEnv.NEXT_PUBLIC_PM_AMM_PROGRAM_ID || "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y"
  );
  const collateralMint = new PublicKey(
    localEnv.NEXT_PUBLIC_COLLATERAL_MINT || "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"
  );
  const baseUrl = "http://localhost:3011";

  const keypair = loadKeypairFromEnv();
  const connection = new Connection(rpcUrl, "confirmed");
  const provider = new AnchorProvider(connection, new Wallet(keypair), {
    commitment: "confirmed",
  });
  const client = PmAmmClient.fromProvider(provider, programId, collateralMint);

  console.log("=== STEP 1: Faucet & Balance Check ===");
  console.log("Wallet PublicKey:", keypair.publicKey.toBase58());
  const before = await getBalances(connection, keypair.publicKey, collateralMint);
  console.log(`Before: SOL=${before.sol.toFixed(4)}, mUSDC=${before.usdc.toFixed(2)}`);

  if (before.usdc < 50) {
    const faucetRes = await fetch(`${baseUrl}/api/faucet`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ wallet: keypair.publicKey.toBase58() }),
    });
    const faucetJson = (await faucetRes.json()) as {
      ok?: boolean;
      signature?: string;
      amount?: number;
      sol?: number;
      error?: string;
      message?: string;
    };
    console.log(`Faucet HTTP ${faucetRes.status}:`, JSON.stringify(faucetJson));
  } else {
    console.log("Skipping faucet call (mUSDC already >= 50).");
  }

  if (before.sol < 0.05) {
    throw new Error(`Insufficient Devnet SOL (${before.sol.toFixed(4)}). Fund wallet first.`);
  }

  console.log("\n=== STEP 2: Create 1-Hour Pyth Price Call (Vault) + Commit YES ===");
  const priceRes = await fetch(`${baseUrl}/api/price?symbol=SOL`);
  if (!priceRes.ok) throw new Error(`GET /api/price failed with ${priceRes.status}`);
  const priceData = (await priceRes.json()) as {
    symbol: string;
    price: number;
    publishTime: number;
    source: string;
    feedId: string;
  };
  console.log(
    `Live SOL Price: $${priceData.price.toFixed(SUPPORTED_ASSETS.SOL.decimals)} (source=${priceData.source})`
  );

  const commitDurationSecs = 60;
  const marketDurationSecs = 3600;
  const expiryTs = Math.floor(Date.now() / 1000) + commitDurationSecs + marketDurationSecs;
  const vaultName = formatPythCallName("SOL", ">", priceData.price, expiryTs);
  console.log("Deterministic Vault Title:", vaultName);

  const { vaultPda, signature: createVaultSig } = await client.send.createVault({
    name: vaultName,
    commitDurationSecs,
    marketDurationSecs,
    minTotalUsdc: 20,
  });
  console.log("Vault PDA:", vaultPda);
  console.log("createVault Tx:", createVaultSig);

  const vaultPk = new PublicKey(vaultPda);
  const commitYesSig = await client.send.vaultCommit(vaultPk, "yes", 12);
  console.log("vaultCommit YES (12 mUSDC) Tx:", commitYesSig);

  console.log("\n=== STEP 3: Commit NO (10 mUSDC) & Launch Market ===");
  const commitNoSig = await client.send.vaultCommit(vaultPk, "no", 10);
  console.log("vaultCommit NO (10 mUSDC) Tx:", commitNoSig);

  const vaultAccount = await client.fetchVault(vaultPk);
  if (!vaultAccount) throw new Error("Failed to fetch created vault");
  const commitEndTs = vaultAccount.commitEndTs.toNumber();
  const waitSecs = Math.max(0, commitEndTs - Math.floor(Date.now() / 1000)) + 4;
  console.log(`Waiting ${waitSecs}s for commit window to close (commitEndTs=${commitEndTs})...`);
  await new Promise((r) => setTimeout(r, waitSecs * 1000));

  const { marketPda, signature: launchSig } = await client.send.launchVaultMarket(vaultPk);
  console.log("Launched Market PDA:", marketPda);
  console.log("launchVaultMarket Tx:", launchSig);

  const marketPk = new PublicKey(marketPda);
  const preMarket = await client.fetchMarket(marketPk);
  if (!preMarket) throw new Error("Failed to fetch launched market");
  const preState = marketState(preMarket);
  console.log(`Market Title: "${decodeName(preMarket.name)}"`);
  console.log(
    `Pre-swap Probability: YES=${(preState.price * 100).toFixed(2)}% / NO=${((1 - preState.price) * 100).toFixed(2)}%`
  );

  console.log("\n=== STEP 4: Execute Buy YES Swap (5 mUSDC) & Verify Probability Shift ===");
  const amountInMicro = 5_000_000;
  const quote = quoteSwap(preMarket, "usdcToYes", amountInMicro);
  const swapSig = await client.send.swap(
    marketPk,
    "usdcToYes",
    amountInMicro,
    minOutput(quote)
  );
  console.log("swap (usdcToYes, 5 mUSDC) Tx:", swapSig);

  const postMarket = await client.fetchMarket(marketPk);
  if (!postMarket) throw new Error("Failed to re-fetch market post-swap");
  const postState = marketState(postMarket);
  console.log(
    `Post-swap Probability: YES=${(postState.price * 100).toFixed(2)}% / NO=${((1 - postState.price) * 100).toFixed(2)}%`
  );

  if (postState.price <= preState.price) {
    throw new Error(
      `Expected YES probability to increase after usdcToYes swap, got pre=${preState.price} post=${postState.price}`
    );
  }
  console.log("ASSERTION PASSED: YES probability increased post-swap!");

  const [marketUiRes, vaultUiRes] = await Promise.all([
    fetch(`${baseUrl}/market/${marketPda}`),
    fetch(`${baseUrl}/market/${vaultPda}`),
  ]);
  console.log(`UI Route Check: /market/${marketPda} -> HTTP ${marketUiRes.status}`);
  console.log(`UI Route Check: /market/${vaultPda} -> HTTP ${vaultUiRes.status}`);
  if (!marketUiRes.ok || !vaultUiRes.ok) {
    throw new Error("Market or Vault UI route returned non-200");
  }

  console.log(`LIVE_MARKET_URL=http://localhost:3011/market/${marketPda}`);
  console.log(`LIVE_VAULT_URL=http://localhost:3011/market/${vaultPda}`);
  console.log(`SWAP_TX=${swapSig}`);
}

main().catch((err) => {
  console.error("E2E Test Failed:", err);
  process.exit(1);
});
