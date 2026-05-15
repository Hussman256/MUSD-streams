import { expect } from "chai";
import { ethers } from "hardhat";
import { VaultAdapter } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

describe("VaultAdapter", function () {
  let owner: HardhatEthersSigner;
  let router: HardhatEthersSigner;
  let recipient: HardhatEthersSigner;
  let attacker: HardhatEthersSigner;

  let musd: any;
  let mockVault: any;
  let adapter: VaultAdapter;

  const DEPOSIT = ethers.parseUnits("500", 18);
  const AMOUNT  = ethers.parseUnits("100", 18);

  beforeEach(async () => {
    [owner, router, recipient, attacker] = await ethers.getSigners();

    const MockERC20 = await ethers.getContractFactory("MockERC20");
    musd = await MockERC20.deploy("Mock MUSD", "MUSD");

    const MockVault = await ethers.getContractFactory("MockERC4626Vault");
    mockVault = await MockVault.deploy(await musd.getAddress());

    const VaultAdapter = await ethers.getContractFactory("VaultAdapter");
    adapter = await VaultAdapter.deploy(
      await musd.getAddress(),
      await mockVault.getAddress(),
      owner.address
    );

    await adapter.setStreamRouter(router.address);

    // Fund router with MUSD and approve adapter
    await musd.mint(router.address, ethers.parseUnits("10000", 18));
    await musd.connect(router).approve(await adapter.getAddress(), ethers.MaxUint256);
  });

  // ── Constructor ─────────────────────────────────────────────────────────────

  it("stores musd and vault addresses", async () => {
    expect(await adapter.musd()).to.equal(await musd.getAddress());
    expect(await adapter.vault()).to.equal(await mockVault.getAddress());
  });

  it("reverts constructor with zero musd", async () => {
    const VaultAdapter = await ethers.getContractFactory("VaultAdapter");
    await expect(
      VaultAdapter.deploy(ethers.ZeroAddress, await mockVault.getAddress(), owner.address)
    ).to.be.revertedWith("VaultAdapter: zero musd");
  });

  it("reverts constructor with zero vault", async () => {
    const VaultAdapter = await ethers.getContractFactory("VaultAdapter");
    await expect(
      VaultAdapter.deploy(await musd.getAddress(), ethers.ZeroAddress, owner.address)
    ).to.be.revertedWith("VaultAdapter: zero vault");
  });

  // ── setStreamRouter ──────────────────────────────────────────────────────────

  it("owner can update stream router", async () => {
    await expect(adapter.setStreamRouter(recipient.address))
      .to.emit(adapter, "StreamRouterSet")
      .withArgs(recipient.address);
    expect(await adapter.streamRouter()).to.equal(recipient.address);
  });

  it("non-owner cannot set stream router", async () => {
    await expect(
      adapter.connect(attacker).setStreamRouter(attacker.address)
    ).to.be.revertedWithCustomError(adapter, "OwnableUnauthorizedAccount");
  });

  it("reverts setStreamRouter with zero address", async () => {
    await expect(
      adapter.setStreamRouter(ethers.ZeroAddress)
    ).to.be.revertedWith("VaultAdapter: zero router");
  });

  // ── deposit ──────────────────────────────────────────────────────────────────

  it("deposit returns shares equal to deposited amount (1:1 mock vault)", async () => {
    // Adapter needs MUSD from router: router has approved adapter
    // But deposit pulls from msg.sender (router) into adapter then into vault
    const sharesBefore = await mockVault.balanceOf(await adapter.getAddress());
    const shares = await adapter.connect(router).deposit.staticCall(DEPOSIT);
    await adapter.connect(router).deposit(DEPOSIT);
    const sharesAfter = await mockVault.balanceOf(await adapter.getAddress());

    expect(shares).to.equal(DEPOSIT);
    expect(sharesAfter - sharesBefore).to.equal(DEPOSIT);
  });

  it("deposit reverts if caller is not the stream router", async () => {
    await expect(
      adapter.connect(attacker).deposit(DEPOSIT)
    ).to.be.revertedWith("VaultAdapter: not router");
  });

  // ── redeemForAmount ───────────────────────────────────────────────────────────

  it("redeemForAmount sends correct MUSD to recipient", async () => {
    // First deposit so adapter holds sMUSD shares
    await adapter.connect(router).deposit(DEPOSIT);

    const balBefore = await musd.balanceOf(recipient.address);
    await adapter.connect(router).redeemForAmount(AMOUNT, recipient.address);
    const balAfter = await musd.balanceOf(recipient.address);

    // MockVault is 1:1 so received == AMOUNT
    expect(balAfter - balBefore).to.equal(AMOUNT);
  });

  it("redeemForAmount reverts if caller is not the stream router", async () => {
    await adapter.connect(router).deposit(DEPOSIT);
    await expect(
      adapter.connect(attacker).redeemForAmount(AMOUNT, recipient.address)
    ).to.be.revertedWith("VaultAdapter: not router");
  });

  // ── redeemAll ────────────────────────────────────────────────────────────────

  it("redeemAll returns all MUSD to recipient", async () => {
    await adapter.connect(router).deposit(DEPOSIT);

    const shares = await mockVault.balanceOf(await adapter.getAddress());
    const balBefore = await musd.balanceOf(recipient.address);
    await adapter.connect(router).redeemAll(shares, recipient.address);
    const balAfter = await musd.balanceOf(recipient.address);

    expect(balAfter - balBefore).to.equal(DEPOSIT);
    expect(await mockVault.balanceOf(await adapter.getAddress())).to.equal(0n);
  });

  it("redeemAll reverts if caller is not the stream router", async () => {
    await adapter.connect(router).deposit(DEPOSIT);
    const shares = await mockVault.balanceOf(await adapter.getAddress());
    await expect(
      adapter.connect(attacker).redeemAll(shares, recipient.address)
    ).to.be.revertedWith("VaultAdapter: not router");
  });

  // ── view functions ───────────────────────────────────────────────────────────

  it("previewWithdraw delegates to vault (1:1 → assets == shares)", async () => {
    const shares = await adapter.previewWithdraw(AMOUNT);
    expect(shares).to.equal(AMOUNT);
  });

  it("previewRedeem delegates to vault (1:1 → assets == shares)", async () => {
    const assets = await adapter.previewRedeem(AMOUNT);
    expect(assets).to.equal(AMOUNT);
  });
});
