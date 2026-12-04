import { NextRequest, NextResponse } from "next/server";
import { PM_AMM_FAUCET_URL } from "@/lib/constants";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { wallet?: string };
    if (!body.wallet || typeof body.wallet !== "string") {
      return NextResponse.json({ error: "Missing wallet public key" }, { status: 400 });
    }

    const upstream = await fetch(PM_AMM_FAUCET_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ wallet: body.wallet }),
    });

    const data = await upstream.json();
    return NextResponse.json(data, { status: upstream.status });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Faucet request failed" },
      { status: 502 }
    );
  }
}
