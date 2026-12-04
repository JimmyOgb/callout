"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useWallet } from "@solana/wallet-adapter-react";
import { Droplets, Flame, Plus, User } from "lucide-react";
import { useCallOut } from "@/components/Providers";
import { explorerTxUrl } from "@/lib/constants";

const WalletMultiButton = dynamic(
  () => import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton),
  { ssr: false }
);

export function Header({ onNewCallOut }: { onNewCallOut?: () => void }) {
  const { publicKey } = useWallet();
  const { balances, balancesLoading, claimFaucet, faucetLoading, telegram, openCreateModal } = useCallOut();
  const [faucetToast, setFaucetToast] = useState<{
    ok: boolean;
    message: string;
    signature?: string;
    solSkipped?: string;
  } | null>(null);
  const [hasInjectedWallet, setHasInjectedWallet] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      solana?: unknown;
      phantom?: { solana?: unknown };
      solflare?: unknown;
    };
    setHasInjectedWallet(Boolean(w.solana || w.phantom?.solana || w.solflare));
  }, []);

  const handleFaucet = async () => {
    const res = await claimFaucet();
    setFaucetToast(res);
    setTimeout(() => setFaucetToast(null), 6000);
  };

  const triggerCreate = onNewCallOut ?? openCreateModal;

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800/90 bg-zinc-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold tracking-tight text-white">CallOut</span>
                <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-400 border border-amber-500/30">
                  Devnet
                </span>
                {telegram.isTelegram && (
                  <span className="rounded-md bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-400 border border-sky-500/30">
                    TG Mini App
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-400 hidden sm:block">
                Group-chat micro-markets on pm-AMM + Pyth
              </p>
            </div>
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {publicKey && (
            <>
              <div className="hidden md:flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/80 px-3 py-1.5 text-xs">
                <div>
                  <span className="text-zinc-400 mr-1">SOL</span>
                  <span className="font-mono font-semibold text-zinc-100">
                    {balances.sol.toFixed(3)}
                  </span>
                </div>
                <div className="h-3.5 w-px bg-zinc-800" />
                <div>
                  <span className="text-zinc-400 mr-1">mUSDC</span>
                  <span className="font-mono font-semibold text-emerald-400">
                    {balances.usdc.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleFaucet}
                disabled={faucetLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50 transition cursor-pointer"
                title="Claim 1,000 Devnet mUSDC + SOL"
              >
                <Droplets className="h-3.5 w-3.5" />
                {faucetLoading ? "Dripping..." : "+1k mUSDC"}
              </button>

              <Link
                href={`/profile/${publicKey.toBase58()}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-700 transition"
              >
                <User className="h-3.5 w-3.5 text-zinc-400" />
                <span className="hidden sm:inline">Profile</span>
              </Link>
            </>
          )}

          {triggerCreate && (
            <button
              type="button"
              onClick={triggerCreate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400 transition cursor-pointer shadow-lg shadow-emerald-500/20"
            >
              <Plus className="h-4 w-4" />
              New CallOut
            </button>
          )}

          <WalletMultiButton className="!h-9 !rounded-xl !bg-zinc-900 !border !border-zinc-700 !text-xs !font-semibold !px-3" />
        </div>
      </div>

      {faucetToast && (
        <div className="border-t border-zinc-800 bg-zinc-900/95 px-4 py-2 text-xs">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <span className={faucetToast.ok ? "text-emerald-400" : "text-rose-400"}>
              {faucetToast.message}
            </span>
            <div className="flex items-center gap-3">
              {faucetToast.solSkipped && (
                <a
                  href="https://faucet.solana.com"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-amber-300 underline"
                >
                  Need Devnet SOL for gas? Grab free Devnet SOL here →
                </a>
              )}
              {faucetToast.signature && (
                <a
                  href={explorerTxUrl(faucetToast.signature)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-400 underline"
                >
                  View Tx on Explorer
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {telegram.isTelegram && !hasInjectedWallet && !publicKey && (
        <div className="border-t border-sky-500/30 bg-sky-500/10 px-4 py-1.5 text-xs">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 text-sky-200">
            <span>
              No injected Solana wallet detected in Telegram WebView.
            </span>
            <a
              href={typeof window !== "undefined" ? window.location.href : "/"}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-sky-300 underline hover:text-sky-200"
            >
              Open in Browser to Sign →
            </a>
          </div>
        </div>
      )}

      {publicKey && !balancesLoading && balances.sol < 0.01 && (
        <div className="border-t border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 text-amber-200">
            <span>
              Low Devnet SOL ({balances.sol.toFixed(4)} SOL) — needed for transaction fees.
            </span>
            <a
              href="https://faucet.solana.com"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-amber-300 underline hover:text-amber-200"
            >
              Need Devnet SOL for gas? Grab free Devnet SOL here →
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
