import { TransactionResponse, ZeroAddress } from 'ethers';
import { ChainSpec } from "./constants";
import { DexContext, ensureChain } from './context';
import { DexSurplusFlags, decodeSurplusFlag, encodeSurplusArg } from "./encoding/flags";
import { KnockoutEncoder } from "./encoding/knockout";
import { DexEthView, DexTokenView, sortBaseQuoteViews, TokenQty } from './tokens';
import { baseTokenForQuoteConc, bigIntToFloat, floatToBigInt, GAS_PADDING, quoteTokenForBaseConc, roundForConcLiq } from "./utils";


export class DexKnockoutHandle {

  constructor (sellToken: DexTokenView, buyToken: DexTokenView, qty: TokenQty, inSellQty: boolean,
    knockoutTick: number, context: Promise<DexContext>) {
    [this.baseToken, this.quoteToken] = sortBaseQuoteViews(sellToken, buyToken)
    this.sellBase = (this.baseToken === sellToken)
    this.qtyInBase = inSellQty ? this.sellBase : !this.sellBase

    const tokenView = this.qtyInBase ? this.baseToken : this.quoteToken
    const specQty = tokenView.normQty(qty)

    this.qty = inSellQty ? specQty :
      calcSellQty(specQty, !this.sellBase, knockoutTick, context)

    this.knockoutTick = knockoutTick
    this.context = context
  }

  async mint (opts?: DexKnockoutOpts): Promise<TransactionResponse> {
    const chain = (await this.context).chain
    const encoder = new KnockoutEncoder(this.baseToken.tokenAddr,
      this.quoteToken.tokenAddr, chain.poolIndex)
    const [lowerTick, upperTick] = this.tickRange(chain)
    const surplus = this.maskSurplusFlags(opts)

    const cmd = encoder.encodeKnockoutMint(await this.qty, lowerTick, upperTick,
      this.sellBase, surplus);
    return this.sendCmd(cmd, { value: await this.msgVal(surplus) })
  }

  async burn (opts?: DexKnockoutOpts): Promise<TransactionResponse> {
    const chain = (await this.context).chain
    const encoder = new KnockoutEncoder(this.baseToken.tokenAddr, this.quoteToken.tokenAddr,
      chain.poolIndex)
    const [lowerTick, upperTick] = this.tickRange(chain)
    const surplus = this.maskSurplusFlags(opts)

    const cmd = encoder.encodeKnockoutBurnQty(await this.qty, lowerTick, upperTick,
      this.sellBase, surplus);
    return this.sendCmd(cmd)
  }

  async burnLiq (liq: bigint, opts?: DexKnockoutOpts): Promise<TransactionResponse> {
    const chain = (await this.context).chain
    const encoder = new KnockoutEncoder(this.baseToken.tokenAddr, this.quoteToken.tokenAddr,
      chain.poolIndex)
    const [lowerTick, upperTick] = this.tickRange(chain)
    const surplus = this.maskSurplusFlags(opts)

    const cmd = encoder.encodeKnockoutBurnLiq(roundForConcLiq(liq), lowerTick, upperTick,
      this.sellBase, surplus);
    return this.sendCmd(cmd)
  }

  async recoverPost (pivotTime: number, opts?: DexKnockoutOpts): Promise<TransactionResponse> {
    const chain = (await this.context).chain
    const encoder = new KnockoutEncoder(this.baseToken.tokenAddr, this.quoteToken.tokenAddr,
      chain.poolIndex)
    const [lowerTick, upperTick] = this.tickRange(chain)
    const surplus = this.maskSurplusFlags(opts)

    const cmd = encoder.encodeKnockoutRecover(pivotTime, lowerTick, upperTick,
      this.sellBase, surplus);
    return this.sendCmd(cmd)
  }

  async willMintFail(): Promise<boolean> {
    const gridSize = this.context.then(c => c.chain.gridSize)
    const marketTick = this.context.then(c => c.query.queryCurveTick
      (this.baseToken.tokenAddr, this.quoteToken.tokenAddr, c.chain.poolIndex))
    return this.sellBase ?
      (this.knockoutTick + await gridSize >= await marketTick) :
      (this.knockoutTick - await gridSize <= await marketTick)
  }

  private async sendCmd (calldata: string, txArgs?: { value?: bigint }):
      Promise<TransactionResponse> {
      let cntx = await this.context
      if (txArgs === undefined) { txArgs = {} }
      await ensureChain(cntx)
      const gasEst = await cntx.dex.userCmd.estimateGas(KNOCKOUT_PATH, calldata, txArgs)
      Object.assign(txArgs, { gasLimit: gasEst + GAS_PADDING, chainId: cntx.chain.chainId })
      return cntx.dex.userCmd(KNOCKOUT_PATH, calldata, txArgs);
  }

  private maskSurplusFlags (opts?: DexKnockoutOpts): number {
    if (!opts || !opts.surplus) { return encodeSurplusArg(false) }
    else {
      return encodeSurplusArg(opts.surplus) }
  }

  private async msgVal (surplusFlags: number): Promise<bigint> {
    if (this.baseToken.tokenAddr !== ZeroAddress || !this.sellBase) {
      return BigInt(0)
    }

    const useSurp = decodeSurplusFlag(surplusFlags)[0]
    if (useSurp) {
        return new DexEthView(this.context).msgValOverSurplus(await this.qty)
    } else {
      return this.qty
    }
  }

  private tickRange (chain: ChainSpec): [number, number] {
    return tickRange(chain, this.knockoutTick, this.sellBase)
  }

  readonly baseToken: DexTokenView
  readonly quoteToken: DexTokenView
  readonly qty: Promise<bigint>
  readonly sellBase: boolean
  readonly qtyInBase: boolean
  readonly knockoutTick: number
  readonly context: Promise<DexContext>
}

export interface DexKnockoutOpts {
  surplus?: DexSurplusFlags
}

const KNOCKOUT_PATH = 7

async function calcSellQty (buyQty: Promise<bigint>, isQtyInBase: boolean, knockoutTick: number,
  context: Promise<DexContext>): Promise<bigint> {
  const sellQty = calcSellFloat(bigIntToFloat(await buyQty), isQtyInBase, knockoutTick, context)
  return sellQty.then(floatToBigInt)
}

async function calcSellFloat (buyQty: number, isQtyInBase: boolean, knockoutTick: number,
  context: Promise<DexContext>): Promise<number> {
  const [lowerTick, upperTick] = tickRange((await context).chain, knockoutTick, !isQtyInBase)
  const lowerPrice = Math.pow(1.0001, lowerTick)
  const upperPrice = Math.pow(1.0001, upperTick)

  return isQtyInBase ?
    baseTokenForQuoteConc(buyQty, lowerPrice, upperPrice) :
    quoteTokenForBaseConc(buyQty, lowerPrice, upperPrice)
}

function tickRange (chain: ChainSpec, knockoutTick: number, sellBase: boolean): [number, number] {
  return sellBase ?
      [knockoutTick, knockoutTick + chain.gridSize] :
      [knockoutTick - chain.gridSize, knockoutTick]
}
