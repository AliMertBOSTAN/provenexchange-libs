type ChainAddress = string;
type ChainId = string;

export const MIN_TICK = -665454;
export const MAX_TICK = 831818;
export const MAX_SQRT_PRICE: bigint = BigInt(
  "21267430153580247136652501917186561138") - BigInt(1);
export const MIN_SQRT_PRICE: bigint = BigInt("65538") - BigInt(1);
export const MAX_LIQ = BigInt(2) ** BigInt(128) - BigInt(1);


export interface ChainSpec {
  nodeUrl: string;
  poolIndex: number;
  addrs: {
    dex: ChainAddress;
    query: ChainAddress;
    impact: ChainAddress;
    router?: ChainAddress
    routerBypass?: ChainAddress
  }
  isTestNet: boolean;
  chainId: ChainId;
  gridSize: number;
  proxyPaths: {
    cold: number,
    liq: number,
    long: number,
    dfltColdSwap?: boolean
  }
  blockExplorer?: string;
  displayName: string;
}

const LOCAL_CHAIN: ChainSpec = {
  nodeUrl: "http://3.75.133.178:8545",
  addrs: {
    dex: "0xdFdE6B33f13de2CA1A75A6F7169f50541B14f75b",
    query: "0x38A70c040CA5F5439ad52d0e821063b0EC0B52b6",
    impact: "0x54B8d8E2455946f2A5B8982283f2359812e815ce",
  },
  poolIndex: 36000,
  isTestNet: true,
  chainId: "0x7a69",
  gridSize: 16,
  proxyPaths: {
    cold: 3,
    long: 4,
    liq: 2,
  },
  displayName: "Local Hardhat",
};

export const CHAIN_SPECS: { [chainId: string]: ChainSpec } = {
  "0x7A69": LOCAL_CHAIN,
  "local": LOCAL_CHAIN,
  '0x7a69': LOCAL_CHAIN,
  "hardhat": LOCAL_CHAIN,
  '31337': LOCAL_CHAIN,
  'localhost': LOCAL_CHAIN,
  'localhardhat': LOCAL_CHAIN,
  'localchain': LOCAL_CHAIN,
  'local hardhat': LOCAL_CHAIN,
  'hard hat': LOCAL_CHAIN,
  'hardhat local': LOCAL_CHAIN,
};
