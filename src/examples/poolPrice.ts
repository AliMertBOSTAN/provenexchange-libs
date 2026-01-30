import { ethers } from "ethers";
import { DexEnv } from "../dex";

const ETH = ethers.ZeroAddress;
const USDC = "0x0DCd1Bf9A1b36cE34237eEaFef220932846BCD82";

async function demo() {
    const dex = new DexEnv("hardhat");

    const spotPrice = await dex.pool(ETH, USDC).spotPrice();
    console.log(`ETH/USDC Spot Price (raw): ${spotPrice.toString()}`);

    const displayPrice = await dex.poolEthQuote(USDC).displayPrice();
    console.log(`ETH/USDC Display Price: ${displayPrice}`);
}

demo().catch(console.error);
