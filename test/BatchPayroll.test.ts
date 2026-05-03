import { expect } from "chai";
import { ethers } from "hardhat";
import { BatchPayroll } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

describe("BatchPayroll", function () {
  let owner: HardhatEthersSigner;
  let payer: HardhatEthersSigner;
  let recipients: HardhatEthersSigner[];
  let musd: any;
  let batchPayroll: BatchPayroll;
  let mockRouter: any;

  beforeEach(async () => {
    [owner, payer, ...recipients] = await ethers.getSigners();

    const MockERC20 = await ethers.getContractFactory("MockERC20");
    musd = await MockERC20.deploy("Mock MUSD", "MUSD");

    // Use a simple mock router that just accepts createStream calls
    const MockRouter = await ethers.getContractFactory("MockStreamRouter");
    mockRouter = await MockRouter.deploy(await musd.getAddress());

    const BatchPayroll = await ethers.getContractFactory("BatchPayroll");
    batchPayroll = await BatchPayroll.deploy(
      await musd.getAddress(),
      await mockRouter.getAddress(),
      owner.address
    );

    await musd.mint(payer.address, ethers.parseUnits("100000", 18));
    await musd.connect(payer).approve(await batchPayroll.getAddress(), ethers.MaxUint256);
  });

  describe("disburseBatch", () => {
    it("sends MUSD to multiple recipients", async () => {
      const addrs = recipients.slice(0, 3).map((r) => r.address);
      const amounts = [
        ethers.parseUnits("10", 18),
        ethers.parseUnits("20", 18),
        ethers.parseUnits("30", 18),
      ];

      await batchPayroll.connect(payer).disburseBatch(addrs, amounts);

      for (let i = 0; i < addrs.length; i++) {
        expect(await musd.balanceOf(addrs[i])).to.equal(amounts[i]);
      }
    });

    it("emits BatchDisbursed", async () => {
      const addrs = [recipients[0].address];
      const amounts = [ethers.parseUnits("10", 18)];
      await expect(batchPayroll.connect(payer).disburseBatch(addrs, amounts))
        .to.emit(batchPayroll, "BatchDisbursed");
    });

    it("reverts if array length mismatch", async () => {
      await expect(
        batchPayroll.connect(payer).disburseBatch(
          [recipients[0].address],
          [ethers.parseUnits("10", 18), ethers.parseUnits("20", 18)]
        )
      ).to.be.revertedWithCustomError(batchPayroll, "ArrayLengthMismatch");
    });

    it("reverts if batch exceeds MAX_BATCH", async () => {
      const addrs = new Array(201).fill(recipients[0].address);
      const amounts = new Array(201).fill(ethers.parseUnits("1", 18));
      await expect(
        batchPayroll.connect(payer).disburseBatch(addrs, amounts)
      ).to.be.revertedWithCustomError(batchPayroll, "BatchTooLarge");
    });
  });
});
