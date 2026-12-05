"use client";

import React, { useState } from "react";
import { Check, Copy, Download, ExternalLink, Send, Share2 } from "lucide-react";
import { explorerTxUrl, shortenAddress } from "@/lib/constants";

interface ReceiptCardProps {
  address: string;
  title: string;
  yesPct: number;
  statusLabel: string;
  lastTx?: string | null;
  positionSummary?: string | null;
}

export function ReceiptCard({
  address,
  title,
  yesPct,
  statusLabel,
  lastTx,
  positionSummary,
}: ReceiptCardProps) {
  const [copied, setCopied] = useState(false);

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/market/${address}`
      : `/market/${address}`;

  const shareText = `CallOut: "${title}" — YES ${yesPct}% / NO ${100 - yesPct}% (${statusLabel}). Put your money where your mouth is:`;

  const copyLink = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadReceipt = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 420;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#09090b";
    ctx.fillRect(0, 0, 800, 420);

    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 3;
    ctx.strokeRect(16, 16, 768, 388);

    ctx.fillStyle = "#10b981";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText("CALLOUT // SOLANA DEVNET RECEIPT", 40, 62);

    ctx.fillStyle = "#a1a1aa";
    ctx.font = "16px monospace";
    ctx.fillText(`Address: ${shortenAddress(address, 8)}  |  ${statusLabel}`, 40, 92);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px sans-serif";
    const words = title.split(" ");
    let line = "";
    let y = 150;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 710) {
        ctx.fillText(line, 40, y);
        line = w;
        y += 36;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, 40, y);

    ctx.fillStyle = "#34d399";
    ctx.font = "bold 36px monospace";
    ctx.fillText(`YES ${yesPct}%`, 40, 275);

    ctx.fillStyle = "#fb7185";
    ctx.fillText(`NO ${100 - yesPct}%`, 260, 275);

    if (positionSummary) {
      ctx.fillStyle = "#e4e4e7";
      ctx.font = "18px monospace";
      ctx.fillText(positionSummary, 40, 325);
    }

    if (lastTx) {
      ctx.fillStyle = "#38bdf8";
      ctx.font = "14px monospace";
      ctx.fillText(`Tx: ${lastTx}`, 40, 370);
    }

    const link = document.createElement("a");
    link.download = `callout-${address.slice(0, 8)}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-300">
          <Share2 className="h-4 w-4 text-emerald-400 shrink-0" />
          Shareable Receipt Card
        </div>
        <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
          {statusLabel}
        </span>
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 space-y-1.5 text-xs min-w-0">
        <div className="font-semibold text-zinc-100 break-words">{title}</div>
        <div className="flex items-center gap-4 font-mono text-xs">
          <span className="text-emerald-400">YES {yesPct}%</span>
          <span className="text-rose-400">NO {100 - yesPct}%</span>
        </div>
        {positionSummary && (
          <div className="font-mono text-[11px] text-zinc-300">{positionSummary}</div>
        )}
        {lastTx && (
          <a
            href={explorerTxUrl(lastTx)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-mono text-[11px] text-sky-400 underline"
          >
            Tx: {shortenAddress(lastTx, 8)} <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button
          type="button"
          onClick={copyLink}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy Link"}
        </button>

        <a
          href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
        >
          <Send className="h-3.5 w-3.5" />
          Telegram
        </a>

        <a
          href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
        >
          Post on X
        </a>

        <button
          type="button"
          onClick={downloadReceipt}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          PNG Card
        </button>
      </div>
    </div>
  );
}
