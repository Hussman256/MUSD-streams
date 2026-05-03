import { expect } from "chai";
import { ethers } from "hardhat";
import { MEZOTier } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

describe("MEZOTier", function () {
  let owner: HardhatEthersSigner;
  let user: HardhatEthersSigner;
  let mezotier: MEZOTier;
  let mockVeMEZO: any;

  beforeEach(async () => {
    [owner, user] = await ethers.getSigners();

    const MockVeMEZO = await ethers.getContractFactory("MockERC20");
    mockVeMEZO = await MockVeMEZO.deploy("veMEZO", "veMEZO");

    const MEZOTier = await ethers.getContractFactory("MEZOTier");
    mezotier = await MEZOTier.deploy(await mockVeMEZO.getAddress(), owner.address);
  });

  it("returns false when veMEZO is zero address", async () => {
    const MEZOTier = await ethers.getContractFactory("MEZOTier");
    const t = await MEZOTier.deploy(ethers.ZeroAddress, owner.address);
    expect(await t.hasDiscount(user.address)).to.be.false;
  });

  it("returns false when balance below threshold", async () => {
    expect(await mezotier.hasDiscount(user.address)).to.be.false;
  });

  it("returns true when balance meets threshold", async () => {
    await mockVeMEZO.mint(user.address, ethers.parseUnits("1000", 18));
    expect(await mezotier.hasDiscount(user.address)).to.be.true;
  });

  it("owner can update threshold", async () => {
    await mezotier.connect(owner).setDiscountThreshold(ethers.parseUnits("500", 18));
    await mockVeMEZO.mint(user.address, ethers.parseUnits("500", 18));
    expect(await mezotier.hasDiscount(user.address)).to.be.true;
  });

  it("non-owner cannot update threshold", async () => {
    await expect(
      mezotier.connect(user).setDiscountThreshold(ethers.parseUnits("1", 18))
    ).to.be.revertedWithCustomError(mezotier, "OwnableUnauthorizedAccount");
  });
});
