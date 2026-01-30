/* Local Hardhat example: minimal query against DexQuery using deployed
 * addresses from the local stack. */

import { Contract, ethers } from "ethers"
import { QUERY_ABI } from "../abis"
import { CHAIN_SPECS } from "../constants"

const ETH = ethers.ZeroAddress
// Local mock USDC from hardhat deployment (see address.json)
const USDC = "0x0DCd1Bf9A1b36cE34237eEaFef220932846BCD82"

// Local DexQuery address from address.json
const QUERY_CONTRACT_ADDR = "0x8A791620dd6260079BF849Dc5567aDC3F2FdC318"

// Local pool index used in the stack
const POOL_IDX = 420

const rpc = CHAIN_SPECS["hardhat"].nodeUrl

async function queryContract() {
    const provider = new ethers.JsonRpcProvider(rpc)
    const query = new Contract(QUERY_CONTRACT_ADDR, QUERY_ABI, provider)

    // On-chain representation of the pool price
    const chainPrice = await query.queryPrice(ETH, USDC, POOL_IDX)
    console.log("On chain pool price is ", chainPrice.toString())
}

queryContract().catch(console.error)
