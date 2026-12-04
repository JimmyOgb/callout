"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { PublicKey } from "@solana/web3.js";
import { ArrowLeft, ExternalLink, Flame, TrendingUp, Wallet } from "lucide-react";
import { Header } from "@/components/Header";
import {
  explorerAddressUrl,
  explorerTxUrl,
  shortenAddress,
} from "@/lib/constants";
import {
  fetchLiveFeedSnapshot,
  fetchWalletBalances,
  getConnection,
  type MarketItem,
  type VaultItem,
  type WalletBalances,
} from "@/lib/pm-amm";

interface RecentSig {
  signature: string;
  slot: number;
  err: unknown;
  blockTime?: number | null;
}

export default function CallerProfilePage() {
  const params = useParams<{ wallet: string }>();
  const walletStr = params.wallet;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [balances, setBalances] = useState<WalletBalances | null>(null);
  const [createdMarkets, setCreatedMarkets] = useState<MarketItem[]>([]);
  const [createdVaults, setCreatedVaults] = useState<VaultItem[]>([]);
  const [recentTxs, setRecentTxs] = useState<RecentSig[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const pk = new PublicKey(walletStr);
        const conn = getConnection();
        const [bal, snap, sigs] = await Promise.all([
          fetchWalletBalances(pk),
          fetchLiveFeedSnapshot(),
          conn.getSignaturesForAddress(pk, { limit: 15 }),
        ]);

        if (!active) return;
        setBalances(bal);
        setCreatedMarkets(
          snap.markets.filter((m) => m.account.authority.toBase58() === walletStr)
        );
        setCreatedVaults(
          snap.vaults.filter((v) => v.account.authority.toBase58() === walletStr)
        );
        setRecentTxs(
          sigs.map((s) => ({
            signature: s.signature,
            slot: s.slot,
            err: s.err,
            blockTime: s.blockTime,
          }))
        );
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load Devnet profile");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [walletStr]);

  return (
    <div className="min-h-screen flex flex-col bg-zinc-950">
      <Header />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to CallOut Feed
          </Link>
          <a
            href={explorerAddressUrl(walletStr)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-sky-400 hover:underline"
          >
            Solana Explorer <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300">
            {error}
          </div>
        )}

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-zinc-400">
                Caller Profile (Devnet)
              </div>
              <div className="font-mono text-sm font-bold text-white break-all">
                {walletStr}
              </div>
            </div>
          </div>

          <div className="flex gap-4 text-xs">
            <div>
              <div className="text-zinc-500">SOL</div>
              <div className="font-mono font-bold text-zinc-100">
                {balances ? balances.sol.toFixed(3) : "..."}
              </div>
            </div>
            <div>
              <div className="text-zinc-500">mUSDC</div>
              <div className="font-mono font-bold text-emerald-400">
                {balances ? balances.usdc.toFixed(2) : "..."}
              </div>
            </div>
            <div>
              <div className="text-zinc-500">Creator Pools</div>
              <div className="font-mono font-bold text-sky-400">
                {createdMarkets.length}
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-300">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
              Markets Hosted ({createdMarkets.length})
            </div>
            {loading ? (
              <div className="text-xs text-zinc-500">Loading Devnet markets...</div>
            ) : createdMarkets.length === 0 ? (
              <div className="text-xs text-zinc-500">No markets hosted by this wallet yet.</div>
            ) : (
              <div className="space-y-2">
                {createdMarkets.slice(0, 20).map((m) => (
                  <Link
                    key={m.address}
                    href={`/market/${m.address}`}
                    className="block rounded-xl border border-zinc-800 bg-zinc-950 p-3 hover:border-emerald-500/40"
                  >
                    <div className="text-xs font-semibold text-zinc-100">{m.name}</div>
                    <div className="mt-1 flex justify-between font-mono text-[11px] text-zinc-400">
                      <span>YES {Math.round(m.yesPrice * 100)}%</span>
                      <span>TVL ~${m.liquidityUsdc.toFixed(1)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-300">
              <Flame className="h-4 w-4 text-amber-400" />
              Vaults Created ({createdVaults.length})
            </div>
            {loading ? (
              <div className="text-xs text-zinc-500">Loading Devnet vaults...</div>
            ) : createdVaults.length === 0 ? (
              <div className="text-xs text-zinc-500">No commitment vaults created yet.</div>
            ) : (
              <div className="space-y-2">
                {createdVaults.slice(0, 20).map((v) => (
                  <Link
                    key={v.address}
                    href={`/market/${v.address}`}
                    className="block rounded-xl border border-zinc-800 bg-zinc-950 p-3 hover:border-amber-500/40"
                  >
                    <div className="text-xs font-semibold text-zinc-100">{v.name}</div>
                    <div className="mt-1 flex justify-between font-mono text-[11px] text-zinc-400">
                      <span>${v.totalUsdc.toFixed(1)} / ${v.minTotalUsdc.toFixed(0)}</span>
                      <span>{v.launched ? "Launched" : "Open"}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-300">
            Recent On-Chain Activity (Devnet)
          </div>
          {recentTxs.length === 0 ? (
            <div className="text-xs text-zinc-500">No recent Devnet transactions found.</div>
          ) : (
            <div className="divide-y divide-zinc-800/80">
              {recentTxs.map((tx) => (
                <div
                  key={tx.signature}
                  className="flex items-center justify-between py-2 text-xs font-mono"
                >
                  <a
                    href={explorerTxUrl(tx.signature)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sky-400 hover:underline inline-flex items-center gap-1"
                  >
                    {shortenAddress(tx.signature, 10)} <ExternalLink className="h-3 w-3" />
                  </a>
                  <div className="flex items-center gap-3 text-zinc-400">
                    <span className={tx.err ? "text-rose-400" : "text-emerald-400"}>
                      {tx.err ? "Failed" : "Success"}
                    </span>
                    <span>
                      {tx.blockTime
                        ? new Date(tx.blockTime * 1000).toLocaleTimeString()
                        : `Slot ${tx.slot}`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
