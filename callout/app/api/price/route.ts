import { NextRequest, NextResponse } from "next/server";
import { HermesClient } from "@pythnetwork/hermes-client";
import { SUPPORTED_ASSETS, type SupportedAsset } from "@/lib/constants";

export interface LivePriceResult {
  symbol: SupportedAsset["symbol"];
  price: number;
  publishTime: number;
  source: "pyth" | "coingecko";
  feedId: string;
}

interface CacheEntry {
  data: LivePriceResult;
  expiresAt: number;
}

const PRICE_CACHE = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 5_000;

async function fetchFromPyth(
  assets: SupportedAsset[]
): Promise<Map<SupportedAsset["symbol"], LivePriceResult>> {
  const hermesUrl = process.env.NEXT_PUBLIC_PYTH_HERMES_URL || "https://hermes.pyth.network";
  const pythApiKey = process.env.PYTH_API_KEY;
  if (!pythApiKey) {
    throw new Error("PYTH_API_KEY not configured");
  }

  const hermes = new HermesClient(hermesUrl, {
    accessToken: pythApiKey,
    httpRetries: 0,
    timeout: 4500,
  });

  const ids = assets.map((a) => a.pythFeedId);
  const update = await hermes.getLatestPriceUpdates(ids, { parsed: true });
  const results = new Map<SupportedAsset["symbol"], LivePriceResult>();

  for (const parsed of update.parsed ?? []) {
    const asset = assets.find(
      (a) => a.pythFeedId.toLowerCase() === parsed.id.toLowerCase()
    );
    if (!asset) continue;
    const price = Number(parsed.price.price) * Math.pow(10, parsed.price.expo);
    results.set(asset.symbol, {
      symbol: asset.symbol,
      price,
      publishTime: parsed.price.publish_time,
      source: "pyth",
      feedId: `0x${asset.pythFeedId}`,
    });
  }

  if (results.size === 0) {
    throw new Error("Pyth Hermes returned no parsed prices");
  }
  return results;
}

async function fetchFromCoinGecko(
  assets: SupportedAsset[]
): Promise<Map<SupportedAsset["symbol"], LivePriceResult>> {
  const cgApiKey = process.env.COINGECKO_API_KEY;
  if (!cgApiKey) {
    throw new Error("COINGECKO_API_KEY not configured");
  }

  const ids = assets.map((a) => a.coingeckoId).join(",");
  const query = `ids=${encodeURIComponent(ids)}&vs_currencies=usd&include_last_updated_at=true`;

  const candidates = [
    {
      url: `https://pro-api.coingecko.com/api/v3/simple/price?${query}`,
      header: "x-cg-pro-api-key",
    },
    {
      url: `https://api.coingecko.com/api/v3/simple/price?${query}`,
      header: "x-cg-demo-api-key",
    },
  ];

  let payload: Record<string, { usd?: number; last_updated_at?: number }> | null = null;
  let lastStatus = 0;

  for (const candidate of candidates) {
    const res = await fetch(candidate.url, {
      headers: { [candidate.header]: cgApiKey },
      cache: "no-store",
    });
    if (res.ok) {
      payload = (await res.json()) as Record<
        string,
        { usd?: number; last_updated_at?: number }
      >;
      break;
    }
    lastStatus = res.status;
  }

  if (!payload) {
    throw new Error(`CoinGecko fallback failed with status ${lastStatus}`);
  }

  const results = new Map<SupportedAsset["symbol"], LivePriceResult>();
  const nowSec = Math.floor(Date.now() / 1000);

  for (const asset of assets) {
    const entry = payload[asset.coingeckoId];
    if (entry && typeof entry.usd === "number") {
      results.set(asset.symbol, {
        symbol: asset.symbol,
        price: entry.usd,
        publishTime: entry.last_updated_at ?? nowSec,
        source: "coingecko",
        feedId: `0x${asset.pythFeedId}`,
      });
    }
  }

  if (results.size === 0) {
    throw new Error("CoinGecko returned no matching prices");
  }
  return results;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const singleSymbol = searchParams.get("symbol")?.toUpperCase();
  const multiSymbols = searchParams.get("symbols");

  const requestedKeys = (
    multiSymbols
      ? multiSymbols.split(",").map((s) => s.trim().toUpperCase())
      : [singleSymbol || "SOL"]
  ).filter((s): s is SupportedAsset["symbol"] => s in SUPPORTED_ASSETS);

  if (requestedKeys.length === 0) {
    return NextResponse.json(
      { error: "Unsupported symbol. Use SOL, BTC, ETH, JUP, or BONK." },
      { status: 400 }
    );
  }

  const now = Date.now();
  const cachedMap = new Map<SupportedAsset["symbol"], LivePriceResult>();
  const missingAssets: SupportedAsset[] = [];

  for (const sym of requestedKeys) {
    const hit = PRICE_CACHE.get(sym);
    if (hit && hit.expiresAt > now) {
      cachedMap.set(sym, hit.data);
    } else {
      missingAssets.push(SUPPORTED_ASSETS[sym]);
    }
  }

  if (missingAssets.length > 0) {
    let fetched: Map<SupportedAsset["symbol"], LivePriceResult>;
    try {
      fetched = await fetchFromPyth(missingAssets);
    } catch {
      try {
        fetched = await fetchFromCoinGecko(missingAssets);
      } catch (fallbackErr) {
        return NextResponse.json(
          {
            error:
              fallbackErr instanceof Error
                ? fallbackErr.message
                : "Failed to fetch live prices",
          },
          { status: 502 }
        );
      }
    }

    for (const [sym, data] of fetched.entries()) {
      PRICE_CACHE.set(sym, { data, expiresAt: now + CACHE_TTL_MS });
      cachedMap.set(sym, data);
    }
  }

  if (!multiSymbols && singleSymbol) {
    const single = cachedMap.get(singleSymbol as SupportedAsset["symbol"]);
    if (!single) {
      return NextResponse.json({ error: "Price unavailable" }, { status: 404 });
    }
    return NextResponse.json(single);
  }

  const prices: Record<string, LivePriceResult> = {};
  for (const sym of requestedKeys) {
    const val = cachedMap.get(sym);
    if (val) prices[sym] = val;
  }

  return NextResponse.json({ prices });
}
