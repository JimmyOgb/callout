"use client";

import React from "react";
import { Activity, Layers, ShieldCheck, Users, Wallet } from "lucide-react";
import type { TractionMetrics } from "@/lib/pm-amm";

export function TractionBar({
  metrics,
  loading,
}: {
  metrics: TractionMetrics | null;
  loading: boolean;
}) {
  const items = [
    {
      label: "pm-AMM Active Vaults",
      value: metrics ? metrics.activeVaults.toLocaleString() : "—",
      icon: Layers,
      accent: "text-[#F5B041]",
    },
    {
      label: "pm-AMM Live Pools",
      value: metrics ? metrics.liveMarkets.toLocaleString() : "—",
      icon: Activity,
      accent: "text-[#00E699]",
    },
    {
      label: "Devnet Pools & Commits",
      value: metrics ? metrics.totalCommitsAndPools.toLocaleString() : "—",
      icon: ShieldCheck,
      accent: "text-sky-400",
    },
    {
      label: "Devnet Active TVL",
      value: metrics
        ? `$${metrics.totalLiquidityUsdc.toLocaleString(undefined, {
            maximumFractionDigits: 0,
          })}`
        : "—",
      icon: Wallet,
      accent: "text-[#00E699]",
    },
    {
      label: "Devnet Unique Wallets",
      value: metrics ? metrics.uniqueWallets.toLocaleString() : "—",
      icon: Users,
      accent: "text-emerald-300",
    },
  ];

  return (
    <div className="border-b border-emerald-900/50 bg-[#0D2820]/40">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 py-2.5 sm:grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="flex items-center gap-2.5">
              <Icon className={`h-4 w-4 shrink-0 ${item.accent}`} />
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                  {item.label}
                </div>
                <div className="font-mono text-sm font-bold text-zinc-100">
                  {loading && !metrics ? "..." : item.value}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
