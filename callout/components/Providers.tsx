"use client";

import { Buffer } from "buffer";
if (typeof globalThis.Buffer === "undefined") {
  globalThis.Buffer = Buffer;
}

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ConnectionProvider, WalletProvider, useWallet } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { PhantomWalletAdapter, SolflareWalletAdapter } from "@solana/wallet-adapter-wallets";
import "@solana/wallet-adapter-react-ui/styles.css";
import { SOLANA_RPC_URL } from "@/lib/constants";
import { fetchWalletBalances, type WalletBalances } from "@/lib/pm-amm";

interface TelegramInfo {
  isTelegram: boolean;
  username: string | null;
  firstName: string | null;
}

interface CallOutContextValue {
  balances: WalletBalances;
  balancesLoading: boolean;
  refreshBalances: () => Promise<void>;
  claimFaucet: () => Promise<{ ok: boolean; message: string; signature?: string; solSkipped?: string }>;
  faucetLoading: boolean;
  telegram: TelegramInfo;
  openCreateModal: () => void;
  setOpenCreateModal: (fn: () => void) => void;
}

const CallOutContext = createContext<CallOutContextValue | null>(null);

export function useCallOut() {
  const ctx = useContext(CallOutContext);
  if (!ctx) throw new Error("useCallOut must be used inside Providers");
  return ctx;
}

function CallOutStateProvider({ children }: { children: React.ReactNode }) {
  const { publicKey } = useWallet();
  const [balances, setBalances] = useState<WalletBalances>({ sol: 0, usdc: 0 });
  const [balancesLoading, setBalancesLoading] = useState(false);
  const [faucetLoading, setFaucetLoading] = useState(false);
  const [telegram, setTelegram] = useState<TelegramInfo>({
    isTelegram: false,
    username: null,
    firstName: null,
  });
  const [createHandler, setCreateHandler] = useState<(() => void)>(() => () => {});

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const mod = await import("@twa-dev/sdk");
        const WebApp = mod.default;
        if (WebApp && WebApp.initData) {
          WebApp.ready();
          WebApp.expand();
          if (mounted) {
            setTelegram({
              isTelegram: true,
              username: WebApp.initDataUnsafe?.user?.username ?? null,
              firstName: WebApp.initDataUnsafe?.user?.first_name ?? null,
            });
          }
        }
      } catch {
        // Normal browser fallback
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const refreshBalances = useCallback(async () => {
    if (!publicKey) {
      setBalances({ sol: 0, usdc: 0 });
      return;
    }
    setBalancesLoading(true);
    try {
      const b = await fetchWalletBalances(publicKey);
      setBalances(b);
    } catch {
      // Keep previous balances on transient RPC error
    } finally {
      setBalancesLoading(false);
    }
  }, [publicKey]);

  useEffect(() => {
    refreshBalances();
    if (!publicKey) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        refreshBalances();
      }
    }, 20_000);
    return () => clearInterval(id);
  }, [publicKey, refreshBalances]);

  const claimFaucet = useCallback(async () => {
    if (!publicKey) {
      return { ok: false, message: "Connect a Devnet wallet first." };
    }
    setFaucetLoading(true);
    try {
      const res = await fetch("/api/faucet", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet: publicKey.toBase58() }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        signature?: string;
        amount?: number;
        sol?: number;
        solSkipped?: string;
        error?: string;
        message?: string;
      };

      if (!res.ok || !data.ok) {
        return {
          ok: false,
          message: data.error || data.message || `Faucet returned ${res.status}`,
        };
      }

      await refreshBalances();
      const solNote = data.sol && data.sol > 0 ? ` + ${data.sol} SOL` : "";
      return {
        ok: true,
        message: `Received ${data.amount ?? 1000} mUSDC${solNote}`,
        signature: data.signature,
        solSkipped: data.solSkipped,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : "Faucet request failed",
      };
    } finally {
      setFaucetLoading(false);
    }
  }, [publicKey, refreshBalances]);

  const setOpenCreateModal = useCallback((fn: () => void) => {
    setCreateHandler(() => fn);
  }, []);

  const value = useMemo(
    () => ({
      balances,
      balancesLoading,
      refreshBalances,
      claimFaucet,
      faucetLoading,
      telegram,
      openCreateModal: createHandler,
      setOpenCreateModal,
    }),
    [balances, balancesLoading, refreshBalances, claimFaucet, faucetLoading, telegram, createHandler, setOpenCreateModal]
  );

  return <CallOutContext.Provider value={value}>{children}</CallOutContext.Provider>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const wallets = useMemo(
    () => [new PhantomWalletAdapter(), new SolflareWalletAdapter()],
    []
  );

  return (
    <ConnectionProvider endpoint={SOLANA_RPC_URL}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          <CallOutStateProvider>{children}</CallOutStateProvider>
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
