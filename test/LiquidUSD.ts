import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";
import { anyValue } from "@nomicfoundation/hardhat-chai-matchers/withArgs";

describe("LiquidUSD", () => {
  async function deployFixture() {
    const [owner, user, other] = await ethers.getSigners();
    const initialSupply = ethers.parseEther("1000000");
    const cooldown = 60n;

    const LiquidUSD = await ethers.getContractFactory("LiquidUSD");
    const token = await LiquidUSD.deploy(owner.address, initialSupply, cooldown);

    return { token, owner, user, other, initialSupply, cooldown };
  }

  it("mints the initial supply to the owner", async () => {
    const { token, owner, initialSupply } = await loadFixture(deployFixture);
    const balance = await token.balanceOf(owner.address);
    expect(balance).to.equal(initialSupply);
  });

  it("mints faucet amount after cooldown and emits an event", async () => {
    const { token, user } = await loadFixture(deployFixture);

    const faucetAmount = await token.FAUCET_MINT_AMOUNT();
    await expect(token.connect(user).mintFaucet())
      .to.emit(token, "FaucetMint")
      .withArgs(user.address, faucetAmount, anyValue);

    const balance = await token.balanceOf(user.address);
    expect(balance).to.equal(faucetAmount);
  });

  it("enforces faucet cooldown per address", async () => {
    const { token, user, cooldown } = await loadFixture(deployFixture);

    await token.connect(user).mintFaucet();
    await expect(token.connect(user).mintFaucet()).to.be.revertedWith("Cooldown active");

    await time.increase(cooldown);
    await expect(token.connect(user).mintFaucet()).to.not.be.reverted;
  });

  it("allows only the owner to mint arbitrary amounts", async () => {
    const { token, owner, user, other } = await loadFixture(deployFixture);
    const amount = ethers.parseEther("1");

    await expect(token.connect(other).mintTo(user.address, amount)).to.be.revertedWithCustomError(
      token,
      "OwnableUnauthorizedAccount"
    );

    await token.connect(owner).mintTo(user.address, amount);
    expect(await token.balanceOf(user.address)).to.equal(amount);
  });

  it("allows owner to update faucet cooldown with positive value only", async () => {
    const { token, owner } = await loadFixture(deployFixture);
    const newCooldown = 120n;

    await expect(token.connect(owner).setFaucetCooldown(0)).to.be.revertedWith("Invalid cooldown");

    await expect(token.connect(owner).setFaucetCooldown(newCooldown))
      .to.emit(token, "FaucetCooldownUpdated")
      .withArgs(newCooldown);

    expect(await token.faucetCooldown()).to.equal(newCooldown);
  });
});
