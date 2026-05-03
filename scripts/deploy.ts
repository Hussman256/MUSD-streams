import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with:", deployer.address);
  console.log("Balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "BTC");

  const MUSD = process.env.MUSD_ADDRESS!;
  let VAULT = process.env.VAULT_ADDRESS;
  const VEMEZO = process.env.VEMEZO_ADDRESS || ethers.ZeroAddress;

  if (!MUSD) throw new Error("MUSD_ADDRESS not set in .env");

  // If no vault address, deploy mock vault for demo
  if (!VAULT) {
    console.log("\n0. No VAULT_ADDRESS found — deploying MockERC4626Vault for demo...");
    const MockVault = await ethers.getContractFactory("MockERC4626Vault");
    const mockVault = await MockVault.deploy(MUSD);
    await mockVault.waitForDeployment();
    VAULT = await mockVault.getAddress();
    console.log("   MockERC4626Vault:", VAULT);
    console.log("   (Replace with real sMUSD vault address when available)");
  }

  // 1. MEZOTier
  console.log("\n1. Deploying MEZOTier...");
  const MEZOTier = await ethers.getContractFactory("MEZOTier");
  const mezotier = await MEZOTier.deploy(VEMEZO, deployer.address);
  await mezotier.waitForDeployment();
  console.log("   MEZOTier:", await mezotier.getAddress());

  // 2. VaultAdapter
  console.log("2. Deploying VaultAdapter...");
  const VaultAdapter = await ethers.getContractFactory("VaultAdapter");
  const vaultAdapter = await VaultAdapter.deploy(MUSD, VAULT, deployer.address);
  await vaultAdapter.waitForDeployment();
  console.log("   VaultAdapter:", await vaultAdapter.getAddress());

  // 3. StreamRouter
  console.log("3. Deploying StreamRouter...");
  const StreamRouter = await ethers.getContractFactory("StreamRouter");
  const streamRouter = await StreamRouter.deploy(
    MUSD,
    await vaultAdapter.getAddress(),
    await mezotier.getAddress(),
    deployer.address
  );
  await streamRouter.waitForDeployment();
  console.log("   StreamRouter:", await streamRouter.getAddress());

  // Wire VaultAdapter → StreamRouter
  console.log("   Wiring VaultAdapter → StreamRouter...");
  await vaultAdapter.setStreamRouter(await streamRouter.getAddress());

  // 4. BatchPayroll
  console.log("4. Deploying BatchPayroll...");
  const BatchPayroll = await ethers.getContractFactory("BatchPayroll");
  const batchPayroll = await BatchPayroll.deploy(
    MUSD,
    await streamRouter.getAddress(),
    deployer.address
  );
  await batchPayroll.waitForDeployment();
  console.log("   BatchPayroll:", await batchPayroll.getAddress());

  const routerAddr = await streamRouter.getAddress();
  const vaultAddr = VAULT;

  console.log("\n✓ Deployment complete. Add these to your .env:");
  console.log(`VAULT_ADDRESS=${vaultAddr}`);
  console.log(`STREAM_ROUTER_ADDRESS=${routerAddr}`);
  console.log(`VITE_VAULT_ADDRESS=${vaultAddr}`);
  console.log(`VITE_STREAM_ROUTER_ADDRESS=${routerAddr}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
