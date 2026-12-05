"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PublicKey } from "@solana/web3.js";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Layers,
  Lock,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { decodeName } from "@pm-amm/sdk";
import { i80f48ToNumber } from "@pm-amm/sdk/math";
import { Header } from "@/components/Header";
import {
  COLLATERAL_MINT,
  PM_AMM_PROGRAM_ID,
  SOLANA_RPC_URL,
  SUPPORTED_ASSETS,
  USDC_DECIMALS,
  VERIFIED_PROOF,
  explorerAddressUrl,
  explorerTxUrl,
  shortenAddress,
  type SupportedAsset,
} from "@/lib/constants";
import {
  formatCountdown,
  getConnection,
  getReadOnlyClient,
  isMarketExpired,
  isVaultExpired,
  normalizeUnixSeconds,
} from "@/lib/pm-amm";
import { marketState } from "@/lib/pm-amm-helpers";
import type { LivePriceResult } from "@/app/api/price/route";

type ProofBadge = "verified" | "live" | "expired" | "failed";

function StatusBadge({ status }: { status: ProofBadge }) {
  const styles: Record<ProofBadge, string> = {
    verified: "border-[#00E699]/40 bg-[#00E699]/15 text-[#00E699]",
    live: "border-emerald-400/40 bg-emerald-400/15 text-emerald-300",
    expired: "border-[#F5B041]/40 bg-[#F5B041]/15 text-[#F5B041]",
    failed: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${styles[status]}`}
    >
      {status === "failed" ? (
        <AlertCircle className="h-3 w-3" />
      ) : status === "expired" ? (
        <Clock className="h-3 w-3" />
      ) : (
        <CheckCircle2 className="h-3 w-3" />
      )}
      {status}
    </span>
  );
}

interface ProofState {
  program: {
    status: ProofBadge;
    executable: boolean;
    lamports: number;
    owner: string;
    mintExists: boolean;
    error?: string;
  } | null;
  vault: {
    badges: ProofBadge[];
    name: string;
    authority: string;
    yesUsdc: number;
    noUsdc: number;
    totalUsdc: number;
    minTotalUsdc: number;
    commitEndTs: number;
    marketEndTs: number;
    launched: boolean;
    marketAddress: string;
    error?: string;
  } | null;
  market: {
    badges: ProofBadge[];
    name: string;
    yesPct: number;
    lZero: number;
    lEff: number;
    endTs: number;
    resolved: boolean;
    winner: "yes" | "no" | null;
    error?: string;
  } | null;
  swapTx: {
    status: ProofBadge;
    confirmationStatus: string | null;
    slot: number | null;
    blockTime: number | null;
    feeLamports: number | null;
    computeUnits: number | null;
    error?: string;
  } | null;
  oracle: {
    status: ProofBadge;
    prices: Record<string, LivePriceResult>;
    error?: string;
  } | null;
}

export function ProofVerifierView() {
  const [loading, setLoading] = useState(true);
  const [verifiedAt, setVerifiedAt] = useState<number | null>(null);
  const [state, setState] = useState<ProofState>({
    program: null,
    vault: null,
    market: null,
    swapTx: null,
    oracle: null,
  });

  const runVerification = useCallback(async () => {
    setLoading(true);
    const conn = getConnection();
    const client = getReadOnlyClient();
    const nowSec = Math.floor(Date.now() / 1000);

    const [progRes, mintRes, vaultRes, marketRes, sigRes, txRes, oracleRes] =
      await Promise.allSettled([
        conn.getAccountInfo(PM_AMM_PROGRAM_ID, "confirmed"),
        conn.getAccountInfo(COLLATERAL_MINT, "confirmed"),
        client.fetchVault(new PublicKey(VERIFIED_PROOF.vaultPda)),
        client.fetchMarket(new PublicKey(VERIFIED_PROOF.marketPda)),
        conn.getSignatureStatuses([VERIFIED_PROOF.swapTxSignature], {
          searchTransactionHistory: true,
        }),
        conn.getTransaction(VERIFIED_PROOF.swapTxSignature, {
          commitment: "confirmed",
          maxSupportedTransactionVersion: 0,
        }),
        fetch("/api/price?symbols=SOL,BTC,ETH,JUP,BONK", { cache: "no-store" }).then(
          async (r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return (await r.json()) as { prices?: Record<string, LivePriceResult> };
          }
        ),
      ]);

    const next: ProofState = {
      program: null,
      vault: null,
      market: null,
      swapTx: null,
      oracle: null,
    };

    // 1. Program & Mint
    if (progRes.status === "fulfilled" && progRes.value) {
      const pInfo = progRes.value;
      const mExists = mintRes.status === "fulfilled" && Boolean(mintRes.value);
      next.program = {
        status: pInfo.executable && mExists ? "verified" : "failed",
        executable: pInfo.executable,
        lamports: pInfo.lamports,
        owner: pInfo.owner.toBase58(),
        mintExists: mExists,
      };
    } else {
      next.program = {
        status: "failed",
        executable: false,
        lamports: 0,
        owner: "—",
        mintExists: false,
        error:
          progRes.status === "rejected"
            ? String(progRes.reason)
            : "Program account not found on Devnet",
      };
    }

    // 2. Commitment Vault PDA
    if (vaultRes.status === "fulfilled" && vaultRes.value) {
      const v = vaultRes.value;
      const yesUsdc = v.yesTotal.toNumber() / 10 ** USDC_DECIMALS;
      const noUsdc = v.noTotal.toNumber() / 10 ** USDC_DECIMALS;
      const totalUsdc = yesUsdc + noUsdc;
      const minTotalUsdc = v.minTotal.toNumber() / 10 ** USDC_DECIMALS;
      const commitEndTs = normalizeUnixSeconds(v.commitEndTs.toNumber());
      const marketEndTs = normalizeUnixSeconds(v.marketEndTs.toNumber());
      const expired = isVaultExpired(
        {
          launched: v.launched,
          commitEndTs,
          marketEndTs,
          totalUsdc,
          minTotalUsdc,
        },
        nowSec
      );
      next.vault = {
        badges: ["verified", expired ? "expired" : "live"],
        name: decodeName(v.name),
        authority: v.authority.toBase58(),
        yesUsdc,
        noUsdc,
        totalUsdc,
        minTotalUsdc,
        commitEndTs,
        marketEndTs,
        launched: v.launched,
        marketAddress: v.market.toBase58(),
      };
    } else {
      next.vault = {
        badges: ["failed"],
        name: "Unavailable",
        authority: "—",
        yesUsdc: 0,
        noUsdc: 0,
        totalUsdc: 0,
        minTotalUsdc: 0,
        commitEndTs: 0,
        marketEndTs: 0,
        launched: false,
        marketAddress: "—",
        error:
          vaultRes.status === "rejected"
            ? String(vaultRes.reason)
            : "Vault account not found",
      };
    }

    // 3. Launched Market PDA
    if (marketRes.status === "fulfilled" && marketRes.value) {
      const m = marketRes.value;
      const st = marketState(m, nowSec);
      const endTs = normalizeUnixSeconds(m.endTs.toNumber());
      const expired = isMarketExpired({ resolved: m.resolved, endTs }, nowSec);
      next.market = {
        badges: ["verified", expired ? "expired" : "live"],
        name: decodeName(m.name),
        yesPct: st.price * 100,
        lZero: i80f48ToNumber(m.lZero),
        lEff: st.lEff,
        endTs,
        resolved: m.resolved,
        winner: st.winner,
      };
    } else {
      next.market = {
        badges: ["failed"],
        name: "Unavailable",
        yesPct: 0,
        lZero: 0,
        lEff: 0,
        endTs: 0,
        resolved: false,
        winner: null,
        error:
          marketRes.status === "rejected"
            ? String(marketRes.reason)
            : "Market account not found",
      };
    }

    // 4. Verified Swap Tx
    if (sigRes.status === "fulfilled") {
      const st = sigRes.value.value[0];
      const txVal = txRes.status === "fulfilled" ? txRes.value : null;
      const ok = Boolean(st && !st.err);
      next.swapTx = {
        status: ok ? "verified" : "failed",
        confirmationStatus: st?.confirmationStatus ?? null,
        slot: st?.slot ?? txVal?.slot ?? null,
        blockTime: txVal?.blockTime ?? null,
        feeLamports: txVal?.meta?.fee ?? null,
        computeUnits: txVal?.meta?.computeUnitsConsumed ?? null,
        error: st?.err ? JSON.stringify(st.err) : ok ? undefined : "Signature not found",
      };
    } else {
      next.swapTx = {
        status: "failed",
        confirmationStatus: null,
        slot: null,
        blockTime: null,
        feeLamports: null,
        computeUnits: null,
        error: String(sigRes.reason),
      };
    }

    // 5. Oracle /api/price
    if (oracleRes.status === "fulfilled" && oracleRes.value?.prices) {
      const count = Object.keys(oracleRes.value.prices).length;
      next.oracle = {
        status: count > 0 ? "live" : "failed",
        prices: oracleRes.value.prices,
      };
    } else {
      next.oracle = {
        status: "failed",
        prices: {},
        error:
          oracleRes.status === "rejected"
            ? String(oracleRes.reason)
            : "No oracle prices returned",
      };
    }

    setState(next);
    setVerifiedAt(Date.now());
    setLoading(false);
  }, []);

  useEffect(() => {
    runVerification();
  }, [runVerification]);

  return (
    <div className="min-h-screen flex flex-col bg-[#071A14] text-zinc-100">
      <Header />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 space-y-6">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-emerald-900/60 bg-[#0D2820] p-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#00E699]">
              <ShieldCheck className="h-4 w-4" />
              Wallet-Free Devnet Verifier
            </div>
            <h1 className="text-2xl font-bold text-white">
              Live Solana Devnet &amp; Oracle Proof
            </h1>
            <p className="text-xs text-emerald-100/70">
              Directly queries <code className="font-mono text-zinc-200">{SOLANA_RPC_URL}</code>{" "}
              and <code className="font-mono text-zinc-200">/api/price</code> with no wallet
              connection required.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {verifiedAt && (
              <span className="font-mono text-[11px] text-emerald-100/60">
                Checked {new Date(verifiedAt).toLocaleTimeString()}
              </span>
            )}
            <button
              type="button"
              onClick={runVerification}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#00E699] px-4 py-2 text-xs font-bold text-[#071A14] hover:bg-emerald-300 disabled:opacity-50 transition cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              {loading ? "Verifying..." : "Re-verify Devnet"}
            </button>
          </div>
        </div>

        {/* 4 Core On-Chain Proof Cards */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* 1. Program & Collateral Mint */}
          <div className="rounded-2xl border border-emerald-900/60 bg-[#0D2820] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#00E699]" />
                <h2 className="text-sm font-bold text-white">
                  pm-AMM Program &amp; mUSDC Mint
                </h2>
              </div>
              {state.program ? (
                <StatusBadge status={state.program.status} />
              ) : (
                <span className="font-mono text-xs text-emerald-100/50">Checking...</span>
              )}
            </div>

            <div className="rounded-xl border border-emerald-900/50 bg-[#071A14] p-3.5 font-mono text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-emerald-100/60">Program ID</span>
                <a
                  href={explorerAddressUrl(VERIFIED_PROOF.programId)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#00E699] hover:underline"
                >
                  {shortenAddress(VERIFIED_PROOF.programId, 6)}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-emerald-100/60">mUSDC Mint</span>
                <a
                  href={explorerAddressUrl(VERIFIED_PROOF.collateralMint)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#00E699] hover:underline"
                >
                  {shortenAddress(VERIFIED_PROOF.collateralMint, 6)}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              {state.program && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-emerald-100/60">Executable / Mint</span>
                    <span className="text-zinc-200">
                      {String(state.program.executable)} /{" "}
                      {state.program.mintExists ? "valid" : "missing"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-emerald-100/60">Program Lamports</span>
                    <span className="text-zinc-200">
                      {state.program.lamports.toLocaleString()}
                    </span>
                  </div>
                  {state.program.error && (
                    <div className="text-rose-300">{state.program.error}</div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* 2. Commitment Vault PDA */}
          <div className="rounded-2xl border border-emerald-900/60 bg-[#0D2820] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#F5B041]" />
                <h2 className="text-sm font-bold text-white">Commitment Vault PDA</h2>
              </div>
              <div className="flex items-center gap-1.5">
                {state.vault ? (
                  state.vault.badges.map((b) => <StatusBadge key={b} status={b} />)
                ) : (
                  <span className="font-mono text-xs text-emerald-100/50">Checking...</span>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-emerald-900/50 bg-[#071A14] p-3.5 font-mono text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-emerald-100/60">Vault PDA</span>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/market/${VERIFIED_PROOF.vaultPda}`}
                    className="text-[#00E699] hover:underline"
                  >
                    Open Page →
                  </Link>
                  <a
                    href={explorerAddressUrl(VERIFIED_PROOF.vaultPda)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                  >
                    {shortenAddress(VERIFIED_PROOF.vaultPda, 5)}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
              {state.vault && (
                <>
                  <div className="text-zinc-200 truncate" title={state.vault.name}>
                    Name: <span className="text-white">{state.vault.name}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-emerald-100/60">Escrowed / Target</span>
                    <span className="text-[#F5B041]">
                      ${state.vault.totalUsdc.toFixed(2)} / ${state.vault.minTotalUsdc.toFixed(0)} mUSDC
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-emerald-100/60">Launched</span>
                    <span className="text-zinc-200">
                      {state.vault.launched ? "Yes (Pool Live)" : "No"}
                    </span>
                  </div>
                  {state.vault.error && (
                    <div className="text-rose-300">{state.vault.error}</div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* 3. Launched Market PDA */}
          <div className="rounded-2xl border border-emerald-900/60 bg-[#0D2820] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#00E699]" />
                <h2 className="text-sm font-bold text-white">Launched Market PDA</h2>
              </div>
              <div className="flex items-center gap-1.5">
                {state.market ? (
                  state.market.badges.map((b) => <StatusBadge key={b} status={b} />)
                ) : (
                  <span className="font-mono text-xs text-emerald-100/50">Checking...</span>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-emerald-900/50 bg-[#071A14] p-3.5 font-mono text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-emerald-100/60">Market PDA</span>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/market/${VERIFIED_PROOF.marketPda}`}
                    className="text-[#00E699] hover:underline"
                  >
                    Open Page →
                  </Link>
                  <a
                    href={explorerAddressUrl(VERIFIED_PROOF.marketPda)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                  >
                    {shortenAddress(VERIFIED_PROOF.marketPda, 5)}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
              {state.market && (
                <>
                  <div className="text-zinc-200 truncate" title={state.market.name}>
                    Name: <span className="text-white">{state.market.name}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-emerald-100/60">Implied Odds</span>
                    <span className="text-[#00E699] font-bold">
                      {state.market.yesPct.toFixed(2)}% YES /{" "}
                      {(100 - state.market.yesPct).toFixed(2)}% NO
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-emerald-100/60">L₀ / L_eff / Expiry</span>
                    <span className="text-zinc-200">
                      {state.market.lZero.toFixed(2)} / {state.market.lEff.toFixed(2)} ·{" "}
                      {formatCountdown(state.market.endTs)}
                    </span>
                  </div>
                  {state.market.error && (
                    <div className="text-rose-300">{state.market.error}</div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* 4. Verified Live Swap Tx */}
          <div className="rounded-2xl border border-emerald-900/60 bg-[#0D2820] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#00E699]" />
                <h2 className="text-sm font-bold text-white">Verified Live Swap Tx</h2>
              </div>
              {state.swapTx ? (
                <StatusBadge status={state.swapTx.status} />
              ) : (
                <span className="font-mono text-xs text-emerald-100/50">Checking...</span>
              )}
            </div>

            <div className="rounded-xl border border-emerald-900/50 bg-[#071A14] p-3.5 font-mono text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-emerald-100/60">Signature</span>
                <a
                  href={explorerTxUrl(VERIFIED_PROOF.swapTxSignature)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#00E699] hover:underline"
                >
                  {shortenAddress(VERIFIED_PROOF.swapTxSignature, 6)}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              {state.swapTx && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-emerald-100/60">Confirmation / Slot</span>
                    <span className="text-zinc-200">
                      {state.swapTx.confirmationStatus ?? "unknown"} ·{" "}
                      {state.swapTx.slot ? state.swapTx.slot.toLocaleString() : "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-emerald-100/60">Compute / Fee</span>
                    <span className="text-zinc-200">
                      {state.swapTx.computeUnits !== null
                        ? `${state.swapTx.computeUnits.toLocaleString()} CU`
                        : "—"}{" "}
                      ·{" "}
                      {state.swapTx.feeLamports !== null
                        ? `${state.swapTx.feeLamports.toLocaleString()} lamports`
                        : "—"}
                    </span>
                  </div>
                  {state.swapTx.blockTime && (
                    <div className="flex items-center justify-between">
                      <span className="text-emerald-100/60">Block Time</span>
                      <span className="text-zinc-200">
                        {new Date(state.swapTx.blockTime * 1000).toISOString()}
                      </span>
                    </div>
                  )}
                  {state.swapTx.error && (
                    <div className="text-rose-300">{state.swapTx.error}</div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Live /api/price Oracle Health */}
        <section className="rounded-2xl border border-emerald-900/60 bg-[#0D2820] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">
                /api/price Oracle Health (Pyth Hermes + CoinGecko Pro Fallback)
              </h2>
              <p className="text-xs text-emerald-100/60">
                Live spot feed check across all 5 supported CallOut assets
              </p>
            </div>
            {state.oracle ? (
              <StatusBadge status={state.oracle.status} />
            ) : (
              <span className="font-mono text-xs text-emerald-100/50">Checking...</span>
            )}
          </div>

          {state.oracle?.error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 font-mono text-xs text-rose-300">
              {state.oracle.error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(Object.keys(SUPPORTED_ASSETS) as SupportedAsset["symbol"][]).map((sym) => {
              const item = state.oracle?.prices[sym];
              const dec = SUPPORTED_ASSETS[sym].decimals;
              return (
                <div
                  key={sym}
                  className="rounded-xl border border-emerald-900/50 bg-[#071A14] p-3.5 font-mono space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{sym}/USD</span>
                    <span className="rounded bg-[#0D2820] px-1.5 py-0.5 text-[10px] uppercase text-[#00E699] border border-emerald-900/60">
                      {item?.source ?? "—"}
                    </span>
                  </div>
                  <div className="text-base font-bold text-[#00E699]">
                    {item ? `$${item.price.toFixed(dec)}` : "—"}
                  </div>
                  <div className="text-[10px] text-emerald-100/50">
                    {item
                      ? `Pub ${new Date(item.publishTime * 1000).toLocaleTimeString()}`
                      : "Unavailable"}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
