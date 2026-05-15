/**
 * End-to-end fork test against Mezo Testnet deployed contracts.
 * Forks chain state, impersonates a MUSD holder, and runs the full
 * createStream → pull → cancel flow against live contract addresses.
 *
 * Run with:
 *   npx hardhat test test/e2e.fork.test.ts --network hardhat
 */
import { expect } from "chai";
import { ethers, network } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";

const MUSD           = "0x118917a40FAF1CD7a13dB0Ef56C86De7973Ac503";
const STREAM_ROUTER  = "0x5b9aDbEF4DCe2b7301A0798De94eE81313e8195e";
const VAULT_ADAPTER  = "0xf4BDA97eFb94238Ee0C024e3fc54E21EE34f5937";
const MOCK_VAULT     = "0xCB3f1f064AEA0520c6b70cCDD9E4621573C154B4";
const BATCH_PAYROLL  = "0x970eAD4eFbfa365C715723b8f227467205fbD7eB";
const MEZO_TIER      = "0x44CB128a5636b1B107da3D07f7aDc6d4683Dc947";

// Testnet MUSD whale — 263k MUSD
const MUSD_WHALE     = "0x4dDD70f4C603b6089c07875Be02fEdFD626b80Af";

const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
];

const ROUTER_ABI = [
  "function nextStreamId() view returns (uint256)",
  "function accumulatedFees() view returns (uint256)",
  "function getStream(uint256) view returns (tuple(address sender, address recipient, uint256 amountPerPeriod, uint256 periodSeconds, uint256 startTime, uint256 endTime, uint256 lastPulledAt, uint256 gracePeriodSeconds, uint256 smusdShares, uint256 missedPulls, bool active, bool paused))",
  "function createStream(address recipient, uint256 amountPerPeriod, uint256 periodSeconds, uint256 totalDeposit, uint256 gracePeriodSeconds) returns (uint256)",
  "function pull(uint256 streamId)",
  "function cancelStream(uint256 streamId)",
  "function pauseStream(uint256 streamId)",
  "function resumeStream(uint256 streamId)",
  "function collectFees()",
  "event StreamCreated(uint256 indexed streamId, address indexed sender, address indexed recipient, uint256 amountPerPeriod, uint256 periodSeconds)",
  "event PullExecuted(uint256 indexed streamId, uint256 amount, uint256 fee, uint256 timestamp)",
  "event StreamCancelled(uint256 indexed streamId, uint256 returnedAmount)",
];

const BATCH_ABI = [
  "function disburseBatch(address[] recipients, uint256[] amounts)",
  "function createStreamBatch(tuple(address recipient, uint256 amountPerPeriod, uint256 periodSeconds, uint256 totalDeposit, uint256 gracePeriodSeconds)[] params)",
];

describe("E2E Fork — Mezo Testnet deployed contracts", function () {
  this.timeout(180_000);

  let sender: any, recipient: any, keeper: any;
  let musd: any, router: any, batch: any;

  const PERIOD = 2 * 60; // 2 minutes for fast E2E
  const AMOUNT = ethers.parseUnits("100", 18);
  const TOTAL  = AMOUNT * 3n; // 3 periods

  before(async function () {
    // Fork Mezo testnet
    await network.provider.request({
      method: "hardhat_reset",
      params: [{ forking: { jsonRpcUrl: "https://rpc.test.mezo.org" } }],
    });

    [sender, recipient, keeper] = await ethers.getSigners();

    // Impersonate whale and transfer MUSD to sender
    await network.provider.request({
      method: "hardhat_impersonateAccount",
      params: [MUSD_WHALE],
    });
    // Fund whale with BTC for gas
    await network.provider.send("hardhat_setBalance", [
      MUSD_WHALE,
      "0x56BC75E2D63100000", // 100 BTC
    ]);

    const whale = await ethers.getSigner(MUSD_WHALE);
    musd = new ethers.Contract(MUSD, ERC20_ABI, whale);
    await musd.transfer(sender.address, ethers.parseUnits("10000", 18));

    await network.provider.request({
      method: "hardhat_stopImpersonatingAccount",
      params: [MUSD_WHALE],
    });

    musd   = new ethers.Contract(MUSD, ERC20_ABI, sender);
    router = new ethers.Contract(STREAM_ROUTER, ROUTER_ABI, sender);
    batch  = new ethers.Contract(BATCH_PAYROLL, BATCH_ABI, sender);
  });

  it("deployer has MUSD after whale transfer", async function () {
    const bal = await musd.balanceOf(sender.address);
    expect(bal).to.be.gte(ethers.parseUnits("1000", 18));
    console.log("  Sender MUSD balance:", ethers.formatUnits(bal, 18));
  });

  describe("StreamRouter full lifecycle", function () {
    let streamId: bigint;

    it("creates a stream and deposits into MockVault", async function () {
      await musd.approve(STREAM_ROUTER, TOTAL);

      const tx = await router.createStream(
        recipient.address,
        AMOUNT,
        PERIOD,
        TOTAL,
        7 * 24 * 3600
      );
      const receipt = await tx.wait();
      const iface = new ethers.Interface(ROUTER_ABI);
      const event = receipt.logs
        .map((l: any) => { try { return iface.parseLog(l); } catch { return null; } })
        .find((e: any) => e?.name === "StreamCreated");

      expect(event).to.not.be.undefined;
      streamId = event.args.streamId;
      console.log("  Stream ID:", streamId.toString());

      const stream = await router.getStream(streamId);
      expect(stream.active).to.be.true;
      expect(stream.smusdShares).to.be.gt(0n);
      console.log("  sMUSD shares held:", stream.smusdShares.toString());
    });

    it("pull reverts before period elapses", async function () {
      await expect(
        router.connect(keeper).pull(streamId)
      ).to.be.reverted;
    });

    it("pull pays recipient after period elapses", async function () {
      await time.increase(PERIOD + 1);

      const balBefore = await musd.balanceOf(recipient.address);
      const tx = await router.connect(keeper).pull(streamId);
      const receipt = await tx.wait();

      const balAfter = await musd.balanceOf(recipient.address);
      const received = balAfter - balBefore;

      const iface = new ethers.Interface(ROUTER_ABI);
      const ev = receipt.logs
        .map((l: any) => { try { return iface.parseLog(l); } catch { return null; } })
        .find((e: any) => e?.name === "PullExecuted");

      expect(ev).to.not.be.undefined;
      expect(received).to.be.gt(0n);

      // Net amount = 100 MUSD - 0.10% fee
      const expectedNet = AMOUNT - (AMOUNT * 10n) / 10000n;
      expect(received).to.be.closeTo(expectedNet, ethers.parseUnits("0.01", 18));
      console.log("  Recipient received:", ethers.formatUnits(received, 18), "MUSD");
      console.log("  Fee:", ethers.formatUnits(ev.args.fee, 18), "MUSD");
    });

    it("pause stops pull; resume restores it", async function () {
      await router.pauseStream(streamId);
      let stream = await router.getStream(streamId);
      expect(stream.paused).to.be.true;

      await time.increase(PERIOD + 1);
      // Pull on paused stream increments missedPulls, no payment
      const balBefore = await musd.balanceOf(recipient.address);
      await router.connect(keeper).pull(streamId);
      const balAfter = await musd.balanceOf(recipient.address);
      expect(balAfter).to.equal(balBefore); // no payment while paused

      await router.resumeStream(streamId);
      stream = await router.getStream(streamId);
      expect(stream.paused).to.be.false;
    });

    it("cancel returns remaining MUSD to sender", async function () {
      const balBefore = await musd.balanceOf(sender.address);
      const tx = await router.cancelStream(streamId);
      const receipt = await tx.wait();
      const balAfter = await musd.balanceOf(sender.address);

      const iface = new ethers.Interface(ROUTER_ABI);
      const ev = receipt.logs
        .map((l: any) => { try { return iface.parseLog(l); } catch { return null; } })
        .find((e: any) => e?.name === "StreamCancelled");

      expect(ev).to.not.be.undefined;
      expect(balAfter).to.be.gt(balBefore);
      console.log("  Returned to sender:", ethers.formatUnits(balAfter - balBefore, 18), "MUSD");

      const stream = await router.getStream(streamId);
      expect(stream.active).to.be.false;
    });
  });

  describe("BatchPayroll", function () {
    it("disburses MUSD to multiple recipients in one tx", async function () {
      const recipients = [recipient.address, keeper.address];
      const amounts = [ethers.parseUnits("50", 18), ethers.parseUnits("75", 18)];
      const total = amounts.reduce((a, b) => a + b, 0n);

      await musd.approve(BATCH_PAYROLL, total);

      const b1Before = await musd.balanceOf(recipient.address);
      const b2Before = await musd.balanceOf(keeper.address);

      await batch.disburseBatch(recipients, amounts);

      expect(await musd.balanceOf(recipient.address) - b1Before).to.equal(amounts[0]);
      expect(await musd.balanceOf(keeper.address)    - b2Before).to.equal(amounts[1]);
      console.log("  Batch disburse: 50 + 75 MUSD sent ✓");
    });

    it("createStreamBatch creates N streams in one tx", async function () {
      const params = [
        { recipient: recipient.address, amountPerPeriod: ethers.parseUnits("10", 18), periodSeconds: PERIOD, totalDeposit: ethers.parseUnits("50", 18), gracePeriodSeconds: 86400n },
        { recipient: keeper.address,    amountPerPeriod: ethers.parseUnits("20", 18), periodSeconds: PERIOD, totalDeposit: ethers.parseUnits("60", 18), gracePeriodSeconds: 86400n },
      ];
      const total = params.reduce((a, p) => a + p.totalDeposit, 0n);
      await musd.approve(BATCH_PAYROLL, total);

      const nextBefore = await router.nextStreamId();
      await batch.createStreamBatch(params);
      const nextAfter = await router.nextStreamId();

      expect(nextAfter - nextBefore).to.equal(2n);
      console.log("  Batch created 2 streams (IDs", nextBefore.toString(), "&", (nextBefore + 1n).toString(), ") ✓");
    });
  });
});
