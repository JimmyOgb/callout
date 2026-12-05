"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PublicKey } from "@solana/web3.js";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import { i80f48ToNumber } from "@pm-amm/sdk/math";
import { decodeName } from "@pm-amm/sdk";
import { Header } from "@/components/Header";
import { FeedView } from "@/components/FeedView";
import { useCallOut } from "@/components/Providers";
import {
  SUPPORTED_ASSETS,
  USDC_DECIMALS,
  VERIFIED_PROOF,
  explorerAddressUrl,
  explorerTxUrl,
  shortenAddress,
} from "@/lib/constants";
import {
  fetchLiveFeedSnapshot,
  getConnection,
  getReadOnlyClient,
  type LiveFeedSnapshot,
} from "@/lib/pm-amm";
import { marketState } from "@/lib/pm-amm-helpers";
import type { LivePriceResult } from "@/app/api/price/route";

interface ProofPreview {
  vaultName: string | null;
  vaultTotalUsdc: number | null;
  vaultMinUsdc: number | null;
  vaultLaunched: boolean | null;
  marketName: string | null;
  marketYesPct: number | null;
  marketLZero: number | null;
  marketLEff: number | null;
  swapTxConfirmed: boolean | null;
  swapTxSlot: number | null;
}

export function LandingView() {
  const router = useRouter();
  const { telegram } = useCallOut();
  const [isTgWebApp, setIsTgWebApp] = useState(false);

  const [snapshot, setSnapshot] = useState<LiveFeedSnapshot | null>(null);
  const [prices, setPrices] = useState<Record<string, LivePriceResult>>({});
  const [proof, setProof] = useState<ProofPreview>({
    vaultName: null,
    vaultTotalUsdc: null,
    vaultMinUsdc: null,
    vaultLaunched: null,
    marketName: null,
    marketYesPct: null,
    marketLZero: null,
    marketLEff: null,
    swapTxConfirmed: null,
    swapTxSlot: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      Telegram?: { WebApp?: { initData?: string } };
    };
    if (w.Telegram?.WebApp?.initData || telegram.isTelegram) {
      setIsTgWebApp(true);
      router.replace("/app");
    }
  }, [telegram.isTelegram, router]);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const client = getReadOnlyClient();
        const conn = getConnection();
        const [snapRes, priceRes, vaultRes, marketRes, sigRes] = await Promise.allSettled([
          fetchLiveFeedSnapshot(),
          fetch("/api/price?symbols=SOL,BTC,ETH", { cache: "no-store" }).then((r) =>
            r.ok ? (r.json() as Promise<{ prices?: Record<string, LivePriceResult> }>) : null
          ),
          client.fetchVault(new PublicKey(VERIFIED_PROOF.vaultPda)),
          client.fetchMarket(new PublicKey(VERIFIED_PROOF.marketPda)),
          conn.getSignatureStatuses([VERIFIED_PROOF.swapTxSignature], {
            searchTransactionHistory: true,
          }),
        ]);

        if (!active) return;

        if (snapRes.status === "fulfilled") {
          setSnapshot(snapRes.value);
        }
        if (priceRes.status === "fulfilled" && priceRes.value?.prices) {
          setPrices(priceRes.value.prices);
        }

        const nextProof: ProofPreview = {
          vaultName: null,
          vaultTotalUsdc: null,
          vaultMinUsdc: null,
          vaultLaunched: null,
          marketName: null,
          marketYesPct: null,
          marketLZero: null,
          marketLEff: null,
          swapTxConfirmed: null,
          swapTxSlot: null,
        };

        if (vaultRes.status === "fulfilled" && vaultRes.value) {
          const v = vaultRes.value;
          nextProof.vaultName = decodeName(v.name);
          nextProof.vaultTotalUsdc =
            (v.yesTotal.toNumber() + v.noTotal.toNumber()) / 10 ** USDC_DECIMALS;
          nextProof.vaultMinUsdc = v.minTotal.toNumber() / 10 ** USDC_DECIMALS;
          nextProof.vaultLaunched = v.launched;
        }

        if (marketRes.status === "fulfilled" && marketRes.value) {
          const m = marketRes.value;
          const st = marketState(m, Math.floor(Date.now() / 1000));
          nextProof.marketName = decodeName(m.name);
          nextProof.marketYesPct = st.price * 100;
          nextProof.marketLZero = i80f48ToNumber(m.lZero);
          nextProof.marketLEff = st.lEff;
        }

        if (sigRes.status === "fulfilled") {
          const status = sigRes.value.value[0];
          nextProof.swapTxConfirmed = Boolean(status && !status.err);
          nextProof.swapTxSlot = status?.slot ?? null;
        }

        setProof(nextProof);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  if (isTgWebApp) {
    return <FeedView />;
  }

  const metrics = snapshot?.metrics;
  const solSpot = prices.SOL;

  return (
    <div className="min-h-screen flex flex-col bg-[#071A14] text-zinc-100">
      <Header />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:py-12 space-y-12">
        {/* Above-the-Fold Hero */}
        <section className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00E699]/30 bg-[#0D2820] px-3 py-1.5 font-mono text-[11px] font-semibold tracking-wider text-[#00E699]">
              <span className="h-2 w-2 rounded-full bg-[#00E699] animate-pulse" />
              LIVE ON SOLANA DEVNET · POWERED BY PREDICT PM-AMM
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.1]">
              Turn Group-Chat Conviction Into{" "}
              <span className="text-[#00E699]">Live Solana Markets</span>
            </h1>

            <p className="max-w-2xl text-sm sm:text-base text-emerald-100/75 leading-relaxed">
              Launch 10-second micro-markets using PREDICT{" "}
              <code className="font-mono text-[#F5B041]">pm-AMM</code> Commitment Vaults—the
              crowd sets opening odds with no market makers, and every dollar stays in
              non-custodial Solana program escrow.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/app"
                className="inline-flex items-center gap-2 rounded-xl bg-[#00E699] px-5 py-3 text-sm font-bold text-[#071A14] hover:bg-emerald-300 transition shadow-lg shadow-[#00E699]/20"
              >
                Launch App — No Wallet
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/proof"
                className="inline-flex items-center gap-2 rounded-xl border border-[#00E699]/30 bg-[#0D2820] px-5 py-3 text-sm font-semibold text-zinc-100 hover:border-[#00E699]/60 transition"
              >
                <ShieldCheck className="h-4 w-4 text-[#00E699]" />
                Verify On-Chain Proof →
              </Link>
            </div>
          </div>

          {/* Live Devnet Chain-State Hero Widget */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-emerald-900/70 bg-[#0D2820] p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-emerald-900/60 pb-3">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[#00E699]" />
                  <span className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                    Live Devnet Chain State
                  </span>
                </div>
                <a
                  href={explorerAddressUrl(VERIFIED_PROOF.programId)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-[#00E699] hover:underline"
                >
                  {shortenAddress(VERIFIED_PROOF.programId, 5)}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {/* Real TractionBar Counts */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-emerald-900/50 bg-[#071A14]/70 p-3">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-emerald-100/55">
                    <Layers className="h-3 w-3 text-[#F5B041]" />
                    Active Vaults
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-white">
                    {loading && !metrics ? "..." : metrics?.activeVaults.toLocaleString() ?? "—"}
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-900/50 bg-[#071A14]/70 p-3">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-emerald-100/55">
                    <Activity className="h-3 w-3 text-[#00E699]" />
                    Live Pools
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-white">
                    {loading && !metrics ? "..." : metrics?.liveMarkets.toLocaleString() ?? "—"}
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-900/50 bg-[#071A14]/70 p-3">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-emerald-100/55">
                    <Wallet className="h-3 w-3 text-[#00E699]" />
                    Devnet Active TVL
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-[#00E699]">
                    {loading && !metrics
                      ? "..."
                      : metrics
                      ? `$${metrics.totalLiquidityUsdc.toLocaleString(undefined, {
                          maximumFractionDigits: 0,
                        })}`
                      : "—"}
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-900/50 bg-[#071A14]/70 p-3">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-emerald-100/55">
                    <Users className="h-3 w-3 text-sky-400" />
                    Unique Wallets
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-white">
                    {loading && !metrics ? "..." : metrics?.uniqueWallets.toLocaleString() ?? "—"}
                  </div>
                </div>
              </div>

              {/* Live /api/price SOL/BTC/ETH Feed */}
              <div className="rounded-xl border border-emerald-900/50 bg-[#071A14]/80 p-3 space-y-2">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-emerald-100/55">
                  <span>Live /api/price Oracle Feed</span>
                  <span className="font-mono text-[#00E699]">Pyth Hermes + CG Pro</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(["SOL", "BTC", "ETH"] as const).map((sym) => {
                    const p = prices[sym];
                    const dec = SUPPORTED_ASSETS[sym].decimals;
                    return (
                      <div
                        key={sym}
                        className="rounded-lg border border-emerald-900/50 bg-[#0D2820]/60 px-2.5 py-2"
                      >
                        <div className="flex items-center justify-between text-[10px] text-emerald-100/60">
                          <span className="font-bold text-white">{sym}</span>
                          <span className="uppercase">{p?.source ?? "..."}</span>
                        </div>
                        <div className="mt-0.5 font-mono text-xs font-bold text-[#00E699]">
                          {p ? `$${p.price.toFixed(dec)}` : "—"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] font-mono text-emerald-100/60">
                <span>Program ID:</span>
                <span className="text-zinc-200">{VERIFIED_PROOF.programId}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Compact Comparison Strip */}
        <section className="rounded-2xl border border-emerald-900/60 bg-[#0D2820]/80 p-4 sm:p-5">
          <div className="grid gap-4 md:grid-cols-2 md:divide-x md:divide-emerald-900/60">
            <div className="space-y-1.5 md:pr-4">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-400">
                Traditional CLOBs
              </div>
              <p className="text-xs sm:text-sm text-zinc-300">
                Needs Market Makers · Dead Liquidity Under $5k · Days to List
              </p>
            </div>
            <div className="space-y-1.5 md:pl-6">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#00E699]">
                CallOut + PREDICT pm-AMM
              </div>
              <p className="text-xs sm:text-sm font-medium text-white">
                Crowd-Funded Commitment Vaults · Full Refund if Unmet · Live in 10 Seconds
              </p>
            </div>
          </div>
        </section>

        {/* Annotated 01 -> 04 Mechanism Walkthrough */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#F5B041]">
                End-to-End On-Chain Mechanism
              </div>
              <h2 className="text-2xl font-bold text-white mt-1">
                From Chat Call to Settled Solana Pool in 4 Steps
              </h2>
            </div>
            <Link
              href="/proof"
              className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#00E699] hover:underline"
            >
              Inspect live Devnet proof state
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Step 01 */}
            <div className="rounded-2xl border border-emerald-900/60 bg-[#0D2820] p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#00E699] bg-[#00E699]/10 border border-[#00E699]/30 rounded-lg px-2.5 py-1">
                    01 · LAUNCH IN 10s
                  </span>
                  <Sparkles className="h-4 w-4 text-[#00E699]" />
                </div>
                <h3 className="text-lg font-bold text-white">
                  Pyth Price Call or Group Call
                </h3>
                <p className="text-xs text-emerald-100/70 leading-relaxed">
                  Pick a Pyth Price Call (<code className="font-mono text-white">ASSET&gt;$STRIKE</code>)
                  pre-filled from live <code className="font-mono text-[#00E699]">/api/price</code> spot,
                  or launch any binary Group Call in 10 seconds.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-900/60 bg-[#071A14] p-3.5 font-mono text-xs space-y-1.5">
                <div className="flex justify-between text-emerald-100/60">
                  <span>Live SOL Spot ({solSpot?.source ?? "oracle"})</span>
                  <span className="text-[#00E699] font-bold">
                    {solSpot ? `$${solSpot.price.toFixed(2)}` : "Syncing..."}
                  </span>
                </div>
                <div className="text-zinc-200">
                  Pre-filled Title:{" "}
                  <span className="text-[#F5B041]">
                    {solSpot ? `SOL>$${(solSpot.price * 1.05).toFixed(2)}` : "SOL>$STRIKE"}
                  </span>
                </div>
              </div>
            </div>

            {/* Step 02 */}
            <div className="rounded-2xl border border-emerald-900/60 bg-[#0D2820] p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#F5B041] bg-[#F5B041]/10 border border-[#F5B041]/30 rounded-lg px-2.5 py-1">
                    02 · COMMITMENT VAULT ESCROW
                  </span>
                  <Lock className="h-4 w-4 text-[#F5B041]" />
                </div>
                <h3 className="text-lg font-bold text-white">
                  Crowd Bootstraps Odds in Program Escrow
                </h3>
                <p className="text-xs text-emerald-100/70 leading-relaxed">
                  Traders stake mUSDC into <code className="font-mono text-white">vaultCommit</code>.
                  If the minimum pool threshold is unmet,{" "}
                  <code className="font-mono text-[#F5B041]">refundCommit</code> returns 100% of funds.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-900/60 bg-[#071A14] p-3.5 font-mono text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-emerald-100/60">Verified Vault PDA</span>
                  <Link
                    href={`/market/${VERIFIED_PROOF.vaultPda}`}
                    className="text-[#00E699] hover:underline"
                  >
                    {shortenAddress(VERIFIED_PROOF.vaultPda, 6)} →
                  </Link>
                </div>
                <div className="flex items-center justify-between text-zinc-300">
                  <span>Escrow State</span>
                  <span>
                    {proof.vaultTotalUsdc !== null && proof.vaultMinUsdc !== null
                      ? `$${proof.vaultTotalUsdc.toFixed(2)} / $${proof.vaultMinUsdc.toFixed(0)} · ${
                          proof.vaultLaunched ? "Launched" : "Open"
                        }`
                      : "Reading Devnet..."}
                  </span>
                </div>
              </div>
            </div>

            {/* Step 03 */}
            <div className="rounded-2xl border border-emerald-900/60 bg-[#0D2820] p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#00E699] bg-[#00E699]/10 border border-[#00E699]/30 rounded-lg px-2.5 py-1">
                    03 · DYNAMIC pm-AMM POOL
                  </span>
                  <TrendingUp className="h-4 w-4 text-[#00E699]" />
                </div>
                <h3 className="text-lg font-bold text-white">
                  Time-Decaying Liquidity &amp; 50/50 Creator Fee Split
                </h3>
                <p className="text-xs text-emerald-100/70 leading-relaxed">
                  Once launched, liquidity follows{" "}
                  <code className="font-mono text-white">L_t = L_0 * sqrt(T - t)</code> to bound
                  LVR near expiry, with a 50/50 creator/LP split on the 2% USDC-leg swap fee.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-900/60 bg-[#071A14] p-3.5 font-mono text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-emerald-100/60">Launched Market PDA</span>
                  <Link
                    href={`/market/${VERIFIED_PROOF.marketPda}`}
                    className="text-[#00E699] hover:underline"
                  >
                    {shortenAddress(VERIFIED_PROOF.marketPda, 6)} →
                  </Link>
                </div>
                <div className="flex items-center justify-between text-zinc-300">
                  <span>Live L₀ / YES Odds</span>
                  <span>
                    {proof.marketYesPct !== null && proof.marketLZero !== null
                      ? `L₀=${proof.marketLZero.toFixed(2)} · ${proof.marketYesPct.toFixed(2)}% YES`
                      : "Reading Devnet..."}
                  </span>
                </div>
              </div>
            </div>

            {/* Step 04 */}
            <div className="rounded-2xl border border-emerald-900/60 bg-[#0D2820] p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#00E699] bg-[#00E699]/10 border border-[#00E699]/30 rounded-lg px-2.5 py-1">
                    04 · ON-CHAIN SETTLEMENT
                  </span>
                  <Zap className="h-4 w-4 text-[#00E699]" />
                </div>
                <h3 className="text-lg font-bold text-white">
                  Verified Swaps, Resolution &amp; Winnings Claim
                </h3>
                <p className="text-xs text-emerald-100/70 leading-relaxed">
                  Every trade settles atomically on Solana Devnet. After expiry,{" "}
                  <code className="font-mono text-white">resolveMarket</code> →{" "}
                  <code className="font-mono text-[#00E699]">claimWinnings</code> pays winning
                  shares 1:1 in mUSDC.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-900/60 bg-[#071A14] p-3.5 font-mono text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-emerald-100/60">Verified Swap Tx</span>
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
                <div className="flex items-center justify-between text-zinc-300">
                  <span>Swap Impact</span>
                  <span className="inline-flex items-center gap-1 text-[#00E699]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    54.54% → 61.42% YES
                    {proof.swapTxSlot ? ` (Slot ${proof.swapTxSlot.toLocaleString()})` : ""}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
