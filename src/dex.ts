import { Signer, TransactionResponse, ZeroAddress } from 'ethers';
import { ConnectArg, DexContext, connectDex } from './context';
import { DexKnockoutHandle } from './knockout';
import { DexPoolView } from './pool';
import { DexPositionView } from './position';
import { DexSlotReader } from './slots';
import { DexSwapPlan, DexSwapPlanOpts } from './swap';
import { DexTokenView, TokenQty } from './tokens';
import { TempestStrategy, TempestVault } from './vaults/tempest';

/* This is the main entry point for the Dex SDK. It provides a high-level interface
 * for interacting with DexSwap smart contracts in an ergonomic way. */
export class DexEnv {
    constructor (conn: ConnectArg, signer?: Signer) {
        this.context = connectDex(conn, signer)
        this.tokens = new TokenRepo(this.context)
    }

    /* Generates a prefix object for a swap with a fixed buy quantity.
     * Example of generating a swap plan for buying 100 USDC by swapping DAI:
     *    dexEnv.buy(USDC, 100).with(DAI)
     *
     * @param token The address of the token to buy.
     * @param qty The fixed quantity of the token to buy. */
    buy (token: string, qty: TokenQty): BuyPrefix {
        return new BuyPrefix(token, qty, this.tokens, this.context)
    }

    /* Generates a prefix object for a swap with a fixed buy quantity of native ETH.
     * Example of generating a swap plan for buying 100 USDC by swapping DAI:
     *    dexEnv.buyEth(100).with(DAI)
     *
     * @param qty The fixed quantity of native ETH to buy. */
    buyEth (qty: TokenQty): BuyPrefix {
        return new BuyPrefix(ZeroAddress, qty, this.tokens, this.context)
    }

    /* Generates a prefix object for a swap with a fixed sell quantity.
     * Example of generating a swap plan for selling 100 USDC to swap into DAI:
     *    dexEnv.sell(USDC, 100).for(DAI)
     *
     * @param token The address of the token to sell.
     * @param qty The fixed quantity of the token to sell. */
    sell (token: string, qty: TokenQty): SellPrefix {
        return new SellPrefix(token, qty, this.tokens, this.context)
    }

    /* Generates a prefix object for a swap with a fixed sell quantity of native ETH.
     * Example of generating a swap plan for selling 100 native ETH to swap into DAI:
     *    dexEnv.sellEth(100).for(DAI)
     *
     * @param qty The fixed quantity of native ETH to sell. */
    sellEth (qty: TokenQty): SellPrefix {
        return new SellPrefix(ZeroAddress, qty, this.tokens, this.context)
    }

    /* Returns a view of the canonical pool for the underlying token pair. For example the
     * below would return pool view for WBTC/USDC with WBTC as the quote side token:
     *        dexEnv.pool(WBTC, USDC)
     *
     * @param tokenQuote The address of the token to use as the quote token in the
     *                   view. Note the quote or base side only matters for display price
     *                   purposes.
     * @param tokenBase The address of the token to use as the base token in the view. */
    pool (tokenQuote: string, tokenBase: string): DexPoolView {
        const viewA = this.tokens.materialize(tokenQuote)
        const viewB = this.tokens.materialize(tokenBase)
        return new DexPoolView(viewA, viewB, this.context)
    }

    /* Returns a view of the canonical pool for the token pair against native ETH. For example
     * the below woudl return a pool view for MKR/ETH with MKR priced in ETH for display purposes
     *       dexEnv.poolEth(MKR) */
    poolEth (token: string): DexPoolView {
        return this.pool(token, ZeroAddress)
    }

    /* Returns a view of the canonical pool for the token pair against native ETH, but ETH is
     * priced in terms of the token. Usually the convention when ETH is paired against stablecoins
     * or paired against Bitcoin. For example the below would return a pool view for ETH/USDC
     *       dexEnv.poolEthQuote(USDC) */
    poolEthQuote (token: string): DexPoolView {
        return this.pool(ZeroAddress, token)
    }

    /* Returns a position view for a single user on the canonical pool for a single pair. */
    positions (tokenQuote: string, tokenBase: string, owner: string): DexPositionView {
        return new DexPositionView(this.tokens.materialize(tokenQuote),
            this.tokens.materialize(tokenBase), owner, this.context)
    }

    /* Returns a tokenView for a single token
     * @param token The address of the specifc token. */
    token (token: string): DexTokenView {
        return this.tokens.materialize(token)
    }

    /* Returns a tokenView for native ETH. */
    tokenEth(): DexTokenView {
        return this.tokens.materialize(ZeroAddress)
    }

    async approveBypassRouter(): Promise<TransactionResponse | undefined> {
        return this.tokenEth().approveBypassRouter()
    }

    tempestVault (vaultAddr: string, token1Addr: string, strategy: TempestStrategy): TempestVault {
        let vaultView = this.tokens.materialize(vaultAddr)
        let token1View = this.tokens.materialize(token1Addr)
        return new TempestVault(vaultView, token1View, strategy, this.context)
    }

    slotReader(): DexSlotReader {
        return new DexSlotReader(this.context)
    }

    readonly context: Promise<DexContext>
    tokens: TokenRepo
}

class BuyPrefix {
    constructor (token: string, qty: TokenQty, repo: TokenRepo, context: Promise<DexContext>) {
        this.token = token
        this.qty = qty
        this.context = context
        this.repo = repo
    }

    with (token: string, args?: DexSwapPlanOpts): DexSwapPlan {
        return new DexSwapPlan(this.repo.materialize(token),
            this.repo.materialize(this.token), this.qty, true, this.context, args)
    }

    withEth (args?: DexSwapPlanOpts): DexSwapPlan {
        return this.with(ZeroAddress, args)
    }

    atLimit (token: string, tick: number): DexKnockoutHandle {
        return new DexKnockoutHandle(this.repo.materialize(token),
            this.repo.materialize(this.token), this.qty, false, tick, this.context)
    }

    readonly token: string
    readonly qty: TokenQty
    readonly context: Promise<DexContext>
    repo: TokenRepo
}

class SellPrefix {
    constructor (token: string, qty: TokenQty, repo: TokenRepo, context: Promise<DexContext>) {
        this.token = token
        this.qty = qty
        this.context = context
        this.repo = repo
    }

    for (token: string, args?: DexSwapPlanOpts): DexSwapPlan {
        return new DexSwapPlan(this.repo.materialize(this.token),
            this.repo.materialize(token), this.qty, false, this.context, args)

    }
    forEth (args?: DexSwapPlanOpts): DexSwapPlan {
        return this.for(ZeroAddress, args)
    }

    atLimit (token: string, tick: number): DexKnockoutHandle {
        return new DexKnockoutHandle(this.repo.materialize(this.token),
            this.repo.materialize(token), this.qty, true, tick, this.context)
    }

    readonly token: string
    readonly qty: TokenQty
    readonly context: Promise<DexContext>
    repo: TokenRepo

}


/* Use this to cache the construction of DexTokenView objects across DexEnv lifetime.
 * Because token view construction makes on-chain calls to get token metadata, doing this
 * drastically reduces the number of RPC calls. */
class TokenRepo {
    constructor (context: Promise<DexContext>) {
        this.tokenViews = new Map<string, DexTokenView>()
        this.context = context
    }

    /* Either generates or loads a previously cached token view object.
     * @param tokenAddr The Ethereum address of the token contract. */
    materialize (tokenAddr: string): DexTokenView {
        tokenAddr = tokenAddr.toLowerCase()
        let tokenView = this.tokenViews.get(tokenAddr)
        if (!tokenView) {
            tokenView = new DexTokenView(this.context, tokenAddr)
            this.tokenViews.set(tokenAddr, tokenView)
        }
        return tokenView
    }

    tokenViews: Map<string, DexTokenView>
    context: Promise<DexContext>
}
