import { describe, expect, it } from "vitest";
import {
  MAINNET_GAS_CEILING,
  MAINNET_MAX_FEE_WEI,
  ROBINHOOD_MAINNET,
  ROBINHOOD_MAINNET_CHAIN_ID,
  ROBINHOOD_TESTNET,
} from "../src/chain.js";
import { SETTLEMENT, MAINNET_DEPLOY_CONFIRM } from "../src/settlement.js";
import { VEYA_CONTRACT_ADDRESS, VEYA_PROTOCOL_CONTRACT_ADDRESS } from "../src/abi/index.js";

// Source of these values: deploy tx 0x20207430b768f2215e68a0f37739070599362047493acf1b90a2eba2b7653559
// (receipt contractAddress = 0x87dC...a674 on chain 4663, status 1), and eth_getCode non-empty at that
// address on a 4663 fork (16342 bytes). The testnet address has no code on 4663.
const MAINNET_VEYA = "0x87dC582eEA544A434a5C1e30Ca3d12c1e548a674";
const TESTNET_VEYA = "0x1a1Dc3c55550FCE9F70ef6cDEeF967c0b72a5d84";

describe("mainnet constants", () => {
  it("VEYA_CONTRACT_ADDRESS and VEYA_PROTOCOL_CONTRACT_ADDRESS are the mainnet Veya.sol", () => {
    expect(VEYA_CONTRACT_ADDRESS).toBe(MAINNET_VEYA);
    expect(VEYA_PROTOCOL_CONTRACT_ADDRESS).toBe(MAINNET_VEYA);
    expect(VEYA_CONTRACT_ADDRESS).not.toBe(TESTNET_VEYA);
  });
  it("mainnet profile", () => {
    expect(ROBINHOOD_MAINNET_CHAIN_ID).toBe(4663);
    expect(ROBINHOOD_MAINNET.chainId).toBe(4663);
    expect(ROBINHOOD_MAINNET.chainIdHex).toBe("0x1237");
    expect(ROBINHOOD_MAINNET.contractAddress).toBe(MAINNET_VEYA);
    expect(ROBINHOOD_MAINNET.rpcUrl).toBe("https://rpc.mainnet.chain.robinhood.com");
    expect(ROBINHOOD_MAINNET.nativeCurrency.symbol).toBe("ETH");
  });
  it("settlement points at mainnet and keeps the testnet address only as testnetContract", () => {
    expect(SETTLEMENT.chosenChainId).toBe(4663);
    expect(SETTLEMENT.contractAddress).toBe(MAINNET_VEYA);
    expect(SETTLEMENT.testnetContract).toBe(TESTNET_VEYA);
    expect(SETTLEMENT.settlementLive).toBe(true);
    expect(MAINNET_DEPLOY_CONFIRM).toBe("deploy-4663");
  });
  it("fee guards", () => {
    expect(MAINNET_MAX_FEE_WEI).toBe(10n ** 16n);
    expect(MAINNET_GAS_CEILING).toBe(300_000);
  });
  it("testnet profile is separate", () => {
    expect(ROBINHOOD_TESTNET.chainId).toBe(46630);
    expect(ROBINHOOD_TESTNET.contractAddress).toBe(TESTNET_VEYA);
  });
});
