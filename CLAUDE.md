# CLAUDE.md — MUSD Streams (Mezo 2026 Hackathon)

## Project Overview

**MUSD Streams** is a programmable recurring-payments protocol on Mezo. It enables subscriptions, payroll, creator monetization, and DAO contributor pay — all denominated in MUSD (Bitcoin-backed stablecoin), with idle balances auto-earning yield in the MUSD Savings Vault, and Bitcoin-wallet sign-in via Mezo Passport.

**Track:** MUSD Track (SUPERNORMAL Dapps — Track 1)
**Prize pool:** $5,000 veMEZO first place + $5,000 veMEZO grants
**Requirement:** All projects must integrate MUSD and MEZO, deploy a functional demo on testnet, and pass KYB for prize eligibility.

---

## Mezo Chain — Network Configuration

### Testnet (build and test here)

| Setting | Value |
|---|---|
| Network name | Mezo Testnet |
| RPC (HTTPS) | `https://rpc.test.mezo.org` |
| RPC (WSS) | `wss://rpc-ws.test.mezo.org` |
| Chain ID | `31611` |
| Native currency | BTC (18 decimals) |
| Block explorer | https://explorer.test.mezo.org/ |
| Faucet | https://faucet.test.mezo.org/ |

### Mainnet (reference / final deploy)

| Setting | Value |
|---|---|
| Chain ID | `31612` |
| Block explorer | https://explorer.mezo.org/ |
| RPC (Boar) | `https://rpc-http.mezo.boar.network` |
| RPC (dRPC) | `https://mezo.drpc.org` |

### Architecture notes
- Cosmos SDK app-chain, fully EVM-compatible (Evmos fork), CometBFT consensus.
- Gas paid in BTC (not ETH). Factor this into UX copy.
- Hardhat and Foundry work as-is. Use **Solidity `^0.8.28`** with `london` EVM version (recommended by Mezo docs).

### Hardhat config snippet
```javascript
// hardhat.config.ts
networks: {
  mezotestnet: {
    url: "https://rpc.test.mezo.org",
    chainId: 31611,
    accounts: [process.env.PRIVATE_KEY!]
  }
}
```

### Foundry config snippet
```toml
# foundry.toml
[profile.default]
src = "contracts"
out = "artifacts"
libs = ["node_modules"]
evm_version = "london"

[rpc_endpoints]
mezo_testnet = "https://rpc.test.mezo.org"
```

---

## Deployed Contract Addresses

### Confirmed (from official docs)

| Contract | Network | Address |
|---|---|---|
| MUSD (ERC-20) | Mezo Testnet | `0x118917a40FAF1CD7a13dB0Ef56C86De7973Ac503` |
| MUSD (ERC-20) | Mezo Mainnet | `0xdD468A1DDc392dcdbEf6db6e34E89AA338F9F186` |
| MEZO Token | Mezo Mainnet | `0x7B7c000000000000000000000000000000000001` |
| MUSD Savings Vault | Mezo Mainnet | `0xb4D498029af77680cD1eF828b967f010d06C51CC` |
| MUSD/BTC Pool | Mezo Mainnet | `0x52e604c44417233b6CcEDDDc0d640A405Caacefb` |

### Must verify before writing VaultAdapter and MEZOTier

The following addresses are **not yet published in official docs**. Resolve from:
1. [Mezo Contracts Reference](https://mezo.org/docs/users/resources/contracts-reference/) — check for updates
2. Mezo Discord `#dev-support` channel
3. The Mezo Explorer token list: https://explorer.mezo.org/tokens
4. The `mezo-org/musd` repo's `solidity/deploy/` scripts (look for output JSON after running deploys)

| Contract | Status |
|---|---|
| sMUSD token address (testnet) | **TBD — verify from docs/Discord** |
| sMUSD token address (mainnet) | **TBD — verify from docs/Discord** |
| veMEZO contract | **TBD — verify from docs/Discord** |
| veBTC contract | **TBD — verify from docs/Discord** |
| BorrowerOperations | **TBD — check musd repo deploy output** |

---

## What to Build

### Core Contracts

| Contract | Role |
|---|---|
| `StreamRouter.sol` | Main entry point. Creates, manages, cancels, and pauses streams. Handles pull-payment logic. Collects protocol fees. |
| `VaultAdapter.sol` | Wraps MUSD Savings Vault. Deposits idle MUSD → sMUSD on stream creation; redeems sMUSD → MUSD just-in-time on each pull. |
| `BatchPayroll.sol` | One tx → create N recurring streams (payroll) or execute N one-shot MUSD transfers (disbursement). |
| `MEZOTier.sol` | Reads sender's veMEZO balance; grants 50% fee discount if balance ≥ threshold. |

> **Note on `Stream.sol`:** Do NOT deploy a separate contract per stream. Use a `mapping(uint256 => Stream)` inside `StreamRouter.sol` — the `Stream` struct below is the data type, not a standalone contract. This avoids the prohibitive gas cost of factory-deployed child contracts.

### Pull-payment logic
- Recipient (or keeper) calls `pull(streamId)` after the interval elapses.
- On `pull()`: redeem enough sMUSD → MUSD via VaultAdapter → subtract protocol fee → transfer net MUSD to recipient.
- If `pull()` is called too early, revert `TooEarly`.
- Missed pulls are tracked with a counter. When `missedPulls` exceeds the threshold implicit in `gracePeriodSeconds`, the stream auto-cancels and remaining sMUSD returns to sender.
- Off-chain keepers (Tenderly Web3 Actions or Boar Network) trigger `pull()` automatically.

### Access control rules
| Action | Permitted callers |
|---|---|
| `createStream()` | Sender only |
| `pull(streamId)` | Anyone (recipient, keeper, or any address) |
| `cancelStream(streamId)` | Sender only (or auto-triggered by grace period expiry on failed pull) |
| `pauseStream(streamId)` | Sender only |
| `resumeStream(streamId)` | Sender only |
| `collectFees()` | Contract owner only |

---

## Stream Data Model

```solidity
struct Stream {
    address sender;
    address recipient;
    uint256 amountPerPeriod;      // MUSD, 18 decimals
    uint256 periodSeconds;        // e.g. 2592000 = 30 days
    uint256 startTime;
    uint256 endTime;              // 0 = perpetual
    uint256 lastPulledAt;
    uint256 gracePeriodSeconds;   // default: 7 days (604800)
    uint256 smusdShares;          // sMUSD shares held for this stream
    uint256 missedPulls;          // incremented on failed/skipped pull
    bool    active;
    bool    paused;
}
```

**Stream ID scheme:** Auto-incrementing `uint256 nextStreamId` in `StreamRouter`. Each `createStream()` call returns and increments it. Enables O(1) lookup and deterministic subgraph indexing.

---

## Key Business Logic Rules

1. Idle MUSD **always** lives in the MUSD Savings Vault as sMUSD — never sits uninvested.
2. On `createStream()`: transfer `totalDeposit` MUSD from sender → approve VaultAdapter → deposit into vault → store returned `smusdShares` in the stream struct.
3. On `pull(streamId)`:
   - Revert `TooEarly` if `block.timestamp < lastPulledAt + periodSeconds`.
   - Compute `sharesToRedeem = vault.previewWithdraw(amountPerPeriod)` (see VaultAdapter notes).
   - Call `vault.redeem(sharesToRedeem, address(this), address(this))` → receive MUSD.
   - Compute `fee = amountPerPeriod * FEE_BPS / 10000` (apply 50% discount if sender has veMEZO ≥ tier threshold).
   - Transfer `amountPerPeriod - fee` MUSD to recipient; accumulate `fee` in contract for owner withdrawal.
   - Update `lastPulledAt = block.timestamp`, reset `missedPulls = 0`.
4. On `pull()` when stream is paused or endTime has passed: increment `missedPulls`. If `block.timestamp > lastPulledAt + gracePeriodSeconds`, auto-cancel: redeem remaining shares → return MUSD to sender → set `active = false`.
5. Protocol fee: default **10 bps** (0.10%) per pull. Fee recipient = contract owner address.
6. veMEZO discount threshold: default **1000 veMEZO** (owner-configurable). Holders get **50% off** → effective fee = 5 bps.
7. `BatchPayroll` iterates recipients array; if any single transfer fails, skip it (do not revert entire batch). Emit a `PaymentFailed(recipient, reason)` event for each skip.
8. Paused streams do not accrue missed-pull penalties; grace period clock is suspended while `paused == true`.

---

## MUSD Savings Vault — VaultAdapter Integration

### What we know
- Deposit MUSD → receive sMUSD (exchange-rate rebasing, not balance rebasing).
- Withdraw by redeeming sMUSD shares → receive more MUSD than deposited (yield).
- No lockup, no withdrawal fee.
- Vault is currently managed by August (DeFi prime brokerage); on-chain interface is the integration surface.

### Interface uncertainty — resolve before writing VaultAdapter
The vault's Solidity interface (`IMUSDSavingsRate.sol` in the musd repo) only exposes `receiveProtocolYield(uint256)` — it does **not** define deposit/redeem functions in the published interface file. This means either:
- (a) The vault implements ERC-4626 natively (most likely — standard for share-based vaults), **or**
- (b) It has custom function names.

**Action required before writing VaultAdapter:**
1. Open https://explorer.mezo.org/address/0xb4D498029af77680cD1eF828b967f010d06C51CC and check the "Read Contract" tab for function names.
2. If ERC-4626: use `IERC4626` from OpenZeppelin directly.
3. If custom: copy the function signatures from the explorer ABI.

### VaultAdapter pattern (assuming ERC-4626)
```solidity
// On createStream — deposit sender's MUSD
function deposit(uint256 musdAmount) external returns (uint256 shares) {
    IERC20(MUSD).transferFrom(msg.sender, address(this), musdAmount);
    IERC20(MUSD).approve(address(vault), musdAmount);
    shares = vault.deposit(musdAmount, address(this));
}

// On pull — redeem exactly amountPerPeriod worth of MUSD
function redeemForAmount(uint256 musdAmount) external returns (uint256 received) {
    uint256 shares = vault.previewWithdraw(musdAmount);
    received = vault.redeem(shares, msg.sender, address(this));
    // received should equal musdAmount (±1 wei rounding)
}

// On cancel — redeem all remaining shares for sender
function redeemAll(uint256 shares, address to) external returns (uint256 musdAmount) {
    musdAmount = vault.redeem(shares, to, address(this));
}
```

---

## MEZOTier — Fee Discount Integration

```solidity
// MEZOTier.sol
interface IVeMEZO {
    function balanceOf(address account) external view returns (uint256);
}

contract MEZOTier is Ownable {
    IVeMEZO public veMEZO;
    uint256 public discountThreshold = 1000e18; // 1000 veMEZO, owner-configurable

    function hasDiscount(address account) external view returns (bool) {
        return veMEZO.balanceOf(account) >= discountThreshold;
    }
}
```

**Action required:** Plug in the confirmed veMEZO contract address once retrieved from docs/Discord.

---

## Mezo Passport — Frontend Auth

**Rule:** Use `getConfig` from `@mezo-org/passport`, never RainbowKit's `createDefaultConfig`.

### Installation
```bash
npm install @mezo-org/passport @rainbow-me/rainbowkit wagmi viem@2.x @tanstack/react-query
```

### Setup (`passport.config.ts`)
```typescript
import { getConfig } from "@mezo-org/passport"
import { unisatWallet, xverseWallet, okxWallet } from "@mezo-org/passport"

const bitcoinWallets = [
  { groupName: "Bitcoin Wallets", wallets: [xverseWallet, unisatWallet, okxWallet] }
]

export const wagmiConfig = getConfig({
  appName: "MUSD Streams",
  bitcoinWallets,
})
```

### Provider setup (`main.tsx`)
```typescript
import { WagmiProvider } from "wagmi"
import { RainbowKitProvider } from "@rainbow-me/rainbowkit"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { wagmiConfig } from "./passport.config"

const queryClient = new QueryClient()

export function App() {
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider>
          {/* your app */}
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  )
}
```

The Passport library masquerades Bitcoin wallets (Xverse, Unisat, OKX) as EVM smart accounts on Mezo. Signing stays on the Bitcoin wallet; EVM operations are routed through a supporting provider transparently.

---

## MUSD Approval Pattern

Senders must approve `StreamRouter` to spend MUSD before calling `createStream()`. Recommended UX flow:

1. Frontend calls `musd.allowance(sender, streamRouterAddress)` to check existing allowance.
2. If allowance < required deposit, prompt user to sign `approve(streamRouterAddress, type(uint256).max)` once — unlimited approval to avoid repeated prompts.
3. Alternatively, use `permit()` (EIP-2612) if MUSD supports it — check the musd repo.
4. `StreamRouter.createStream()` then calls `musd.transferFrom(sender, address(this), totalDeposit)`.

---

## BatchPayroll — Two Modes

```solidity
// Mode A: One-shot disbursement (no recurring stream)
function disburseBatch(address[] calldata recipients, uint256[] calldata amounts) external;
// If any transfer fails → emit PaymentFailed(recipient, reason), continue

// Mode B: Create N recurring streams in one tx
function createStreamBatch(StreamParams[] calldata params) external;
// Each StreamParams mirrors the StreamRouter.createStream() signature
```

---

## Key Contracts to Integrate

### MUSD (Bitcoin-backed CDP stablecoin)
- Standard ERC-20 on Mezo.
- Testnet address: `0x118917a40FAF1CD7a13dB0Ef56C86De7973Ac503`
- Mainnet address: `0xdD468A1DDc392dcdbEf6db6e34E89AA338F9F186`
- Source: https://github.com/mezo-org/musd
- Docs: https://mezo.org/docs/developers/

### MUSD Savings Vault (sMUSD)
- Deposit MUSD → receive sMUSD (rebasing via exchange rate, not balance).
- Yields via protocol fee revenue + August DeFi strategies.
- Mainnet vault: `0xb4D498029af77680cD1eF828b967f010d06C51CC` (verify ABI on explorer).
- Testnet vault address: **TBD — check Discord or explorer**.
- Integrate: deposit on stream creation, redeem on each pull, redeem-all on cancel.

### Mezo Earn (veBTC / veMEZO)
- Lock MEZO → veMEZO (grants protocol fee revenue + voting power).
- Lock BTC → veBTC (earns protocol revenue, boosted by veMEZO up to 5×).
- veMEZO contract address: **TBD — verify from docs/Discord**.
- Only MEZOTier.sol needs to call `veMEZO.balanceOf()`.

### Mezo Passport (`@mezo-org/passport`)
- Built on RainbowKit + wagmi/viem.
- Masquerades Bitcoin wallets (Xverse, Unisat, OKX) as EVM smart accounts on Mezo.
- npm: https://www.npmjs.com/package/@mezo-org/passport
- GitHub: https://github.com/mezo-org/

---

## Environment Variables

Create `.env` in repo root (never commit this file):

```bash
# Network
PRIVATE_KEY=0x...                          # deployer wallet private key
MEZO_TESTNET_RPC=https://rpc.test.mezo.org

# Deployed addresses (fill in after deploy or from docs)
MUSD_ADDRESS=0x118917a40FAF1CD7a13dB0Ef56C86De7973Ac503
VAULT_ADDRESS=                             # sMUSD savings vault
VEMEZO_ADDRESS=                            # veMEZO contract
STREAM_ROUTER_ADDRESS=                     # deployed by you

# Tooling
TENDERLY_ACCESS_KEY=
TENDERLY_PROJECT_SLUG=
GOLDSKY_API_KEY=

# Frontend (prefix with VITE_ or NEXT_PUBLIC_ as appropriate)
VITE_MUSD_ADDRESS=0x118917a40FAF1CD7a13dB0Ef56C86De7973Ac503
VITE_VAULT_ADDRESS=
VITE_STREAM_ROUTER_ADDRESS=
VITE_CHAIN_ID=31611
```

---

## Tech Stack

```
Contracts:     Solidity ^0.8.28, Hardhat or Foundry
               OpenZeppelin Contracts ^5.x (ReentrancyGuard, Ownable, IERC20, IERC4626)
Frontend:      React, wagmi v2, viem v2, RainbowKit (via Mezo Passport)
Auth:          @mezo-org/passport (Bitcoin wallet → EVM smart account)
Indexing:      Goldsky subgraph (EVM pipeline)
Keepers:       Tenderly Web3 Actions or Boar Network blockchain MCP
Testing:       Hardhat tests + Tenderly fork simulations
```

### OpenZeppelin imports to use
```solidity
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/interfaces/IERC4626.sol";   // for vault (if ERC-4626)
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol"; // use safeTransfer
```

---

## Repo Structure

```
/contracts
  StreamRouter.sol        # main entry point; owns the Stream mapping
  VaultAdapter.sol        # MUSD ↔ sMUSD wrapper
  BatchPayroll.sol        # one-tx multi-recipient (disburse or create N streams)
  MEZOTier.sol            # veMEZO balance check → fee discount
  interfaces/
    IVaultAdapter.sol
    IMEZOTier.sol
/frontend
  /src
    /components
      ConnectButton.tsx   # Mezo Passport connect (uses RainbowKit ConnectButton)
      CreateStreamForm.tsx
      StreamCard.tsx
    /hooks
      useStreams.ts        # wagmi hooks: read StreamRouter
      useCreateStream.ts  # wagmi write hook: createStream
      usePull.ts          # wagmi write hook: pull
    /pages
      sender.tsx
      receiver.tsx
  passport.config.ts
/subgraph
  schema.graphql
  subgraph.yaml
  src/
    mappings.ts
/scripts
  deploy.ts               # deploy order: MEZOTier → VaultAdapter → StreamRouter → BatchPayroll
/test
  StreamRouter.test.ts
  VaultAdapter.test.ts
  BatchPayroll.test.ts
  MEZOTier.test.ts
.env                      # never commit
.env.example              # commit this
```

### Deployment order
Deploy in this order (each contract takes addresses of prior ones as constructor args):
1. `MEZOTier` (needs veMEZO address)
2. `VaultAdapter` (needs MUSD + savings vault addresses)
3. `StreamRouter` (needs MUSD + VaultAdapter + MEZOTier addresses)
4. `BatchPayroll` (needs StreamRouter address)

---

## Goldsky Subgraph — Entity Schema

```graphql
# schema.graphql
type Stream @entity {
  id: ID!                    # streamId as string
  sender: Bytes!
  recipient: Bytes!
  amountPerPeriod: BigInt!
  periodSeconds: BigInt!
  startTime: BigInt!
  endTime: BigInt!
  gracePeriodSeconds: BigInt!
  active: Boolean!
  paused: Boolean!
  createdAt: BigInt!
  lastPulledAt: BigInt!
  totalPulled: BigInt!
}

type PullEvent @entity {
  id: ID!                    # txHash-logIndex
  stream: Stream!
  amount: BigInt!            # net amount after fee
  fee: BigInt!
  timestamp: BigInt!
}

type CancelEvent @entity {
  id: ID!
  stream: Stream!
  returnedAmount: BigInt!    # MUSD returned to sender
  timestamp: BigInt!
}
```

**Events to emit from StreamRouter (index these in Goldsky):**
```solidity
event StreamCreated(uint256 indexed streamId, address indexed sender, address indexed recipient, uint256 amountPerPeriod, uint256 periodSeconds);
event PullExecuted(uint256 indexed streamId, uint256 amount, uint256 fee, uint256 timestamp);
event StreamCancelled(uint256 indexed streamId, uint256 returnedAmount);
event StreamPaused(uint256 indexed streamId);
event StreamResumed(uint256 indexed streamId);
```

---

## Infrastructure & Tooling

### Tenderly (simulation + keepers)
- Simulate `pull()` calls before mainnet using fork simulations.
- Set up Web3 Actions to call `pull(streamId)` at each stream's interval.
- Docs — Simulations: https://docs.tenderly.co/simulations
- Docs — Monitoring: https://docs.tenderly.co/monitoring
- Dashboard: https://dashboard.tenderly.co/

### Goldsky (indexing)
- Index `StreamCreated`, `PullExecuted`, `StreamCancelled` events from StreamRouter.
- Use the **EVM pipeline** (not Bitcoin pipeline — we're only on Mezo EVM).
- Docs — Subgraphs: https://docs.goldsky.com/subgraphs/introduction
- Docs — EVM pipelines: https://docs.goldsky.com/turbo-pipelines/sources/evm

### Boar Network (keeper + blockchain MCP)
- Add blockchain MCP to Claude Code for on-chain queries during development:
  ```
  claude mcp add boar-blockchain-mcp-basic --transport http --scope project https://mcp.boar.network/basic
  ```
- Supports balance lookups, tx tracing, ABI decoding across Mezo + Ethereum.
- Register for hackathon elevated limits at: https://dashboard.boar.network/
- GitHub: https://github.com/boar-network/blockchain-mcp

---

## Security Checklist (build these in from day one)

- [ ] `ReentrancyGuard` on `pull()`, `cancelStream()`, `createStream()`
- [ ] `SafeERC20.safeTransfer` / `safeTransferFrom` everywhere (never naked `transfer`)
- [ ] Validate `recipient != address(0)` and `amountPerPeriod > 0` on stream creation
- [ ] Validate `periodSeconds >= 60` (no sub-minute streams)
- [ ] `smusdShares` accounting must match actual vault balance — track per-stream, not global
- [ ] Fee arithmetic: use bps (basis points) integer math, no floating point
- [ ] Keeper pull is permissionless (anyone can call) — this is intentional, not a bug
- [ ] `BatchPayroll` disbursement: cap array length to prevent gas-limit DoS

---

## Integration Checklist

- [ ] Mezo Passport: `getConfig` configured with `bitcoinWallets` (Xverse, Unisat, OKX)
- [ ] Mezo chain config: Chain ID 31611, RPC `https://rpc.test.mezo.org`
- [ ] Resolve missing addresses: sMUSD testnet, veMEZO, veBTC (from Discord / explorer)
- [ ] Verify MUSD Savings Vault interface (ERC-4626 or custom — check explorer ABI)
- [ ] MUSD ERC-20: `approve` + `safeTransferFrom` in StreamRouter
- [ ] VaultAdapter: deposit on `createStream`, redeem on `pull`, redeem-all on cancel
- [ ] StreamRouter: `createStream`, `pull`, `cancelStream`, `pauseStream`, `resumeStream`
- [ ] MEZOTier: veMEZO `balanceOf` → 50% fee discount if ≥ 1000 veMEZO
- [ ] BatchPayroll: both one-shot disburse and create-N-streams modes
- [ ] `ReentrancyGuard` + `SafeERC20` on all money-moving functions
- [ ] Goldsky subgraph: deploy with schema above, index all 5 events
- [ ] Tenderly / Boar keeper: automate `pull(streamId)` at each stream's interval
- [ ] `.env.example` committed; `.env` in `.gitignore`
- [ ] Testnet deploy: full end-to-end — sender creates stream → keeper pulls → recipient receives MUSD

---

## Developer References

| Resource | URL |
|---|---|
| Mezo Developer Docs | https://mezo.org/docs/developers/ |
| Developer Getting Started | https://mezo.org/docs/developers/getting-started/ |
| Contract Addresses (official) | https://mezo.org/docs/users/resources/contracts-reference/ |
| Testnet Explorer | https://explorer.test.mezo.org/ |
| Mainnet Explorer | https://explorer.mezo.org/ |
| Testnet Faucet | https://faucet.test.mezo.org/ |
| Mezo GitHub (all repos) | https://github.com/mezo-org/ |
| MUSD contracts repo | https://github.com/mezo-org/musd |
| Mezo Passport npm | https://www.npmjs.com/package/@mezo-org/passport |
| MUSD explainer | https://mezo.org/blog/musd-fixes-bitcoin/ |
| MUSD Savings Vault explainer | https://mezo.org/blog/earn-stablecoin-yield-with-the-musd-savings-vault |
| Mezo Earn (veMEZO/veBTC) | https://mezo.org/blog/introducing-mezo-earn |
| Supernormal Foundation | https://www.supernormal.foundation/ |
| Hackathon announcement | https://mezo.org/blog/the-mezo-hackathon-is-back |
