import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import {
  StreamRouter,
  MEZOTier,
  VaultAdapter,
} from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

// ── Mock contracts for testing ────────────────────────────────────────────────

const MOCK_ERC20_ABI = [
  "function mint(address to, uint256 amount) external",
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function transfer(address,uint256) returns (bool)",
  "function transferFrom(address,address,uint256) returns (bool)",
];

// We deploy mock contracts that simulate MUSD and the ERC-4626 vault
describe("StreamRouter", function () {
  let owner: HardhatEthersSigner;
  let sender: HardhatEthersSigner;
  let recipient: HardhatEthersSigner;
  let keeper: HardhatEthersSigner;

  let musd: any;
  let mockVault: any;
  let vaultAdapter: VaultAdapter;
  let mezotier: MEZOTier;
  let router: StreamRouter;

  const PERIOD = 30 * 24 * 3600; // 30 days
  const AMOUNT_PER_PERIOD = ethers.parseUnits("100", 18); // 100 MUSD
  const TOTAL_PERIODS = 3n;
  const TOTAL_DEPOSIT = AMOUNT_PER_PERIOD * TOTAL_PERIODS;
  const GRACE = 7 * 24 * 3600; // 7 days

  beforeEach(async () => {
    [owner, sender, recipient, keeper] = await ethers.getSigners();

    // Deploy mock ERC-20 (MUSD)
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    musd = await MockERC20.deploy("Mock MUSD", "MUSD");

    // Deploy mock ERC-4626 vault (1:1 exchange rate for simplicity)
    const MockVault = await ethers.getContractFactory("MockERC4626Vault");
    mockVault = await MockVault.deploy(await musd.getAddress());

    // Deploy MEZOTier with zero veMEZO (no discount by default)
    const MEZOTier = await ethers.getContractFactory("MEZOTier");
    mezotier = await MEZOTier.deploy(ethers.ZeroAddress, owner.address);

    // Deploy VaultAdapter
    const VaultAdapter = await ethers.getContractFactory("VaultAdapter");
    vaultAdapter = await VaultAdapter.deploy(
      await musd.getAddress(),
      await mockVault.getAddress(),
      owner.address
    );

    // Deploy StreamRouter
    const StreamRouter = await ethers.getContractFactory("StreamRouter");
    router = await StreamRouter.deploy(
      await musd.getAddress(),
      await vaultAdapter.getAddress(),
      await mezotier.getAddress(),
      owner.address
    );

    // Wire VaultAdapter → StreamRouter
    await vaultAdapter.setStreamRouter(await router.getAddress());

    // Mint MUSD to sender
    await musd.mint(sender.address, ethers.parseUnits("10000", 18));

    // Approve router
    await musd.connect(sender).approve(
      await router.getAddress(),
      ethers.MaxUint256
    );
  });

  describe("createStream", () => {
    it("creates a stream and deposits MUSD into vault", async () => {
      const tx = await router
        .connect(sender)
        .createStream(recipient.address, AMOUNT_PER_PERIOD, PERIOD, TOTAL_DEPOSIT, GRACE);

      const receipt = await tx.wait();
      const event = receipt?.logs
        .map((l: any) => { try { return router.interface.parseLog(l); } catch { return null; } })
        .find((e: any) => e?.name === "StreamCreated");

      expect(event).to.not.be.undefined;
      expect(event?.args.sender).to.equal(sender.address);
      expect(event?.args.recipient).to.equal(recipient.address);

      const stream = await router.getStream(0n);
      expect(stream.active).to.be.true;
      expect(stream.smusdShares).to.be.gt(0n);
    });

    it("reverts if recipient is zero address", async () => {
      await expect(
        router.connect(sender).createStream(
          ethers.ZeroAddress, AMOUNT_PER_PERIOD, PERIOD, TOTAL_DEPOSIT, GRACE
        )
      ).to.be.revertedWithCustomError(router, "InvalidParams");
    });

    it("reverts if period is less than MIN_PERIOD (60s)", async () => {
      await expect(
        router.connect(sender).createStream(
          recipient.address, AMOUNT_PER_PERIOD, 30, TOTAL_DEPOSIT, GRACE
        )
      ).to.be.revertedWithCustomError(router, "InvalidParams");
    });

    it("increments nextStreamId", async () => {
      await router.connect(sender).createStream(
        recipient.address, AMOUNT_PER_PERIOD, PERIOD, TOTAL_DEPOSIT, GRACE
      );
      expect(await router.nextStreamId()).to.equal(1n);
    });
  });

  describe("pull", () => {
    let streamId: bigint;

    beforeEach(async () => {
      const tx = await router
        .connect(sender)
        .createStream(recipient.address, AMOUNT_PER_PERIOD, PERIOD, TOTAL_DEPOSIT, GRACE);
      streamId = 0n;
      await tx.wait();
    });

    it("reverts if called too early", async () => {
      await expect(router.connect(keeper).pull(streamId)).to.be.revertedWithCustomError(
        router,
        "TooEarly"
      );
    });

    it("pays recipient and deducts fee after period elapses", async () => {
      await time.increase(PERIOD + 1);

      const balBefore = await musd.balanceOf(recipient.address);
      await router.connect(keeper).pull(streamId);
      const balAfter = await musd.balanceOf(recipient.address);

      // Net amount = 100 MUSD - 0.10% fee = 99.9 MUSD
      const expectedNet = AMOUNT_PER_PERIOD - (AMOUNT_PER_PERIOD * 10n) / 10000n;
      expect(balAfter - balBefore).to.be.closeTo(expectedNet, ethers.parseUnits("0.01", 18));
    });

    it("emits PullExecuted event", async () => {
      await time.increase(PERIOD + 1);
      await expect(router.connect(keeper).pull(streamId)).to.emit(router, "PullExecuted");
    });

    it("can be called by anyone (permissionless)", async () => {
      await time.increase(PERIOD + 1);
      // keeper (not sender or recipient) can pull
      await expect(router.connect(keeper).pull(streamId)).to.not.be.reverted;
    });
  });

  describe("cancelStream", () => {
    let streamId: bigint;

    beforeEach(async () => {
      await router
        .connect(sender)
        .createStream(recipient.address, AMOUNT_PER_PERIOD, PERIOD, TOTAL_DEPOSIT, GRACE);
      streamId = 0n;
    });

    it("returns remaining MUSD to sender", async () => {
      const balBefore = await musd.balanceOf(sender.address);
      await router.connect(sender).cancelStream(streamId);
      const balAfter = await musd.balanceOf(sender.address);
      expect(balAfter).to.be.gt(balBefore);
    });

    it("sets stream inactive", async () => {
      await router.connect(sender).cancelStream(streamId);
      const stream = await router.getStream(streamId);
      expect(stream.active).to.be.false;
    });

    it("reverts if not sender", async () => {
      await expect(
        router.connect(recipient).cancelStream(streamId)
      ).to.be.revertedWithCustomError(router, "NotSender");
    });
  });

  describe("pauseStream / resumeStream", () => {
    let streamId: bigint;

    beforeEach(async () => {
      await router
        .connect(sender)
        .createStream(recipient.address, AMOUNT_PER_PERIOD, PERIOD, TOTAL_DEPOSIT, GRACE);
      streamId = 0n;
    });

    it("pauses and resumes a stream", async () => {
      await router.connect(sender).pauseStream(streamId);
      let stream = await router.getStream(streamId);
      expect(stream.paused).to.be.true;

      await router.connect(sender).resumeStream(streamId);
      stream = await router.getStream(streamId);
      expect(stream.paused).to.be.false;
    });

    it("reverts pause if not sender", async () => {
      await expect(
        router.connect(recipient).pauseStream(streamId)
      ).to.be.revertedWithCustomError(router, "NotSender");
    });
  });

  describe("collectFees", () => {
    it("allows owner to collect accumulated fees", async () => {
      await router
        .connect(sender)
        .createStream(recipient.address, AMOUNT_PER_PERIOD, PERIOD, TOTAL_DEPOSIT, GRACE);

      await time.increase(PERIOD + 1);
      await router.connect(keeper).pull(0n);

      const ownerBalBefore = await musd.balanceOf(owner.address);
      await router.connect(owner).collectFees();
      const ownerBalAfter = await musd.balanceOf(owner.address);
      expect(ownerBalAfter).to.be.gt(ownerBalBefore);
    });

    it("reverts if non-owner tries to collect", async () => {
      await expect(
        router.connect(sender).collectFees()
      ).to.be.revertedWithCustomError(router, "OwnableUnauthorizedAccount");
    });
  });
});
