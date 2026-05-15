/**
 * Verify all deployed contracts on Mezo testnet explorer (Blockscout).
 *
 * Usage:
 *   npx hardhat run scripts/verify.ts --network mezotestnet
 *
 * Requires PRIVATE_KEY in .env (same deployer as original deploy).
 * Addresses must match your .env / deployment output.
 */
import { run } from "hardhat";
import * as dotenv from "dotenv";
dotenv.config();

const MUSD        = process.env.MUSD_ADDRESS!;
const VAULT       = process.env.MOCK_VAULT_ADDRESS || process.env.VAULT_ADDRESS_TESTNET!;
const VEMEZO      = process.env.VEMEZO_ADDRESS     || "0x0000000000000000000000000000000000000000";
const MEZO_TIER   = process.env.MEZO_TIER_ADDRESS!;
const VA          = process.env.VAULT_ADAPTER_ADDRESS!;
const ROUTER      = process.env.STREAM_ROUTER_ADDRESS!;
const BATCH       = process.env.BATCH_PAYROLL_ADDRESS!;
const DEPLOYER    = process.env.DEPLOYER_ADDRESS!;   // add to .env: your wallet address

async function verify(address: string, constructorArguments: unknown[], contract?: string) {
  console.log(`\nVerifying ${contract ?? address}…`);
  try {
    await run("verify:verify", { address, constructorArguments, contract });
    console.log("  ✓ verified");
  } catch (e: any) {
    if (e.message?.includes("Already Verified")) {
      console.log("  Already verified");
    } else {
      console.error("  ✗", e.message);
    }
  }
}

async function main() {
  if (!MUSD || !MEZO_TIER || !VA || !ROUTER || !BATCH || !DEPLOYER) {
    throw new Error("Missing required env vars — check MUSD_ADDRESS, MEZO_TIER_ADDRESS, VAULT_ADAPTER_ADDRESS, STREAM_ROUTER_ADDRESS, BATCH_PAYROLL_ADDRESS, DEPLOYER_ADDRESS");
  }

  // MockERC4626Vault (testnet only)
  await verify(VAULT, [MUSD], "contracts/mocks/MockERC4626Vault.sol:MockERC4626Vault");

  // MEZOTier
  await verify(MEZO_TIER, [VEMEZO, DEPLOYER], "contracts/MEZOTier.sol:MEZOTier");

  // VaultAdapter
  await verify(VA, [MUSD, VAULT, DEPLOYER], "contracts/VaultAdapter.sol:VaultAdapter");

  // StreamRouter
  await verify(ROUTER, [MUSD, VA, MEZO_TIER, DEPLOYER], "contracts/StreamRouter.sol:StreamRouter");

  // BatchPayroll
  await verify(BATCH, [MUSD, ROUTER, DEPLOYER], "contracts/BatchPayroll.sol:BatchPayroll");

  console.log("\n✓ All contracts submitted for verification.");
}

main().catch((e) => { console.error(e); process.exit(1); });
