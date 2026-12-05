"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Clock, Flame, RefreshCw, Search, Shield, Sparkles } from "lucide-react";
import { Header } from "@/components/Header";
import { TractionBar } from "@/components/TractionBar";
import { CreateCallOutModal } from "@/components/CreateCallOutModal";
import { useCallOut } from "@/components/Providers";
import {
  SUPPORTED_ASSETS,
  parsePythCallName,
  shortenAddress,
  type SupportedAsset,
} from "@/lib/constants";
import {
  fetchLiveFeedSnapshot,
  formatCountdown,
  isMarketExpired,
  isVaultExpired,
  type LiveFeedSnapshot,
  type MarketItem,
  type VaultItem,
} from "@/lib/pm-amm";
import type { LivePriceResult } from "@/app/api/price/route";

type FilterTab = "all" | "vaults" | "live" | "archive";

export function FeedView() {
  const { setOpenCreateModal } = useCallOut();
  const [snapshot, setSnapshot] = useState<LiveFeedSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [prices, setPrices] = useState<Record<string, LivePriceResult>>({});
  const [nowSec, setNowSec] = useState<number>(() => Math.floor(Date.now() / 1000));
  const [lastUpdatedMs, setLastUpdatedMs] = useState<number | null>(null);

  useEffect(() => {
    setOpenCreateModal(() => setCreateOpen(true));
  }, [setOpenCreateModal]);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const snap = await fetchLiveFeedSnapshot();
      setSnapshot(snap);
      setLastUpdatedMs(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch Devnet markets");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadPrices = useCallback(async () => {
    try {
      const res = await fetch("/api/price?symbols=SOL,BTC,ETH,JUP,BONK", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { prices?: Record<string, LivePriceResult> };
      if (data.prices) {
        setPrices(data.prices);
        setLastUpdatedMs(Date.now());
      }
    } catch {
      // Ignore transient price fetch errors
    }
  }, []);

  // Lightweight 15s clock for live expiry filtering & freshness indicator
  useEffect(() => {
    const clockId = setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 15_000);
    return () => clearInterval(clockId);
  }, []);

  // Visibility-aware background polling: 60s for prices, 120s for on-chain Devnet state
  useEffect(() => {
    loadFeed();
    loadPrices();

    const priceInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadPrices();
      }
    }, 60_000);

    const chainInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadFeed();
      }
    }, 120_000);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        setNowSec(Math.floor(Date.now() / 1000));
        loadPrices();
        loadFeed();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearInterval(priceInterval);
      clearInterval(chainInterval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [loadFeed, loadPrices]);

  const freshnessLabel = useMemo(() => {
    if (!lastUpdatedMs) return "Syncing…";
    const diffSec = Math.max(0, Math.floor(nowSec - lastUpdatedMs / 1000));
    if (diffSec < 10) return "Live • Updated just now";
    if (diffSec < 60) return `Live • Updated ${diffSec}s ago`;
    const mins = Math.floor(diffSec / 60);
    return `Live • Updated ${mins}m ago`;
  }, [lastUpdatedMs, nowSec]);

  const q = search.trim().toLowerCase();

  const filteredVaults = useMemo(() => {
    if (!snapshot) return [];
    if (tab === "live") return [];
    return snapshot.vaults.filter((v) => {
      const archived = isVaultExpired(v, nowSec);
      if (tab === "archive") {
        if (!archived) return false;
      } else {
        if (archived) return false;
      }
      if (q && !v.name.toLowerCase().includes(q) && !v.address.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [snapshot, tab, q, nowSec]);

  const filteredMarkets = useMemo(() => {
    if (!snapshot) return [];
    if (tab === "vaults") return [];
    return snapshot.markets.filter((m) => {
      const archived = isMarketExpired(m, nowSec);
      if (tab === "archive") {
        if (!archived) return false;
      } else {
        if (archived) return false;
        // Hide $0.0 TVL dust from default live feed unless searching
        if (!q && m.liquidityUsdc < 0.05) return false;
      }
      if (q && !m.name.toLowerCase().includes(q) && !m.address.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [snapshot, tab, q, nowSec]);

  return (
    <div className="min-h-screen flex flex-col bg-[#071A14]">
      <Header onNewCallOut={() => setCreateOpen(true)} />
      <TractionBar metrics={snapshot?.metrics ?? null} loading={loading} />

      {/* Live Oracle Ticker */}
      <div className="border-b border-emerald-900/50 bg-[#071A14] px-4 py-2">
        <div className="mx-auto flex max-w-7xl items-center gap-4 overflow-x-auto text-xs">
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-emerald-100/50">
            Live Oracle
          </span>
          {(Object.keys(SUPPORTED_ASSETS) as SupportedAsset["symbol"][]).map((sym) => {
            const p = prices[sym];
            const dec = SUPPORTED_ASSETS[sym].decimals;
            return (
              <div key={sym} className="flex shrink-0 items-center gap-1.5">
                <span className="font-semibold text-zinc-200">{sym}</span>
                <span className="font-mono text-[#00E699]">
                  {p ? `$${p.price.toFixed(dec)}` : "—"}
                </span>
                {p && (
                  <span className="rounded bg-[#0D2820] px-1 py-0.5 text-[9px] uppercase text-emerald-100/60 border border-emerald-900/60">
                    {p.source}
                  </span>
                )}
              </div>
            );
          })}
          <span className="ml-auto shrink-0 inline-flex items-center gap-1.5 rounded-full border border-[#00E699]/25 bg-[#00E699]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#00E699]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00E699] animate-pulse" />
            {freshnessLabel}
          </span>
        </div>
      </div>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 space-y-5">
        {/* Controls */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "All Live" },
                { id: "vaults", label: "Commitment Vaults" },
                { id: "live", label: "Live Markets" },
                { id: "archive", label: "Expired / Settled" },
              ] as { id: FilterTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  tab === t.id
                    ? "bg-[#00E699] text-[#071A14]"
                    : "border border-emerald-900/60 bg-[#0D2820] text-emerald-100/70 hover:text-white"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by question or address..."
                className="w-full rounded-xl border border-emerald-900/60 bg-[#0D2820] pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-emerald-100/40 focus:border-[#00E699] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={loadFeed}
              disabled={loading}
              className="rounded-xl border border-emerald-900/60 bg-[#0D2820] p-2 text-emerald-100/70 hover:text-white cursor-pointer"
              title="Refresh Devnet state"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300">
            {error}
          </div>
        )}

        {/* Commitment Vaults Section */}
        {filteredVaults.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
                Commitment Vaults ({filteredVaults.length})
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredVaults.slice(0, 24).map((v) => (
                <VaultCard key={v.address} vault={v} />
              ))}
            </div>
          </section>
        )}

        {/* Live & Resolved Markets Section */}
        {(tab !== "vaults" || (filteredMarkets.length === 0 && filteredVaults.length === 0)) && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
              {tab === "archive" ? "Expired / Settled Markets" : "Live pm-AMM Markets"} (
              {filteredMarkets.length})
            </h2>
          </div>

          {loading && !snapshot ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-40 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/50"
                />
              ))}
            </div>
          ) : filteredMarkets.length === 0 && filteredVaults.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 text-center space-y-3">
              <p className="text-xs text-zinc-400">
                No {tab === "archive" ? "expired or settled" : "active"} CallOuts match this filter right now.
              </p>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400 transition cursor-pointer"
              >
                + Create CallOut
              </button>
            </div>
          ) : filteredMarkets.length === 0 ? null : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMarkets.slice(0, 60).map((m) => (
                <MarketCard key={m.address} market={m} />
              ))}
            </div>
          )}
        </section>
        )}
      </main>

      <CreateCallOutModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={loadFeed}
      />
    </div>
  );
}

function VaultCard({ vault }: { vault: VaultItem }) {
  const pythMeta = parsePythCallName(vault.name);
  const pct =
    vault.minTotalUsdc > 0
      ? Math.min(100, (vault.totalUsdc / vault.minTotalUsdc) * 100)
      : 100;
  const yesPct =
    vault.totalUsdc > 0 ? Math.round((vault.yesUsdc / vault.totalUsdc) * 100) : 50;
  const now = Math.floor(Date.now() / 1000);
  const secsLeft = Math.max(0, vault.commitEndTs - now);

  return (
    <Link
      href={`/market/${vault.address}`}
      className="group flex flex-col justify-between rounded-2xl border border-emerald-900/60 bg-[#0D2820]/80 p-4 hover:border-[#F5B041]/60 transition"
    >
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
              pythMeta
                ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
            }`}
          >
            {pythMeta ? <Sparkles className="h-3 w-3" /> : <Shield className="h-3 w-3" />}
            {pythMeta ? "Pyth Call" : "Group Call"}
          </span>
          <span className="text-[11px] font-mono text-zinc-400">
            {vault.launched
              ? "Launched"
              : secsLeft > 0
              ? `Commit ${formatCountdown(vault.commitEndTs, now)}`
              : vault.totalUsdc >= vault.minTotalUsdc
              ? "Ready to Launch"
              : "Expired / Refundable"}
          </span>
        </div>

        <h3 className="text-sm font-semibold text-zinc-100 group-hover:text-amber-300 line-clamp-2">
          {vault.name}
        </h3>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px] text-zinc-400">
            <span>
              Pooled: <strong className="text-zinc-200">${vault.totalUsdc.toFixed(1)}</strong> / $
              {vault.minTotalUsdc.toFixed(0)}
            </span>
            <span className="font-mono">{yesPct}% YES</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full bg-amber-400 transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-zinc-800/80 pt-2.5 text-[11px] text-zinc-500">
        <span>Caller: {shortenAddress(vault.account.authority.toBase58())}</span>
        <span className="inline-flex items-center gap-0.5 text-amber-300 font-semibold">
          Open <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );
}

function MarketCard({ market }: { market: MarketItem }) {
  const pythMeta = parsePythCallName(market.name);
  const yesPct = Math.round(market.yesPrice * 100);
  const noPct = 100 - yesPct;

  return (
    <Link
      href={`/market/${market.address}`}
      className="group flex flex-col justify-between rounded-2xl border border-emerald-900/60 bg-[#0D2820]/80 p-4 hover:border-[#00E699]/60 transition"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
              pythMeta
                ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                : "bg-zinc-800 text-zinc-300 border border-zinc-700"
            }`}
          >
            {pythMeta ? <Sparkles className="h-3 w-3" /> : <Shield className="h-3 w-3" />}
            {pythMeta ? "Pyth Call" : "Group Call"}
          </span>

          {market.resolved ? (
            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300 border border-emerald-500/30">
              Resolved: {market.winner?.toUpperCase()}
            </span>
          ) : isMarketExpired(market) ? (
            <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-300">
              Expired · Awaiting Resolve
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-zinc-400">
              <Clock className="h-3 w-3" />
              {formatCountdown(market.endTs)}
            </span>
          )}
        </div>

        <h3 className="text-sm font-semibold text-zinc-100 group-hover:text-emerald-300 line-clamp-2">
          {market.name}
        </h3>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-mono font-bold">
            <span className="text-emerald-400">YES {yesPct}%</span>
            <span className="text-rose-400">NO {noPct}%</span>
          </div>
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-rose-500/40">
            <div
              className="h-full bg-emerald-400 transition-all"
              style={{ width: `${yesPct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-zinc-800/80 pt-2.5 text-[11px] text-zinc-500">
        <span>TVL ~${market.liquidityUsdc.toFixed(1)}</span>
        <span className="inline-flex items-center gap-0.5 text-emerald-400 font-semibold">
          Trade <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );
}
