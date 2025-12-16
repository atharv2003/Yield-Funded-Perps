import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";
import { anyValue } from "@nomicfoundation/hardhat-chai-matchers/withArgs";

describe("IndexPriceOracle", () => {
  async function deployFixture() {
    const [owner, updater] = await ethers.getSigners();
    const initialPrice = 3_500n * 10n ** 8n;

    const Oracle = await ethers.getContractFactory("IndexPriceOracle");
    const oracle = await Oracle.deploy(initialPrice, owner.address);

    return { oracle, owner, updater, initialPrice };
  }

  it("returns configured decimals and initial price", async () => {
    const { oracle, initialPrice } = await loadFixture(deployFixture);
    expect(await oracle.DECIMALS()).to.equal(8);
    expect(await oracle.latestAnswer()).to.equal(initialPrice);
    const timestamp = await oracle.latestTimestamp();
    expect(timestamp).to.be.greaterThan(0);
  });

  it("allows owner to update the price and timestamp", async () => {
    const { oracle, owner } = await loadFixture(deployFixture);
    const newPrice = 3_650n * 10n ** 8n;

    await time.increase(15);

    await expect(oracle.connect(owner).setPrice(newPrice))
      .to.emit(oracle, "PriceUpdated")
      .withArgs(newPrice, anyValue);

    expect(await oracle.latestAnswer()).to.equal(newPrice);
    const lastUpdated = await oracle.latestTimestamp();
    expect(lastUpdated).to.be.greaterThan(0);
  });

  it("prevents non-owners from updating the price", async () => {
    const { oracle, updater } = await loadFixture(deployFixture);
    const newPrice = 3_700n * 10n ** 8n;

    await expect(oracle.connect(updater).setPrice(newPrice)).to.be.revertedWithCustomError(
      oracle,
      "OwnableUnauthorizedAccount"
    );
  });
});
