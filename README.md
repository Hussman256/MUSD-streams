# MUSD Streams

Programmable recurring-payments protocol on [Mezo](https://mezo.org) — subscriptions, payroll, creator monetization, and DAO contributor pay, all denominated in MUSD (Bitcoin-backed stablecoin).

Built for the **Mezo 2026 Hackathon** — MUSD Track (SUPERNORMAL Dapps).

## What it does

- **StreamRouter** — create, pause, cancel, and pull recurring MUSD payment streams
- **VaultAdapter** — idle MUSD auto-earns yield in the MUSD Savings Vault (sMUSD) between pulls
- **BatchPayroll** — one transaction to create N streams or disburse N one-shot payments
- **MEZOTier** — veMEZO holders get a 50% fee discount on every pull
- **Frontend** — React + wagmi + Mezo Passport (Bitcoin wallet sign-in via Xverse, Unisat, OKX)

## Deployed (Mezo Testnet — Chain ID 31611)

| Contract | Address |
|---|---|
| StreamRouter | `0x5b9aDbEF4DCe2b7301A0798De94eE81313e8195e` |
| Vault (mock) | `0xCB3f1f064AEA0520c6b70cCDD9E4621573C154B4` |
| MUSD | `0x118917a40FAF1CD7a13dB0Ef56C86De7973Ac503` |

## Stack

- **Contracts** — Solidity ^0.8.28, Hardhat, OpenZeppelin v5, London EVM
- **Frontend** — React, Vite, wagmi v2, viem v2, RainbowKit, `@mezo-org/passport`
- **Indexing** — Goldsky subgraph
- **Keepers** — Tenderly Web3 Actions

## Quick start

```bash
# Install root dependencies (contracts)
npm install

# Compile contracts
npx hardhat compile

# Run tests
npx hardhat test

# Deploy to Mezo testnet (fill .env first)
cp .env.example .env
npx hardhat run scripts/deploy.ts --network mezotestnet

# Run frontend
cd frontend
npm install
npm run dev
```

## Project structure

```
/contracts          Solidity contracts + mocks
/frontend           React frontend (Vite + wagmi)
/subgraph           Goldsky subgraph (schema + mappings)
/scripts            Hardhat deploy script
/tenderly           Keeper Web3 Action
/test               Hardhat tests (24 passing)
```
