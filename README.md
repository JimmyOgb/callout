# CallOut — Put Your Money Where Your Mouth Is

> **CallOut** turns group-chat predictions into live, self-bootstrapping Solana micro-markets ($50–$5,000 depth) using PREDICT `pm-AMM` Commitment Vaults and deterministic Pyth/CoinGecko price feeds.

## Quick-Access Proof Bar (Solana Devnet)

| Artifact | Value / Proof |
| :--- | :--- |
| **Live App URL** | [https://callout-tau.vercel.app](https://callout-tau.vercel.app) |
| **Telegram Mini App** | [https://t.me/CallOutMarketsBot/app](https://t.me/CallOutMarketsBot/app) |
| **Demo Video** | `[DEMO_VIDEO_URL]` |
| **Wallet-Free Proof Market** | `/market/25fvCEUE9xpHFjLwS4VPNTiRuAfTMULPgRG4CRAh9SWq` ([Solana Explorer](https://explorer.solana.com/address/25fvCEUE9xpHFjLwS4VPNTiRuAfTMULPgRG4CRAh9SWq?cluster=devnet)) |
| **Verified `pm-AMM` Program ID** | `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` ([Solana Explorer](https://explorer.solana.com/address/GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y?cluster=devnet)) |
| **Collateral Mint (Devnet mUSDC)** | `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ` |
| **Verified Vault PDA** | `HngYjL1ZeATHpjPTEfSgCXtsK5pb2awSdMdCZDzzMTeq` ([Solana Explorer](https://explorer.solana.com/address/HngYjL1ZeATHpjPTEfSgCXtsK5pb2awSdMdCZDzzMTeq?cluster=devnet)) |
| **Verified Live Swap Tx** | `5ZrtRCJdLdcJ6FrP1RamYfr1sNMLk86jkne8cpLRp57WVkbjxohcUkvmWqZvLuJpiSbgjAeH1UE8YyoQFVk1zqj3` ([Solana Explorer](https://explorer.solana.com/tx/5ZrtRCJdLdcJ6FrP1RamYfr1sNMLk86jkne8cpLRp57WVkbjxohcUkvmWqZvLuJpiSbgjAeH1UE8YyoQFVk1zqj3?cluster=devnet)) |

**Live E2E State Transition Verified on Devnet:**
- **Faucet:** `5VfKqAUphypSEZDGSq85tGxZdMRLpXyGTYn2Bg3P4cDQNS7iNrAPbEyD33dQqRSmfFxxieo9WurEYJW5yj44bLa6` (`+1,000 mUSDC`)
- **Create Vault (`SOL>$68.36 @1796360018`):** `2vDFD35qezxLf1BdjHx4Z4Y17cB7czQiuSrXiwBUKfj6KPS1aWY186HtEFRo4rKcpRtFX8fviMy7pCT1cDemNLpH`
- **Commit YES (`12 mUSDC`) + Commit NO (`10 mUSDC`):** `4Zmpmzxa...` & `3NHAphGF...` → **Opening Odds: 54.54% YES / 45.46% NO**
- **Launch `pm-AMM` Pool:** `5c8nDLEayRJqpB6eLu8YBkodN6ZMnunLYxfEfmCDmExTqBPWPxkLn1jYLKuyDrYseLyH7mm9tmkB7C8TK8UtXbyH`
- **Buy YES (`5 mUSDC`):** `5ZrtRCJd...` → **Post-Swap Odds: 61.42% YES / 38.58% NO**

---

## Rubric Alignment Matrix

### Track 1: Solana Foundation Main Track
| Criterion | How CallOut Delivers | Proof |
| :--- | :--- | :--- |
| **Real User Need** | Crypto Telegram groups & friend circles make daily price/event calls, but order-book markets cannot list $50–$5,000 micro-markets. | [CreateCallOutModal.tsx](callout/components/CreateCallOutModal.tsx) |
| **Working End-to-End Demo** | Full Devnet lifecycle executed with real transactions: Faucet → Create Vault → Commit YES/NO → Launch Pool → Atomic Swap → Shareable Receipt Card. | [evidence/e2e-devnet.log](evidence/e2e-devnet.log) |
| **Why Solana** | Sub-second finality, ~$0.00025 tx fees enabling $1–$20 micro-bets, and seamless Web + Telegram Mini App wallet UX. | [Providers.tsx](callout/components/Providers.tsx) |
| **Execution Quality** | Zero mock data, wallet-free read mode on `/` and `/market/[address]`, accrual-aware quoting (`pm-amm-helpers.ts`), and 0-error `tsc`/`next build`. | [evidence/build-check.log](evidence/build-check.log) |

### Track 2: PREDICT Spark Bounty
| Criterion | How CallOut Delivers | Proof |
| :--- | :--- | :--- |
| **On-Chain Traction Mechanics** | Live Traction Bar computes Active Vaults, Live Markets, Total Pools & Commits, Active TVL, and Unique Callers directly from Devnet accounts. | [TractionBar.tsx](callout/components/TractionBar.tsx) |
| **Why `pm-AMM` over Order Books / LMSR** | Commitment Vaults crowd-set opening odds with zero market makers; dynamic liquidity decay ($L_t = L_0\sqrt{T-t}$) bounds LVR on 1h–24h expiries. | [pm-amm.ts](callout/lib/pm-amm.ts) |
| **Narrative & Creator Economy** | Every swap pays a 2% USDC-leg fee split 50% DAO / 50% market creator—turning group admins and callers into paid market hosts. | [app/profile/[wallet]/page.tsx](callout/app/profile/%5Bwallet%5D/page.tsx) |
| **Depth of Integration** | Wires `createVault`, `vaultCommit`, `launchVaultMarket`, `claimCommitter`, `refundCommit`, `swap`, `redeemPair`, `depositLiquidity`, `withdrawLiquidity`, `claimLpResiduals`, `resolveMarket`, and `claimWinnings`. | [app/market/[address]/page.tsx](callout/app/market/%5Baddress%5D/page.tsx) |
| **Product Today & Standalone Potential** | Works in any desktop/mobile browser AND as a Telegram Mini App (`@twa-dev/sdk`) with PNG/Telegram/X Receipt Cards. | [ReceiptCard.tsx](callout/components/ReceiptCard.tsx) |

---

## Architectural Decoupling

```mermaid
flowchart LR
  subgraph Presentation["Presentation Layer (Browser / Telegram Mini App)"]
    UI["Next.js App Router\n(/, /market/[address], /profile/[wallet])"]
    TWA["@twa-dev/sdk + Wallet Adapter\n(Wallet-Free Proof Mode + Phantom/Solflare)"]
    Receipt["Shareable Receipt Card\n(PNG Canvas / Telegram / X)"]
  end

  subgraph Proxy["Server-Side Oracle & Faucet Proxy (Secrets Isolated)"]
    PriceAPI["/api/price\n(Pyth Hermes Primary -> CoinGecko Pro Fallback)"]
    FaucetAPI["/api/faucet\n(Devnet 1,000 mUSDC + SOL Drip)"]
  end

  subgraph Chain["On-Chain Settlement Layer (Solana Devnet)"]
    SDK["@pm-amm/sdk + pm-amm-helpers.ts\n(Accrual-Aware Quoting & PDA Reads)"]
    Program["pm-AMM Program\nGV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y"]
  end

  UI --> TWA
  UI --> Receipt
  UI --> PriceAPI
  UI --> FaucetAPI
  UI --> SDK
  SDK --> Program
```

**Why this decoupling matters:**
1. **Zero Client Secret Exposure:** `PYTH_API_KEY`, `COINGECKO_API_KEY`, and any test `PRIVATE_KEY` never enter `NEXT_PUBLIC_*` or client bundles.
2. **Oracle Resilience:** `/api/price` transparently falls back from Pyth Hermes to CoinGecko Pro on `401`/`403`/`429` or network errors, returning `{ source: "pyth" | "coingecko" }` so live UI and settlement checks never stall.
3. **Wallet-Free Judging:** Judges can inspect live Devnet markets, vaults, probabilities, traction metrics, and Explorer proofs without connecting a wallet.

---

## Why Solana & Why PREDICT `pm-AMM`

- **Why Solana:** Micro-markets ($50–$5,000 depth) die on high-gas chains when a $5 call costs $3 in fees. Solana's sub-second confirmation and fraction-of-a-cent fees make 1-hour group-chat CallOuts economically viable.
- **Why PREDICT `pm-AMM`:**
  - **Commitment Vaults** solve cold-start liquidity: the group itself commits YES/NO before launch, setting opening odds without external market makers.
  - **Dynamic Liquidity Decay ($L_t = L_0\sqrt{T-t}$)** protects LPs on short 1h–24h expiries by bounding loss-versus-rebalancing (LVR).
  - **Creator Fee Split (2% USDC-leg, 50/50):** Group admins earn 1% of all swap volume on markets they host.

---

## Zero-Friction Verification & Local Setup

```bash
cd callout
pnpm install
cp .env.example .env.local   # Add PYTH_API_KEY and COINGECKO_API_KEY
pnpm verify:live && pnpm dev
```

### Turnkey Verification Scripts & Saved Evidence
- `pnpm verify:live` → [evidence/verify-live.log](evidence/verify-live.log) (Solana Devnet `pm-AMM` + Pyth/CoinGecko live feed check)
- `pnpm e2e:devnet` → [evidence/e2e-devnet.log](evidence/e2e-devnet.log) (Full Vault → Commit YES/NO → Launch → Swap E2E proof)
- `pnpm check` → [evidence/build-check.log](evidence/build-check.log) (`tsc --noEmit` + `next build` with 0 errors)
