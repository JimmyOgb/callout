import { PublicKey } from "@solana/web3.js";

export const SOLANA_RPC_URL =
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";

export const PM_AMM_PROGRAM_ID = new PublicKey(
  process.env.NEXT_PUBLIC_PM_AMM_PROGRAM_ID ||
    "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y"
);

export const COLLATERAL_MINT = new PublicKey(
  process.env.NEXT_PUBLIC_COLLATERAL_MINT ||
    "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"
);

export const PM_AMM_FAUCET_URL = "https://pm-amm-devnet.vercel.app/api/faucet";
export const PYTH_HERMES_URL =
  process.env.NEXT_PUBLIC_PYTH_HERMES_URL || "https://hermes.pyth.network";
export const MARKET_ACCOUNT_SIZE = 443;
export const USDC_DECIMALS = 6;

export const VERIFIED_PROOF = {
  programId: PM_AMM_PROGRAM_ID.toBase58(),
  collateralMint: COLLATERAL_MINT.toBase58(),
  vaultPda: "HngYjL1ZeATHpjPTEfSgCXtsK5pb2awSdMdCZDzzMTeq",
  marketPda: "25fvCEUE9xpHFjLwS4VPNTiRuAfTMULPgRG4CRAh9SWq",
  swapTxSignature:
    "5ZrtRCJdLdcJ6FrP1RamYfr1sNMLk86jkne8cpLRp57WVkbjxohcUkvmWqZvLuJpiSbgjAeH1UE8YyoQFVk1zqj3",
} as const;

export interface SupportedAsset {
  symbol: "SOL" | "BTC" | "ETH" | "JUP" | "BONK";
  pair: string;
  pythFeedId: string;
  coingeckoId: string;
  decimals: number;
}

export const SUPPORTED_ASSETS: Record<SupportedAsset["symbol"], SupportedAsset> = {
  SOL: {
    symbol: "SOL",
    pair: "SOL/USD",
    pythFeedId: "ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d",
    coingeckoId: "solana",
    decimals: 2,
  },
  BTC: {
    symbol: "BTC",
    pair: "BTC/USD",
    pythFeedId: "e62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43",
    coingeckoId: "bitcoin",
    decimals: 0,
  },
  ETH: {
    symbol: "ETH",
    pair: "ETH/USD",
    pythFeedId: "ff61491a931112ddf1bd8147cd1b641375f79f5825126d665480874634fd0ace",
    coingeckoId: "ethereum",
    decimals: 2,
  },
  JUP: {
    symbol: "JUP",
    pair: "JUP/USD",
    pythFeedId: "0a0408d619e9380abad35060f9192039ed5042fa6f82301d0e48bb52be830996",
    coingeckoId: "jupiter-exchange-solana",
    decimals: 4,
  },
  BONK: {
    symbol: "BONK",
    pair: "BONK/USD",
    pythFeedId: "72b021217ca3fe68922a19aaf990109cb9d84e9ad004b4d2025ad6f529314419",
    coingeckoId: "bonk",
    decimals: 6,
  },
};

export function explorerTxUrl(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
}

export function explorerAddressUrl(address: string): string {
  return `https://explorer.solana.com/address/${address}?cluster=devnet`;
}

export function shortenAddress(addr: string, chars = 4): string {
  if (!addr || addr.length <= chars * 2 + 2) return addr;
  return `${addr.slice(0, chars)}...${addr.slice(-chars)}`;
}

export interface ParsedPythCall {
  isPythCall: true;
  asset: SupportedAsset["symbol"];
  direction: ">" | "<";
  strike: number;
  expiryTs: number | null;
  feedId: string;
}

/**
 * Compact 1..64 byte format for Pyth Price Calls stored directly in the on-chain name:
 * e.g. "SOL>$70.00 @1796400000"
 */
export function formatPythCallName(
  asset: SupportedAsset["symbol"],
  direction: ">" | "<",
  strike: number,
  expiryTs: number
): string {
  const decimals = SUPPORTED_ASSETS[asset].decimals;
  const strikeStr = strike.toFixed(decimals);
  const raw = `${asset}${direction}$${strikeStr} @${expiryTs}`;
  return raw.slice(0, 64);
}

export function parsePythCallName(name: string): ParsedPythCall | null {
  const match = name.trim().match(/^(SOL|BTC|ETH|JUP|BONK)\s*([><])\s*\$?([\d.,]+)(?:\s*@\s*(\d+))?/i);
  if (!match) return null;
  const asset = match[1].toUpperCase() as SupportedAsset["symbol"];
  const direction = match[2] as ">" | "<";
  const strike = Number(match[3].replace(/,/g, ""));
  const expiryTs = match[4] ? Number(match[4]) : null;
  if (!Number.isFinite(strike)) return null;
  return {
    isPythCall: true,
    asset,
    direction,
    strike,
    expiryTs,
    feedId: SUPPORTED_ASSETS[asset].pythFeedId,
  };
}
