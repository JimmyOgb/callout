import { Connection, PublicKey } from "@solana/web3.js";
import { PmAmmClient, decodeName } from "@pm-amm/sdk";
import { HermesClient } from "@pythnetwork/hermes-client";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Fallback to process.env
}

async function testCoinGecko(apiKey: string) {
  const endpoints = [
    {
      name: "CoinGecko Pro",
      url: "https://pro-api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd&include_last_updated_at=true",
      header: "x-cg-pro-api-key",
    },
    {
      name: "CoinGecko Demo",
      url: "https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd&include_last_updated_at=true",
      header: "x-cg-demo-api-key",
    },
  ];

  for (const ep of endpoints) {
    const res = await fetch(ep.url, { headers: { [ep.header]: apiKey } });
    if (res.ok) {
      const data = (await res.json()) as {
        solana?: { usd?: number; last_updated_at?: number };
      };
      const price = data.solana?.usd;
      const updatedAt = data.solana?.last_updated_at;
      console.log(
        `${ep.name} SOL/USD: $${price} (last_updated_at=${updatedAt}, ${
          updatedAt ? new Date(updatedAt * 1000).toISOString() : "n/a"
        })`
      );
      return ep.name;
    }
    console.log(`${ep.name} returned HTTP ${res.status}`);
  }
  throw new Error("Both CoinGecko Pro and Demo endpoints failed");
}

async function main() {
  const rpcUrl = process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "https://api.devnet.solana.com";
  const programIdStr = process.env.NEXT_PUBLIC_PM_AMM_PROGRAM_ID;
  const collateralMintStr = process.env.NEXT_PUBLIC_COLLATERAL_MINT;
  const hermesUrl = process.env.NEXT_PUBLIC_PYTH_HERMES_URL ?? "https://hermes.pyth.network";
  const pythApiKey = process.env.PYTH_API_KEY;
  const cgApiKey = process.env.COINGECKO_API_KEY;

  if (!programIdStr || !collateralMintStr) {
    throw new Error("Missing NEXT_PUBLIC_PM_AMM_PROGRAM_ID or NEXT_PUBLIC_COLLATERAL_MINT");
  }

  console.log("=== 1. Solana Devnet pm-AMM Connectivity ===");
  console.log("RPC:", rpcUrl);
  console.log("Program ID:", programIdStr);
  console.log("Collateral Mint:", collateralMintStr);

  const connection = new Connection(rpcUrl, "confirmed");
  const client = PmAmmClient.readOnly(
    connection,
    new PublicKey(programIdStr),
    new PublicKey(collateralMintStr)
  );

  const [markets, vaults] = await Promise.all([
    client.fetchAllMarkets(443),
    client.fetchAllVaults(),
  ]);

  console.log(`Live Devnet Markets (size 443) count: ${markets.length}`);
  if (markets.length > 0) {
    const sample = markets[0];
    console.log(`Sample Market #0: ${sample.publicKey.toBase58()} — "${decodeName(sample.account.name)}"`);
  }
  console.log(`Live Devnet Commitment Vaults count: ${vaults.length}`);
  if (vaults.length > 0) {
    const sampleV = vaults[0];
    console.log(`Sample Vault #0: ${sampleV.publicKey.toBase58()} — "${decodeName(sampleV.account.name)}"`);
  }

  console.log("\n=== 2. Pyth Hermes Live SOL/USD Feed ===");
  console.log("Hermes URL:", hermesUrl, "| PYTH_API_KEY:", pythApiKey ? "[REDACTED]" : "MISSING");
  if (!pythApiKey) {
    throw new Error("PYTH_API_KEY is missing in .env.local");
  }

  const SOL_FEED_ID = "ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d";
  try {
    const hermes = new HermesClient(hermesUrl, { accessToken: pythApiKey });
    const update = await hermes.getLatestPriceUpdates([SOL_FEED_ID], { parsed: true });
    const parsed = update.parsed?.[0];
    if (!parsed) {
      throw new Error("No parsed price update returned from Pyth Hermes");
    }

    const livePrice = Number(parsed.price.price) * Math.pow(10, parsed.price.expo);
    const publishTime = parsed.price.publish_time;
    console.log(`Feed ID: 0x${SOL_FEED_ID}`);
    console.log(`Live SOL/USD Price: $${livePrice.toFixed(4)}`);
    console.log(`Publish Timestamp: ${publishTime} (${new Date(publishTime * 1000).toISOString()})`);
  } catch (err) {
    console.warn(`Pyth Hermes failed (${err instanceof Error ? err.message : String(err)}) — testing CoinGecko fallback...`);
  }

  console.log("\n=== 3. CoinGecko Fallback Check ===");
  console.log("COINGECKO_API_KEY:", cgApiKey ? "[REDACTED]" : "MISSING");
  if (!cgApiKey) {
    throw new Error("COINGECKO_API_KEY is missing in .env.local");
  }
  await testCoinGecko(cgApiKey);
}

main().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
