# CallOut — Put Your Money Where Your Mouth Is

> **CallOut** turns group-chat predictions into live, self-bootstrapping Solana micro-markets ($50–$5,000 depth) in 10 seconds using PREDICT `pm-AMM` Commitment Vaults and live Pyth/CoinGecko price feeds.
> Designed for 10–200 person Telegram and X communities where traditional order books cannot sustain liquidity, CallOut lets any caller launch a vault, crowd-set opening odds, trade atomically, and share verifiable on-chain Receipt Cards.

---

## 1. Quick-Access Proof Bar

| Resource | Live Link / Identifier |
| :--- | :--- |
| **Overview (`/`)** | [https://callout-tau.vercel.app/](https://callout-tau.vercel.app/) |
| **Live App (`/app`)** | [https://callout-tau.vercel.app/app](https://callout-tau.vercel.app/app) |
| **On-Chain Proof Verifier (`/proof`)** | [https://callout-tau.vercel.app/proof](https://callout-tau.vercel.app/proof) |
| **Verified Market (`/market/[address]`)** | [https://callout-tau.vercel.app/market/25fvCEUE9xpHFjLwS4VPNTiRuAfTMULPgRG4CRAh9SWq](https://callout-tau.vercel.app/market/25fvCEUE9xpHFjLwS4VPNTiRuAfTMULPgRG4CRAh9SWq) |
| **Telegram Mini App** | [https://t.me/CallOutMarketsBot/app](https://t.me/CallOutMarketsBot/app) *(auto-routes directly into `/app`)* |
| **Demo Video** | [https://youtu.be/h2xtDAW1hHo?si=36idWwD4bLivbHYR](https://youtu.be/h2xtDAW1hHo?si=36idWwD4bLivbHYR) |
| **Solana Devnet Program ID** | `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` ([Solana Explorer](https://explorer.solana.com/address/GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y?cluster=devnet)) |
| **Collateral Mint (Devnet mUSDC)** | `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ` ([Solana Explorer](https://explorer.solana.com/address/3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ?cluster=devnet)) |

---

## How to Navigate CallOut

| Route | What You'll Find | Wallet Needed? |
|---|---|---|
| **`/` (Overview)** | Product walkthrough (`01 → 04`), live Devnet chain-state readout, and live `/api/price` ticker. | No |
| **`/app` (Live Workspace)** | Active Commitment Vaults, live `pm-AMM` markets, `+1k mUSDC` Devnet faucet, and `+ New CallOut` launcher with 3 one-click presets and a validation guard test. | Browse: No · Trade/Launch: Yes |
| **`/proof` (On-Chain Verifier)** | Read-only Devnet verification of the `pm-AMM` program, `mUSDC` mint, Vault PDA, Market PDA, verified swap tx, and `/api/price` oracle health. | No |
| **`/market/[address]`** | Direct market view with live spot-vs-strike tracker, swap quote/execution, resolution state, and shareable Receipt Card PNG. | Browse: No · Swap/Claim: Yes |
| **Telegram (`@CallOutMarketsBot/app`)** | Detects Telegram WebApp context and opens `/app` directly for mobile trading. | Browse: No · Trade: Yes |

---

## Visual Walkthrough (Live Production Captures)

| Live Feed & Global `pm-AMM` TractionBar | 2-Lane Commitment Vault Launcher |
| :---: | :---: |
| ![CallOut Live Feed and TractionBar](docs/screenshots/01-live-feed.png) | ![CallOut 2-Lane Vault Launcher](docs/screenshots/02-vault-launcher.png) |
| **Verified Market & Pyth Spot Tracker** | **Mobile / Telegram Mini App View** |
| ![Verified Market and Receipt Card](docs/screenshots/03-verified-market.png) | ![Mobile and Telegram Mini App View](docs/screenshots/04-mobile-view.png) |

---

## How to Test (60-Second Judge Guide)

### Path 1: Zero-Wallet Inspection (30 Seconds)
1. Open **`https://callout-tau.vercel.app/`** for the `01 → 04` mechanism walkthrough and live Devnet chain-state widget, or jump straight to **`https://callout-tau.vercel.app/proof`** to verify the `pm-AMM` program, `mUSDC` mint, Vault/Market PDAs, swap tx, and `/api/price` oracle health with no wallet required.
2. Open **`https://callout-tau.vercel.app/app`** — no wallet required to browse live Devnet `pm-AMM` vaults, active pools, and real-time countdowns. `/app` runs visibility-aware background polling (live prices every 60s, on-chain Devnet state every 120s) and automatically removes expired events from the active feed every 15s (moving them to the **Expired / Settled** tab while keeping direct `/market/[address]` links accessible).
3. Open our verified E2E market directly: **`https://callout-tau.vercel.app/market/25fvCEUE9xpHFjLwS4VPNTiRuAfTMULPgRG4CRAh9SWq`** to inspect live YES/NO odds, spot-vs-strike tracking, and the shareable **Receipt Card**.
4. Open **`https://t.me/CallOutMarketsBot/app`** in Telegram to test the native Mini App view (auto-routes directly into `/app` and includes an automatic *"Open in Browser to Sign"* fallback when no injected wallet is present).

### Path 2: Full Interactive Devnet Test (2 Minutes — Built-In Faucet)
- **Step 1 — Switch Wallet to Solana Devnet:** Open Phantom, Solflare, or Backpack and switch the network to **Solana Devnet**, then connect on **`https://callout-tau.vercel.app/app`**.
- **Step 2 — Claim Devnet SOL for Gas:** Go to **`https://faucet.solana.com/`** (signing in with GitHub unlocks higher Devnet limits, since public RPC CLI airdrops are often rate-limited) and request Devnet SOL for your wallet. If your connected balance is `< 0.01 SOL`, CallOut's header also surfaces a direct gas-faucet banner automatically.
- **Step 3 — Claim 1,000 Devnet mUSDC (1 Click):** Click **`+1k mUSDC Faucet`** in the CallOut top header. `/api/faucet` automatically creates your Associated Token Account (if needed) and mints **1,000 Devnet mUSDC** (`3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ`) directly to your wallet so you can immediately swap or fund a Commitment Vault.
- **Step 4 — Execute a Live Action:**
  - **Trade:** Open any active market in `/app`, swap `mUSDC → YES/NO`, watch probabilities update on-chain, and download a **Receipt Card PNG**.
  - **Create (or Test Presets & Validation Guard):** Click **`+ New CallOut`** inside `/app` to use any of the 3 one-click sample presets (*SOL +5% in 1h (Pyth)*, *BTC Breakout Tonight (Pyth)*, *Group Call: Demo Bet*) or click **`Simulate Invalid Strike / Dust Vault`** to test form validation without submitting a transaction.

### Path 3: Inspect Verified On-Chain E2E Proof & Run Locally
- **Verified E2E Test Wallet (Public Devnet Address):** `5PLjh9x2QALSxeAgWX6YHiUV7Fuw3JA4EQUbkHYvvQkb` (inspect all Vault → Commit → Launch → Swap transactions directly on Solana Explorer Devnet or in [`evidence/e2e-devnet.log`](evidence/e2e-devnet.log)).
- **Local Verification:** Copy `callout/.env.example` → `callout/.env.local`, run `pnpm install`, then run `pnpm verify:live` and `pnpm check`.

---

## 2. The Real-World Gap & CallOut's Solution

### Why Order Books Fail Group Chats
Central Limit Order Books (CLOBs) like Polymarket or Kalshi require active market makers to quote tight two-sided spreads. A $100–$2,000 market for a 50-person Telegram group or friend circle never attracts professional market makers—resulting in wide spreads, empty books, and zero fills.

### CallOut's 2-Lane Vault Launcher
Any user can launch a `pm-AMM` Commitment Vault in 10 seconds ([`CreateCallOutModal.tsx`](callout/components/CreateCallOutModal.tsx)):
1. **Pyth Price Call (Trustless / Auto-Verifiable):**
   - Pick `SOL/USD`, `BTC/USD`, `ETH/USD`, `JUP/USD`, or `BONK/USD`, target strike price (pre-filled from live `/api/price`), condition (`>` or `<`), and expiry (`1h`, `4h`, `24h`).
   - Encodes a deterministic on-chain title (`ASSET>$STRIKE @EXPIRY_TS`, `<= 64` bytes) and displays the exact Pyth Feed ID (`0x...`) so settlement is 100% verifiable.
2. **Group / Friend Call (Transparent Authority):**
   - Custom binary YES/NO question, resolution source URL, and deadline.
   - Explicitly displays the `resolution_authority` wallet address on the vault and market cards before anyone commits USDC.

### Viral Distribution Loop
- **15-Second Onboarding:** Built-in `+1k mUSDC` Devnet faucet ([`/api/faucet`](callout/app/api/faucet/route.ts)) in the header, plus an automatic `"Need Devnet SOL for gas?"` banner when connected wallets hold `< 0.01 SOL` ([`Header.tsx`](callout/components/Header.tsx)).
- **Telegram Mini App Ready:** Initializes `@twa-dev/sdk` safely on the client ([`Providers.tsx`](callout/components/Providers.tsx)) with an automatic `"Open in Browser to Sign →"` fallback banner inside Telegram WebView if no injected Solana wallet is detected.
- **Shareable Receipt Cards:** Every vault, live market, and resolved position includes a downloadable PNG Receipt Card (HTML5 Canvas) plus 1-click Telegram, X, and URL sharing with Solana Explorer Devnet tx links ([`ReceiptCard.tsx`](callout/components/ReceiptCard.tsx)).

---

## 3. Why Solana & Why PREDICT `pm-AMM`

### Why Solana
- **Micro-Bet Economics:** On high-gas chains, a $5–$10 friend-group bet is eaten by transaction fees. Solana's sub-second finality and fraction-of-a-cent fees make short-expiry micro-markets viable.
- **Mobile + Chat Native:** Fast confirmation and Wallet Adapter support (Phantom, Solflare) let users move from a Telegram chat link to an on-chain swap in seconds.

### Why PREDICT `pm-AMM` over Order Books / LMSR / Parimutuel
- **Commitment Vaults:** Solve cold-start liquidity without market makers—the group itself commits YES/NO during the commit window to crowd-set opening odds. If the minimum USDC threshold is not met, committers claim a 1:1 refund (`refundCommit`).
- **Dynamic Liquidity Decay ($L_t = L_0\sqrt{T-t}$):** Unlike static constant-product AMMs or LMSR, `pm-AMM` decays effective liquidity toward expiry, bounding Loss-Versus-Rebalancing (LVR) on short 1h–24h markets.
- **Creator Fee Split (2% USDC-leg, 50/50):** Every USDC-leg swap pays a 2% fee split 50% to the protocol DAO and 50% to the market creator (`market.authority`)—turning group admins and callers into paid market hosts.

---

## 4. Full On-Chain Instruction & Feature Map

| Layer | Wired Capabilities / Instructions | Implementation File |
| :--- | :--- | :--- |
| **Vault Lifecycle** | `createVault`, `vaultCommit`, `launchVaultMarket`, `claimCommitter`, `refundCommit` | [`callout/components/CreateCallOutModal.tsx`](callout/components/CreateCallOutModal.tsx), [`callout/app/market/[address]/page.tsx`](callout/app/market/%5Baddress%5D/page.tsx) |
| **Market Trading & LP** | `swap` (`usdcToYes`, `usdcToNo`, `yesToUsdc`, `noToUsdc`), `redeemPair`, `depositLiquidity`, `withdrawLiquidity`, `claimLpResiduals`, `resolveMarket`, `claimWinnings` | [`callout/app/market/[address]/page.tsx`](callout/app/market/%5Baddress%5D/page.tsx), [`callout/lib/pm-amm.ts`](callout/lib/pm-amm.ts), [`callout/lib/pm-amm-helpers.ts`](callout/lib/pm-amm-helpers.ts) |
| **Server-Side Price API** | `GET /api/price` — Pyth Hermes primary (`/v2/updates/price/latest` with `PYTH_API_KEY`) → CoinGecko Pro automatic fallback (`SOL`, `BTC`, `ETH`, `JUP`, `BONK`) | [`callout/app/api/price/route.ts`](callout/app/api/price/route.ts) |
| **Server-Side Faucet Proxy** | `POST /api/faucet` — proxies `https://pm-amm-devnet.vercel.app/api/faucet` for 1-click 1,000 mUSDC + SOL drips; paired with `< 0.01 SOL` gas-faucet banner | [`callout/app/api/faucet/route.ts`](callout/app/api/faucet/route.ts), [`callout/components/Header.tsx`](callout/components/Header.tsx) |
| **Feed & Expiry Filtering** | Unified `isMarketExpired`, `isVaultExpired`, and `formatCountdown` helpers; filters `$0.0` TVL dust and expired cards from the default Live feed while pinning CallOut-created markets first | [`callout/lib/pm-amm.ts`](callout/lib/pm-amm.ts), [`callout/components/FeedView.tsx`](callout/components/FeedView.tsx) |
| **Traction & Profiles** | `TractionBar.tsx` explicitly labeled as global Devnet `pm-AMM` metrics (`pm-AMM Active Vaults`, `pm-AMM Live Pools`, `Devnet Pools & Commits`, `Devnet Active TVL`, `Devnet Unique Wallets`); `/profile/[wallet]` shows live creator pools, vaults, and Devnet txs | [`callout/components/TractionBar.tsx`](callout/components/TractionBar.tsx), [`callout/app/profile/[wallet]/page.tsx`](callout/app/profile/%5Bwallet%5D/page.tsx) |

---

## 5. Architectural Decoupling

```mermaid
flowchart LR
  subgraph Presentation["Presentation Layer (Browser / Telegram Mini App)"]
    UI["Next.js App Router\n(/, /app, /proof, /market/[address], /profile/[wallet])"]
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

- **Zero Client Secret Exposure:** `PYTH_API_KEY`, `COINGECKO_API_KEY`, and any test `PRIVATE_KEY` never enter `NEXT_PUBLIC_*` or client bundles.
- **Oracle Resilience:** `/api/price` falls back automatically from Pyth Hermes to CoinGecko Pro on `401`/`403`/`429` or network errors, returning `{ symbol, price, publishTime, source: "pyth" | "coingecko", feedId }`.
- **Wallet-Free Proof Mode:** Judges can open `/` and `/market/[address]` without connecting a wallet to inspect live Devnet state, probabilities, spot vs. strike prices, and Explorer links.

---

## Funds Escrow, Custody & Settlement Mechanics

### Non-Custodial Program Escrow
CallOut is **100% non-custodial on the app layer**—no backend server, API route, or operator wallet ever holds user funds. All collateral (`mUSDC`: [`3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ`](https://explorer.solana.com/address/3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ?cluster=devnet)) is escrowed and settled exclusively by the on-chain **PREDICT `pm-AMM` program** ([`GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`](https://explorer.solana.com/address/GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y?cluster=devnet)) on Solana Devnet via [`callout/lib/pm-amm.ts`](callout/lib/pm-amm.ts) and [`callout/app/market/[address]/page.tsx`](callout/app/market/%5Baddress%5D/page.tsx).

### 3-Stage Lifecycle of Escrowed Funds

| Stage | Instructions & PDA Custody | How Funds Move & Exit |
| :--- | :--- | :--- |
| **1. Commitment Stage** | `createVault`, `vaultCommit` → **Vault PDA** (`CommitmentVaultAccount`) + per-user `CommitPositionAccount` | `mUSDC` is locked in the program-owned Vault PDA. If `minTotalUsdc` is not met by `commitEndTs` (or `marketEndTs` expires unlaunched), committers reclaim **100% of their `mUSDC`** via `refundCommit`. |
| **2. Active Market Stage** | `launchVaultMarket`, `swap`, `depositLiquidity`, `withdrawLiquidity`, `redeemPair` → **Market Pool PDA** (`MarketAccount`) | When `minTotalUsdc` is met, `launchVaultMarket` atomically migrates escrowed collateral from the Vault PDA into the program-owned Market Pool PDA and mints `yesMint` / `noMint` SPL tokens. All `swap` and `depositLiquidity` collateral is held in the same on-chain pool PDA (LP shares tracked in `LpPositionAccount`). |
| **3. Settlement & Redemption** | `resolveMarket` → `claimWinnings`, `claimCommitter`, `claimLpResiduals` | After `endTs`, `resolveMarket` sets the winning side (`yes` or `no`). Winners redeem **1 winning token = 1 `mUSDC` (0% fee)** via `claimWinnings`, vault committers claim their allocation via `claimCommitter`, and LPs withdraw remaining pool collateral via `claimLpResiduals` directly from the Market Pool PDA. |

### How Real-World Data & Win/Loss Confirmation Work

1. **Live Real-World Data (Pre-Expiry Tracking):**
   - CallOut's [`/api/price`](callout/app/api/price/route.ts) server route pulls live spot prices from **Pyth Hermes** (`HermesClient`) with an automatic **CoinGecko Pro** fallback (`pro-api.coingecko.com` → `api.coingecko.com`) for **SOL**, **BTC**, **ETH**, **JUP**, and **BONK** (5s server cache).
   - This powers the live **spot-vs-strike tracker** on [`/market/[address]`](callout/app/market/%5Baddress%5D/page.tsx) so traders can see in real time whether a call is currently ahead or behind.

2. **On-Chain Win/Loss Confirmation (`resolveMarket`):**
   - Because a Solana program cannot fetch off-chain HTTP APIs directly, the PREDICT `pm-AMM` program (`GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`) waits for the market's expiry timestamp (`endTs`) to pass and settles via **`resolveMarket`** called by the market's **`resolution_authority`** (`market.authority`):
     - **Pyth Price Calls (`ASSET>$STRIKE @EXPIRY_TS`):** At expiry, the UI compares the live Pyth/CoinGecko spot price against the encoded strike (`pythSuggestedWinner`), and `market.authority` commits YES or NO on-chain via `resolveMarket`.
     - **Group / Friend Calls:** Post-expiry, the designated `resolution_authority` (displayed transparently on every vault and market card before anyone commits `mUSDC`) verifies the linked resolution source URL and calls `resolveMarket` on-chain to lock in the winning outcome.

3. **On-Chain Payouts Post-Resolution:**
   - Once `resolveMarket` confirms the winning side on-chain, the `pm-AMM` program unlocks the escrowed `mUSDC` in the Market Pool PDA:
     - Winners redeem **1 winning token = 1 `mUSDC` (0% fee)** via **`claimWinnings`**
     - Early Commitment Vault backers claim their allocation via **`claimCommitter`**
     - Liquidity providers claim remaining pool reserves via **`claimLpResiduals`**

### Trust & Security Model
- **Trustless (Enforced On-Chain by `pm-AMM`):** SPL `mUSDC` custody inside program-owned PDAs, `pm-AMM` $L_t = L_0\sqrt{T-t}$ pricing and 2% USDC-leg fee split (50% DAO / 50% `market.authority`), automatic 1:1 `refundCommit` if a vault misses its threshold, and deterministic post-resolution `claimWinnings` / `claimCommitter` / `claimLpResiduals` payout math.
- **Authority-Gated (`market.authority`):** Calling `resolveMarket(marketPda, side)` after `endTs` is gated on-chain to the creator wallet (`market.authority`), which is surfaced upfront on every vault and market card before users commit funds.

---

## 6. Verified Live Devnet E2E Proof & `/evidence` Artifacts

Executed live on Solana Devnet with wallet `5PLjh9x2QALSxeAgWX6YHiUV7Fuw3JA4EQUbkHYvvQkb` (`callout/scripts/e2e-devnet.ts`):

| Step | Action / Account | Verified Result | Solana Explorer (Devnet) |
| :--- | :--- | :--- | :--- |
| **Faucet** | `POST /api/faucet` | `+1,000.00 mUSDC` funded | [Tx `5VfKqA...4bLa6`](https://explorer.solana.com/tx/5VfKqAUphypSEZDGSq85tGxZdMRLpXyGTYn2Bg3P4cDQNS7iNrAPbEyD33dQqRSmfFxxieo9WurEYJW5yj44bLa6?cluster=devnet) |
| **Create Vault** | `createVault` (`SOL>$68.36 @1796360018`, min `20 mUSDC`) | Vault PDA: `HngYjL1ZeATHpjPTEfSgCXtsK5pb2awSdMdCZDzzMTeq` | [Tx `2vDFD3...mNLpH`](https://explorer.solana.com/tx/2vDFD35qezxLf1BdjHx4Z4Y17cB7czQiuSrXiwBUKfj6KPS1aWY186HtEFRo4rKcpRtFX8fviMy7pCT1cDemNLpH?cluster=devnet) |
| **Commit YES** | `vaultCommit` (`12 mUSDC` YES) | Total committed: `12 mUSDC` | [Tx `4Zmpmz...SYccjE`](https://explorer.solana.com/tx/4ZmpmzxaJCFehpstsSnuMGdkNhW9aXizjiXzXJs7kQafbShGANHBdezNJafjiGRFMoFKD4edkdsRVjxLiMSYccjE?cluster=devnet) |
| **Commit NO** | `vaultCommit` (`10 mUSDC` NO) | Total committed: `22 mUSDC` (threshold met) | [Tx `3NHAph...xsMAH`](https://explorer.solana.com/tx/3NHAphGFe2BvNF1Cq4BwudNNEjekc5ayAVSUBoexDcpqoZxErUNrVYHVA1CPpxhFTignxhK6XxfZoCEYU9pxsMAH?cluster=devnet) |
| **Launch Pool** | `launchVaultMarket` | Market PDA: `25fvCEUE9xpHFjLwS4VPNTiRuAfTMULPgRG4CRAh9SWq` · Opening: **54.54% YES / 45.46% NO** | [Tx `5c8nDL...tXbyH`](https://explorer.solana.com/tx/5c8nDLEayRJqpB6eLu8YBkodN6ZMnunLYxfEfmCDmExTqBPWPxkLn1jYLKuyDrYseLyH7mm9tmkB7C8TK8UtXbyH?cluster=devnet) |
| **Buy YES Swap** | `swap` (`usdcToYes`, `5 mUSDC`) | Post-swap: **61.42% YES / 38.58% NO** (assertion passed) | [Tx `5ZrtRC...1zqj3`](https://explorer.solana.com/tx/5ZrtRCJdLdcJ6FrP1RamYfr1sNMLk86jkne8cpLRp57WVkbjxohcUkvmWqZvLuJpiSbgjAeH1UE8YyoQFVk1zqj3?cluster=devnet) |

### Saved Verification Logs
- [`evidence/verify-live.log`](evidence/verify-live.log) — Live Devnet `pm-AMM` read (`5,679` markets, `29` vaults) + CoinGecko Pro fallback price check
- [`evidence/e2e-devnet.log`](evidence/e2e-devnet.log) — Full Vault → Commit YES/NO → Launch → Swap E2E run log
- [`evidence/build-check.log`](evidence/build-check.log) — `tsc --noEmit` + `next build` (0 errors)

---

## 7. Rubric Alignment Matrix

### Solana Foundation Main Track
| Criterion | How CallOut Delivers | Proof |
| :--- | :--- | :--- |
| **Real User Need** | Solves cold-start liquidity for $50–$5,000 Telegram/X micro-markets that CLOBs cannot list. | [`CreateCallOutModal.tsx`](callout/components/CreateCallOutModal.tsx) |
| **Working End-to-End Demo** | Real Devnet transactions from faucet to vault launch to atomic swap, plus live Vercel + Telegram Mini App URLs. | [`evidence/e2e-devnet.log`](evidence/e2e-devnet.log) |
| **Why Solana** | Sub-second finality and ~$0.00025 fees make $1–$20 short-expiry social bets viable. | [`Providers.tsx`](callout/components/Providers.tsx) |
| **Execution Quality** | Zero mock data, wallet-free proof mode, accrual-aware quoting (`pm-amm-helpers.ts`), and 0-error `pnpm check`. | [`evidence/build-check.log`](evidence/build-check.log) |

### PREDICT Spark Bounty
| Criterion | How CallOut Delivers | Proof |
| :--- | :--- | :--- |
| **On-Chain Traction Mechanics** | Live Devnet `pm-AMM` metrics bar + caller profiles (`/profile/[wallet]`) reading directly from chain. | [`TractionBar.tsx`](callout/components/TractionBar.tsx) |
| **Why `pm-AMM` over Order Books / LMSR** | Commitment Vaults crowd-set opening odds with zero MMs; $L_t = L_0\sqrt{T-t}$ bounds LVR on 1h–24h expiries. | [`pm-amm.ts`](callout/lib/pm-amm.ts) |
| **Narrative & Creator Economy** | 2% USDC-leg swap fee split 50/50 turns group hosts into paid market creators. | [`app/profile/[wallet]/page.tsx`](callout/app/profile/%5Bwallet%5D/page.tsx) |
| **Depth of Integration** | Wires all core Vault + Market + LP + Resolution instructions from `@pm-amm/sdk`. | [`app/market/[address]/page.tsx`](callout/app/market/%5Baddress%5D/page.tsx) |
| **Product Today & Standalone Potential** | Live on Web + Telegram Mini App with downloadable PNG & social Receipt Cards. | [`ReceiptCard.tsx`](callout/components/ReceiptCard.tsx) |

---

## 8. Turnkey Local Setup & Verification

```bash
cd callout
pnpm install
cp .env.example .env.local
```

Configure `callout/.env.local` (see [`callout/.env.example`](callout/.env.example)):
- `NEXT_PUBLIC_SOLANA_RPC_URL=https://api.devnet.solana.com`
- `NEXT_PUBLIC_PM_AMM_PROGRAM_ID=GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`
- `NEXT_PUBLIC_COLLATERAL_MINT=3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ`
- `NEXT_PUBLIC_PYTH_HERMES_URL=https://hermes.pyth.network`
- `PYTH_API_KEY=<your_pyth_terminal_key>` *(server-side only)*
- `COINGECKO_API_KEY=<your_coingecko_key>` *(server-side fallback)*

Run verification & dev server:
```bash
pnpm verify:live   # Verify Devnet pm-AMM + live price feed
pnpm check         # Run tsc --noEmit && next build
pnpm dev           # Start local app on http://localhost:3000
pnpm e2e:devnet    # Optional: run full Devnet E2E lifecycle (requires PRIVATE_KEY in .env)
```
