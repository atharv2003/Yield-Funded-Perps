// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title Liquid USD (demo)
 * @notice Simple ERC20 token with a public faucet and owner minting for hackathon demos.
 *         This token is meant for testnets only; it does not represent real yield.
 */
contract LiquidUSD is ERC20, Ownable {
    /// @notice Fixed faucet mint amount (1,000 tokens with 18 decimals).
    uint256 public constant FAUCET_MINT_AMOUNT = 1_000 ether;

    /// @notice Cooldown between faucet mints per address.
    uint256 public faucetCooldown;

    /// @notice Tracks last mint timestamp for each faucet user.
    mapping(address => uint256) public lastMintTimestamp;

    event FaucetMint(address indexed to, uint256 amount, uint256 timestamp);
    event FaucetCooldownUpdated(uint256 newCooldown);

    /**
     * @param initialOwner Address that receives the initial supply and owner permissions.
     * @param initialSupply Amount of tokens minted to the owner at deployment (can be zero).
     * @param faucetCooldownSeconds Cooldown in seconds enforced between faucet calls per address.
     */
    constructor(
        address initialOwner,
        uint256 initialSupply,
        uint256 faucetCooldownSeconds
    ) ERC20("Liquid USD (demo)", "LUSDd") Ownable(initialOwner) {
        require(faucetCooldownSeconds > 0, "Cooldown required");
        faucetCooldown = faucetCooldownSeconds;

        if (initialSupply > 0) {
            _mint(initialOwner, initialSupply);
        }
    }

    /**
     * @notice Permissionless faucet to mint a fixed amount of tokens.
     *         Rate-limited per address by the configured cooldown.
     */
    function mintFaucet() external {
        require(block.timestamp >= lastMintTimestamp[msg.sender] + faucetCooldown, "Cooldown active");

        lastMintTimestamp[msg.sender] = block.timestamp;
        _mint(msg.sender, FAUCET_MINT_AMOUNT);

        emit FaucetMint(msg.sender, FAUCET_MINT_AMOUNT, block.timestamp);
    }

    /// @notice Owner helper to mint arbitrary amounts (useful for scripted demos).
    function mintTo(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    /// @notice Updates the faucet cooldown duration.
    function setFaucetCooldown(uint256 newCooldown) external onlyOwner {
        require(newCooldown > 0, "Invalid cooldown");
        faucetCooldown = newCooldown;
        emit FaucetCooldownUpdated(newCooldown);
    }
}
