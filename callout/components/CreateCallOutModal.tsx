"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { AlertTriangle, CheckCircle2, ExternalLink, Shield, Sparkles, X, Zap } from "lucide-react";
import {
  SUPPORTED_ASSETS,
  explorerTxUrl,
  formatPythCallName,
  shortenAddress,
  type SupportedAsset,
} from "@/lib/constants";
import { formatPmAmmError, getSignerClient } from "@/lib/pm-amm";
import { useCallOut } from "@/components/Providers";
import type { LivePriceResult } from "@/app/api/price/route";

interface CreateCallOutModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function CreateCallOutModal({ open, onClose, onCreated }: CreateCallOutModalProps) {
  const wallet = useWallet();
  const { refreshBalances } = useCallOut();

  const [lane, setLane] = useState<"pyth" | "group">("pyth");
  const [asset, setAsset] = useState<SupportedAsset["symbol"]>("SOL");
  const [direction, setDirection] = useState<">" | "<">(">");
  const [strike, setStrike] = useState<string>("");
  const [liveSpot, setLiveSpot] = useState<LivePriceResult | null>(null);
  const [expiryHours, setExpiryHours] = useState<number>(1);

  // Group / Friend Call fields
  const [question, setQuestion] = useState<string>("");
  const [sourceUrl, setSourceUrl] = useState<string>("");

  // Commitment Vault parameters
  const [commitSecs, setCommitSecs] = useState<number>(300);
  const [minTotalUsdc, setMinTotalUsdc] = useState<number>(10);
  const [initialSide, setInitialSide] = useState<"yes" | "no">("yes");
  const [initialStake, setInitialStake] = useState<number>(5);

  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    vaultPda: string;
    createSig: string;
    commitSig?: string;
  } | null>(null);
  const strikeMultiplierRef = useRef<number>(1);

  useEffect(() => {
    if (!open || lane !== "pyth") return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/price?symbol=${asset}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as LivePriceResult;
        if (active) {
          setLiveSpot(data);
          const mult = strikeMultiplierRef.current;
          strikeMultiplierRef.current = 1;
          setStrike((data.price * mult).toFixed(SUPPORTED_ASSETS[asset].decimals));
        }
      } catch {
        // Ignore transient price fetch error
      }
    })();
    return () => {
      active = false;
    };
  }, [open, lane, asset]);

  if (!open) return null;

  const marketDurationSecs = expiryHours * 3600;
  const targetExpiryTs = Math.floor(Date.now() / 1000) + commitSecs + marketDurationSecs;
  const computedName =
    lane === "pyth"
      ? formatPythCallName(asset, direction, Number(strike) || 0, targetExpiryTs)
      : question.trim().slice(0, 64);
  const nameBytes = new TextEncoder().encode(computedName).length;

  const validateCallOutForm = (opts: {
    laneValue: "pyth" | "group";
    strikeValue: string;
    bytes: number;
    commitWindow: number;
    minPool: number;
  }): string | null => {
    if (opts.laneValue === "pyth") {
      const parsedStrike = Number(opts.strikeValue);
      if (!Number.isFinite(parsedStrike) || parsedStrike <= 0) {
        return "Validation Guard Blocked: Pyth strike price must be greater than $0.";
      }
    }
    if (opts.bytes < 1 || opts.bytes > 64) {
      return "Validation Guard Blocked: CallOut title must be 1 to 64 bytes.";
    }
    if (opts.commitWindow < 60) {
      return "Validation Guard Blocked: Commit window must be at least 60 seconds.";
    }
    if (opts.minPool <= 0) {
      return "Validation Guard Blocked: Minimum USDC threshold must be greater than 0 (dust vaults rejected).";
    }
    return null;
  };

  const applyPythPreset = async (
    targetAsset: SupportedAsset["symbol"],
    multiplier: number,
    hours: number,
    minPool: number
  ) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setCreatedResult(null);
    strikeMultiplierRef.current = multiplier;
    setLane("pyth");
    setAsset(targetAsset);
    setDirection(">");
    setExpiryHours(hours);
    setCommitSecs(300);
    setMinTotalUsdc(minPool);
    setInitialSide("yes");
    setInitialStake(5);

    try {
      const res = await fetch(`/api/price?symbol=${targetAsset}`, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as LivePriceResult;
        setLiveSpot(data);
        setStrike((data.price * multiplier).toFixed(SUPPORTED_ASSETS[targetAsset].decimals));
      }
    } catch {
      // useEffect will retry
    }
  };

  const applyGroupPreset = () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setCreatedResult(null);
    setLane("group");
    setQuestion("Will SOL flip $200 before Friday?");
    setSourceUrl("https://coingecko.com");
    setExpiryHours(24);
    setCommitSecs(300);
    setMinTotalUsdc(10);
    setInitialSide("yes");
    setInitialStake(5);
  };

  const runValidationGuardTest = () => {
    setStatusMsg(null);
    setCreatedResult(null);
    setLane("pyth");
    setStrike("0");
    setCommitSecs(15);
    setMinTotalUsdc(0);
    const guardError = validateCallOutForm({
      laneValue: "pyth",
      strikeValue: "0",
      bytes: nameBytes,
      commitWindow: 15,
      minPool: 0,
    });
    setErrorMsg(guardError);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setCreatedResult(null);

    const validationError = validateCallOutForm({
      laneValue: lane,
      strikeValue: strike,
      bytes: nameBytes,
      commitWindow: commitSecs,
      minPool: minTotalUsdc,
    });
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    if (!wallet.publicKey) {
      setErrorMsg("Connect your Solana Devnet wallet to sign & submit this vault.");
      return;
    }

    setSubmitting(true);
    try {
      const client = getSignerClient(wallet);
      setStatusMsg("1/2 Creating Commitment Vault on Solana Devnet...");
      const { vaultPda, signature: createSig } = await client.send.createVault({
        name: computedName,
        commitDurationSecs: commitSecs,
        marketDurationSecs,
        minTotalUsdc,
      });

      let commitSig: string | undefined;
      if (initialStake > 0) {
        setStatusMsg(
          `2/2 Staking ${initialStake} mUSDC on ${initialSide.toUpperCase()}...`
        );
        commitSig = await client.send.vaultCommit(
          new PublicKey(vaultPda),
          initialSide,
          initialStake
        );
      }

      setCreatedResult({ vaultPda, createSig, commitSig });
      setStatusMsg(null);
      await refreshBalances();
      onCreated();
    } catch (err) {
      setErrorMsg(formatPmAmmError(err));
      setStatusMsg(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-emerald-900/70 bg-[#071A14] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-emerald-900/60 pb-3">
          <div>
            <h2 className="text-lg font-bold text-white">Create a CallOut</h2>
            <p className="text-xs text-emerald-100/60">
              Crowd-bootstrap a pm-AMM Commitment Vault. You earn 1% creator fee on all swaps.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-emerald-100/60 hover:bg-[#0D2820] hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* One-Click Presets & Validation Guard Test */}
        <div className="mt-4 space-y-2">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-100/55">
            One-Click Live Presets &amp; Guard Check
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => applyPythPreset("SOL", 1.05, 1, 10)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#00E699]/30 bg-[#0D2820] px-2.5 py-1.5 text-[11px] font-semibold text-[#00E699] hover:bg-emerald-900/50 transition cursor-pointer"
            >
              <Zap className="h-3 w-3" />
              SOL +5% in 1h (Pyth)
            </button>
            <button
              type="button"
              onClick={() => applyPythPreset("BTC", 1.02, 4, 20)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#00E699]/30 bg-[#0D2820] px-2.5 py-1.5 text-[11px] font-semibold text-[#00E699] hover:bg-emerald-900/50 transition cursor-pointer"
            >
              <Zap className="h-3 w-3" />
              BTC Breakout Tonight (Pyth)
            </button>
            <button
              type="button"
              onClick={applyGroupPreset}
              className="inline-flex items-center gap-1 rounded-lg border border-[#F5B041]/30 bg-[#0D2820] px-2.5 py-1.5 text-[11px] font-semibold text-[#F5B041] hover:bg-emerald-900/50 transition cursor-pointer"
            >
              <Shield className="h-3 w-3" />
              Group Call: Demo Bet
            </button>
            <button
              type="button"
              onClick={runValidationGuardTest}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20 transition cursor-pointer"
            >
              <AlertTriangle className="h-3 w-3" />
              Simulate Invalid Strike / Dust Vault
            </button>
          </div>
        </div>

        {/* Lane Selector */}
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#0D2820] p-1 border border-emerald-900/60">
          <button
            type="button"
            onClick={() => setLane("pyth")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
              lane === "pyth"
                ? "bg-emerald-500 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Pyth Price Call
          </button>
          <button
            type="button"
            onClick={() => setLane("group")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
              lane === "group"
                ? "bg-emerald-500 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            Group / Friend Call
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {lane === "pyth" ? (
            <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                    Asset
                  </label>
                  <select
                    value={asset}
                    onChange={(e) =>
                      setAsset(e.target.value as SupportedAsset["symbol"])
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs font-semibold text-white"
                  >
                    {Object.values(SUPPORTED_ASSETS).map((a) => (
                      <option key={a.symbol} value={a.symbol}>
                        {a.pair}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                    Condition
                  </label>
                  <select
                    value={direction}
                    onChange={(e) => setDirection(e.target.value as ">" | "<")}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs font-semibold text-white"
                  >
                    <option value=">">Above (&gt;)</option>
                    <option value="<">Below (&lt;)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                    Strike USD
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={strike}
                    onChange={(e) => setStrike(e.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 font-mono text-xs text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
                <span>
                  Live Spot:{" "}
                  <strong className="font-mono text-emerald-400">
                    {liveSpot ? `$${liveSpot.price.toFixed(SUPPORTED_ASSETS[asset].decimals)}` : "Loading..."}
                  </strong>{" "}
                  {liveSpot && (
                    <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] uppercase">
                      {liveSpot.source}
                    </span>
                  )}
                </span>
                <span className="font-mono text-[10px] text-zinc-500">
                  Feed: 0x{SUPPORTED_ASSETS[asset].pythFeedId.slice(0, 10)}...
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                  Market Expiry
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[1, 4, 24].map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setExpiryHours(h)}
                      className={`rounded-lg border py-1.5 text-xs font-semibold cursor-pointer ${
                        expiryHours === h
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                          : "border-zinc-800 bg-zinc-950 text-zinc-400"
                      }`}
                    >
                      {h}h
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-[11px]">
                <div className="text-zinc-500">On-chain Deterministic Title ({nameBytes}/64 bytes):</div>
                <div className="font-mono text-zinc-200 mt-0.5">{computedName}</div>
              </div>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5">
              <div>
                <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                  <label>Binary YES/NO Question</label>
                  <span className="font-mono">{nameBytes}/64 bytes</span>
                </div>
                <input
                  type="text"
                  required
                  maxLength={64}
                  placeholder="Will ETH flip BTC market cap this month?"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                    Resolution Source URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://coingecko.com"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                    Duration
                  </label>
                  <select
                    value={expiryHours}
                    onChange={(e) => setExpiryHours(Number(e.target.value))}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                  >
                    <option value={1}>1 hour</option>
                    <option value={4}>4 hours</option>
                    <option value={24}>24 hours</option>
                    <option value={168}>7 days</option>
                  </select>
                </div>
              </div>

              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                <strong>Resolution Authority:</strong>{" "}
                <span className="font-mono">
                  {wallet.publicKey ? shortenAddress(wallet.publicKey.toBase58(), 6) : "Connect wallet"}
                </span>
                <p className="mt-1 text-amber-300/80">
                  Authority resolves YES/NO after expiry based on the stated source.
                </p>
              </div>
            </div>
          )}

          {/* Commitment Vault Mechanics */}
          <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/30 p-3.5">
            <div className="text-xs font-semibold text-zinc-200">
              Commitment Vault Settings
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Commit Window
                </label>
                <select
                  value={commitSecs}
                  onChange={(e) => setCommitSecs(Number(e.target.value))}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                >
                  <option value={60}>1 min (fast test)</option>
                  <option value={300}>5 mins</option>
                  <option value={900}>15 mins</option>
                  <option value={3600}>1 hour</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Min Pool Target (mUSDC)
                </label>
                <input
                  type="number"
                  min={1}
                  step="1"
                  value={minTotalUsdc}
                  onChange={(e) => setMinTotalUsdc(Number(e.target.value))}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 font-mono text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Your Opening Call
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setInitialSide("yes")}
                    className={`rounded-lg py-2 text-xs font-bold border cursor-pointer ${
                      initialSide === "yes"
                        ? "border-emerald-500 bg-emerald-500/20 text-emerald-300"
                        : "border-zinc-800 bg-zinc-950 text-zinc-400"
                    }`}
                  >
                    YES
                  </button>
                  <button
                    type="button"
                    onClick={() => setInitialSide("no")}
                    className={`rounded-lg py-2 text-xs font-bold border cursor-pointer ${
                      initialSide === "no"
                        ? "border-rose-500 bg-rose-500/20 text-rose-300"
                        : "border-zinc-800 bg-zinc-950 text-zinc-400"
                    }`}
                  >
                    NO
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Initial Stake (mUSDC)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={initialStake}
                  onChange={(e) => setInitialStake(Number(e.target.value))}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 font-mono text-xs text-white"
                />
              </div>
            </div>
          </div>

          {statusMsg && (
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-300">
              {statusMsg}
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {errorMsg}
            </div>
          )}

          {createdResult && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs space-y-2">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Commitment Vault Live on Devnet!
              </div>
              <div className="flex flex-wrap gap-3">
                <a
                  href={explorerTxUrl(createdResult.createSig)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sky-400 underline"
                >
                  Vault Tx <ExternalLink className="h-3 w-3" />
                </a>
                {createdResult.commitSig && (
                  <a
                    href={explorerTxUrl(createdResult.commitSig)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sky-400 underline"
                  >
                    Stake Tx <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <Link
                  href={`/market/${createdResult.vaultPda}`}
                  onClick={onClose}
                  className="font-semibold text-emerald-300 underline"
                >
                  Open Vault Page →
                </Link>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 transition cursor-pointer"
          >
            {submitting ? "Submitting to Devnet..." : "Launch CallOut Vault"}
          </button>
        </form>
      </div>
    </div>
  );
}
