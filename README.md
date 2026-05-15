# MUSD Streams

Programmable recurring-payments protocol on [Mezo](https://mezo.org) — subscriptions, payroll, creator monetization, and DAO contributor pay, all denominated in **MUSD** (Bitcoin-backed stablecoin), with idle balances **auto-earning yield** in the MUSD Savings Vault.

Built for the **Mezo 2026 Hackathon** — MUSD Track (SUPERNORMAL Dapps, Track 1).

---

## How it works

```
Sender creates stream
  └─► MUSD deposited → VaultAdapter → sMUSD vault (earning yield)

Each period (weekly / monthly / quarterly):
  └─► Keeper or recipient calls pull(streamId)
        └─► VaultAdapter redeems sMUSD → MUSD
              └─► 0.10% protocol fee deducted (0.05% for veMEZO holders)
                    └─► net MUSD transferred to recipient
```

The key mechanic: **funds earn yield between payments**. A 12-month stream with 1,000 MUSD/month deposits 12,000 MUSD into the sMUSD vault on day 1. The vault continuously compounds; recipients receive the full nominal amount, and any excess yield accrues as protocol revenue.

---

## Contracts (Mezo Testnet — Chain ID 31611)

| Contract | Address | Explorer |
|---|---|---|
| StreamRouter | `0x5b9aDbEF4DCe2b7301A0798De94eE81313e8195e` | [↗](https://explorer.test.mezo.org/address/0x5b9aDbEF4DCe2b7301A0798De94eE81313e8195e) |
| VaultAdapter | `0xf4BDA97eFb94238Ee0C024e3fc54E21EE34f5937` | [↗](https://explorer.test.mezo.org/address/0xf4BDA97eFb94238Ee0C024e3fc54E21EE34f5937) |
| BatchPayroll | `0x970eAD4eFbfa365C715723b8f227467205fbD7eB` | [↗](https://explorer.test.mezo.org/address/0x970eAD4eFbfa365C715723b8f227467205fbD7eB) |
| MEZOTier | `0x44CB128a5636b1B107da3D07f7aDc6d4683Dc947` | [↗](https://explorer.test.mezo.org/address/0x44CB128a5636b1B107da3D07f7aDc6d4683Dc947) |
| MockERC4626Vault | `0xCB3f1f064AEA0520c6b70cCDD9E4621573C154B4` | [↗](https://explorer.test.mezo.org/address/0xCB3f1f064AEA0520c6b70cCDD9E4621573C154B4) |
| MUSD | `0x118917a40FAF1CD7a13dB0Ef56C86De7973Ac503` | [↗](https://explorer.test.mezo.org/address/0x118917a40FAF1CD7a13dB0Ef56C86De7973Ac503) |

> The vault is currently `MockERC4626Vault` (1:1 MUSD:sMUSD). Once the real MUSD Savings Vault testnet address is confirmed from Mezo Discord `#dev-support`, redeploy VaultAdapter + StreamRouter pointing to it.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend (React)                      │
│   Mezo Passport  ·  wagmi v2  ·  viem v2  ·  RainbowKit    │
│   Bitcoin wallet (Xverse / Unisat / OKX) → EVM smart acct  │
└────────────────┬───────────────────────────────────────────┘
                 │  write
                 ▼
┌────────────────────────────┐   ┌─────────────────────────────┐
│      StreamRouter.sol      │◄──│      BatchPayroll.sol        │
│  createStream / pull /     │   │  disburseBatch              │
│  cancelStream / pause /    │   │  createStreamBatch          │
│  resumeStream / collectFees│   └─────────────────────────────┘
└──────┬─────────────────────┘
       │ deposit / redeem
       ▼
┌──────────────────────────┐   ┌──────────────────────────────┐
│    VaultAdapter.sol      │──►│   MUSD Savings Vault (ERC-4626)│
│  deposit → sMUSD shares  │   │   Idle MUSD earns yield       │
│  redeem ← MUSD on pull   │   └──────────────────────────────┘
└──────────────────────────┘
       │ fee discount check
       ▼
┌──────────────────────────┐
│      MEZOTier.sol        │
│  veMEZO ≥ 1000 → 50% off│
└──────────────────────────┘

Indexing:  Goldsky subgraph  (StreamCreated / PullExecuted / StreamCancelled events)
Keepers:   Tenderly Web3 Actions  (hourly cron → pull() on all due streams)
```

---

## Stack

| Layer | Tech |
|---|---|
| Contracts | Solidity ^0.8.28, Hardhat, OpenZeppelin v5, London EVM |
| Frontend | React, Vite, wagmi v2, viem v2, RainbowKit |
| Auth | `@mezo-org/passport` — Bitcoin wallets masquerade as EVM smart accounts |
| Indexing | Goldsky subgraph (AssemblyScript / WASM) |
| Keepers | Tenderly Web3 Actions (hourly cron) |
| Testing | Hardhat unit tests + E2E fork test against live testnet |

---

## Quick start

```bash
# 1. Install root dependencies (contracts + tooling)
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env: add PRIVATE_KEY, confirm addresses

# 3. Compile contracts
npx hardhat compile

# 4. Run unit tests (46 passing)
npx hardhat test

# 5. Run E2E fork test (forks Mezo testnet, impersonates MUSD whale)
npx hardhat test test/e2e.fork.test.ts --network hardhat

# 6. Run frontend
cd frontend
npm install
npm run dev
```

---

## Deploy contracts

```bash
# Deploy all 4 contracts to Mezo testnet in order
npx hardhat run scripts/deploy.ts --network mezotestnet

# Verify on Mezo testnet explorer (Blockscout)
# Add DEPLOYER_ADDRESS to .env first
npx hardhat run scripts/verify.ts --network mezotestnet
```

---

## Goldsky subgraph

```bash
cd subgraph
npm install

# Generate AssemblyScript types from schema
npx graph codegen

# Build to WASM
npx graph build

# Deploy (requires GOLDSKY_API_KEY in .env)
npm run deploy:goldsky
```

Sign up for a Goldsky API key at [app.goldsky.com](https://app.goldsky.com).

---

## Tenderly keeper

The keeper auto-calls `pull(streamId)` every hour for all due streams.

1. Install [Tenderly CLI](https://github.com/Tenderly/tenderly-cli/releases)
2. Fill in `tenderly.yaml`: replace `account_id`, `project_slug`, and the `"ACCOUNT_ID/PROJECT_SLUG"` key with your Tenderly account values
3. In Tenderly dashboard → Secrets: add `KEEPER_PRIVATE_KEY` (a funded Mezo testnet wallet)
4. Deploy the action:
   ```bash
   tenderly login
   npm run keeper:deploy    # runs `tenderly actions deploy`
   ```

---

## Project structure

```
/contracts
  StreamRouter.sol        main entry: create / pull / cancel / pause / resume
  VaultAdapter.sol        MUSD ↔ sMUSD wrapper (ERC-4626)
  BatchPayroll.sol        one-tx multi-recipient disburse or N recurring streams
  MEZOTier.sol            veMEZO balance → 50% protocol fee discount
  mocks/
    MockERC4626Vault.sol  testnet stand-in for real sMUSD vault
/frontend
  src/
    components/           ConnectButton, CreateStreamForm, StreamCard
    hooks/                useStreams, useCreateStream, usePull, useBatchPayroll, useMusdBalance
    pages/                sender, receiver, batch
    abis/                 StreamRouter, BatchPayroll, MUSD
  passport.config.ts      Mezo Passport + wagmi setup
/subgraph
  schema.graphql          Stream / PullEvent / CancelEvent entities
  subgraph.yaml           manifest: StreamRouter event sources
  src/mappings.ts         AssemblyScript handlers
/scripts
  deploy.ts               deploy all 4 contracts in order
  verify.ts               verify all contracts on Mezo explorer
/tenderly
  keeper.js               Tenderly Web3 Action: hourly pull() keeper
/test
  StreamRouter.test.ts
  VaultAdapter.test.ts
  BatchPayroll.test.ts
  MEZOTier.test.ts
  e2e.fork.test.ts        full lifecycle against live testnet (fork)
tenderly.yaml             Tenderly Web3 Actions config
```

---

## Business logic summary

| Rule | Detail |
|---|---|
| Yield | Idle MUSD always in sMUSD vault — never uninvested |
| Fee | 10 bps (0.10%) per pull; 5 bps (0.05%) for veMEZO holders ≥ 1,000 veMEZO |
| Grace period | Default 7 days. If no pull for `period + grace`, stream auto-cancels, MUSD returns to sender |
| Pause | Sender can pause; grace clock still runs while paused |
| Pull | Permissionless — anyone can call `pull(streamId)` (keeper, recipient, or any address) |
| Batch | `disburseBatch` skips failed transfers (emits `PaymentFailed`) rather than reverting entire batch |

---

## Security

- `ReentrancyGuard` on `createStream`, `pull`, `cancelStream`
- `SafeERC20.safeTransfer` / `safeTransferFrom` everywhere
- `recipient != address(0)` and `amountPerPeriod > 0` validated on creation
- `periodSeconds >= 60` (no sub-minute streams)
- Per-stream `smusdShares` accounting — no global shared pool
- Fee arithmetic in integer basis points — no floating point

---

## Pending (awaiting Mezo Discord confirmation)

| Item | Status |
|---|---|
| Real sMUSD vault testnet address | TBD — ask in `#dev-support` |
| veMEZO contract address | TBD — MEZOTier currently has `address(0)`, discounts inactive |
| Goldsky API key | Sign up at app.goldsky.com |
| Tenderly account | Set up at dashboard.tenderly.co |
