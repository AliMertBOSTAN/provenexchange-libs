import { ethers } from "ethers";
import { DexEnv } from "../dex";

// Local Hardhat default funded key #0
const KEY = process.env.WALLET_KEY ||
    "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

// Local mock tokens from address.json
const DAI = "0xA51c1fc2f0D1a1b8494Ed1FE312d7C3a78Ed91C0";
const USDC = "0x0DCd1Bf9A1b36cE34237eEaFef220932846BCD82";

async function demo() {
    const wallet = new ethers.Wallet(KEY);

    // Connect directly to local Hardhat (0x7a69)
    const dex = new DexEnv("hardhat", wallet);

    // Simple spot price display for local pool
    const spot = await (await dex.poolEthQuote(USDC)).displayPrice();
    console.log(`ETH/USDC local price: ${spot}`);

    // Approve mock DAI to router bypass as a smoke check
    const approval = await (await dex.token(DAI).approveBypassRouter())?.wait();
    console.log("Approve tx mined in block", approval?.blockNumber);
}

demo().catch(console.error);
