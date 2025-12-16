import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

describe("YieldFundedPerp", () => {
  async function deployFixture() {
    const [owner, alice, bob, liquidator] = await ethers.getSigners();

    const initialSupply = ethers.parseEther("1000000");
    const LiquidUSD = await ethers.getContractFactory("LiquidUSD");
    const liquidUsd = await LiquidUSD.deploy(owner.address, initialSupply, 60);

    const initialPrice = 3_500n * 10n ** 8n;
    const Oracle = await ethers.getContractFactory("IndexPriceOracle");
    const oracle = await Oracle.deploy(initialPrice, owner.address);

    const YieldFundedPerp = await ethers.getContractFactory("YieldFundedPerp");
    const perp = await YieldFundedPerp.deploy(
      await liquidUsd.getAddress(),
      await oracle.getAddress(),
      owner.address,
      owner.address,
      60, // interval
      1000, // apr 10%
      200, // kSensitivity
      100, // fr max bps/hour
      50000, // max leverage 5x
      625, // maintenance 6.25%
      ethers.parseEther("10000000"), // max OI per side
      ethers.parseEther("5000000"), // max imbalance
      100, // liquidation fee bps
      3600 // oracle stale threshold
    );

    // Seed trader balances before transferring ownership for yield minting
    const seedAmount = ethers.parseEther("50000");
    await liquidUsd.connect(owner).mintTo(alice.address, seedAmount);
    await liquidUsd.connect(owner).mintTo(bob.address, seedAmount);
    await liquidUsd.connect(owner).mintTo(liquidator.address, seedAmount);

    // Transfer token ownership so the perp contract can mint simulated yield
    await liquidUsd.connect(owner).transferOwnership(await perp.getAddress());

    await liquidUsd.connect(alice).approve(await perp.getAddress(), ethers.MaxUint256);
    await liquidUsd.connect(bob).approve(await perp.getAddress(), ethers.MaxUint256);
    await liquidUsd.connect(liquidator).approve(await perp.getAddress(), ethers.MaxUint256);

    return { owner, alice, bob, liquidator, liquidUsd, oracle, perp };
  }

  describe("deposits and position management", () => {
    it("allows depositing and opening opposing positions while tracking OI", async () => {
      const { perp, alice, bob } = await loadFixture(deployFixture);

      const depositAmount = ethers.parseEther("10000");
      await perp.connect(alice).deposit(depositAmount);
      await perp.connect(bob).deposit(depositAmount);

      const longSize = ethers.parseEther("20000");
      const shortSize = ethers.parseEther("15000");

      await perp.connect(alice).openPosition(true, longSize);
      await perp.connect(bob).openPosition(false, shortSize);

      expect(await perp.oiLongUsd()).to.equal(longSize);
      expect(await perp.oiShortUsd()).to.equal(shortSize);
    });
  });

  describe("funding settlement", () => {
    it("computes imbalance-based funding and coverage", async () => {
      const { perp, oracle, owner, alice, bob } = await loadFixture(deployFixture);

      const depositAmount = ethers.parseEther("20000");
      await perp.connect(alice).deposit(depositAmount);
      await perp.connect(bob).deposit(depositAmount);

      const longSize = ethers.parseEther("30000");
      const shortSize = ethers.parseEther("10000");

      await perp.connect(alice).openPosition(true, longSize);
      await perp.connect(bob).openPosition(false, shortSize);

      // Move price slightly to keep oracle fresh
      await oracle.connect(owner).setPrice(3_550n * 10n ** 8n);

      await time.increase(120);
      await expect(perp.settleFunding()).to.emit(perp, "FundingSettled");

      const need = await perp.lastFundingNeedUsd();
      const coverage = await perp.lastCoveragePct1e18();
      expect(need).to.be.gt(0);
      expect(coverage).to.be.gt(0);
      expect(coverage).to.be.lte(ethers.parseEther("1"));
    });
  });

  describe("liquidations", () => {
    it("liquidates an under-margined account and collects penalty", async () => {
      const { perp, oracle, owner, alice, bob, liquidator } = await loadFixture(deployFixture);

      const depositAmount = ethers.parseEther("5000");
      await perp.connect(alice).deposit(depositAmount);
      await perp.connect(bob).deposit(depositAmount * 4n);

      const positionSize = ethers.parseEther("15000");
      await perp.connect(alice).openPosition(true, positionSize);
      await perp.connect(bob).openPosition(false, positionSize);

      // Drop oracle price to incur losses on Alice (long)
      await oracle.connect(owner).setPrice(2_400n * 10n ** 8n);

      await time.increase(120);
      await perp.connect(liquidator).liquidate(alice.address);

      const position = await perp.positions(alice.address);
      expect(position.sizeUsd).to.equal(0);
    });
  });
});
