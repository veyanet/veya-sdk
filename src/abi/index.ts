/**
 * Veya.sol ABI as compiled for Robinhood Chain.
 *
 * Inlined here so @veyanet/sdk does not depend on the Anchor monorepo's
 * @veyanet/program package. Keep this file in lockstep with
 * Vendored ABI for Veya.sol (Robinhood Chain). Keep `Veya.json` in lockstep with the
 * deployed contract; this package does not import Solidity from another repo folder.
 */

import type { InterfaceAbi } from "ethers";
import artifact from "./Veya.json" with { type: "json" };

export const VEYA_ABI = artifact.abi as InterfaceAbi;
export const VEYA_BYTECODE = artifact.bytecode as string;
/** Veya.sol on Robinhood Chain mainnet (4663). Same value as ROBINHOOD_MAINNET.contractAddress. */
export const VEYA_PROTOCOL_CONTRACT_ADDRESS =
  "0x87dC582eEA544A434a5C1e30Ca3d12c1e548a674";
export const VEYA_CONTRACT_ADDRESS = VEYA_PROTOCOL_CONTRACT_ADDRESS;

export function abiFunctionNames(): string[] {
  return (VEYA_ABI as Array<{ type?: string; name?: string }>)
    .filter((e) => e.type === "function" && e.name)
    .map((e) => e.name as string)
    .sort();
}

export function abiEventNames(): string[] {
  return (VEYA_ABI as Array<{ type?: string; name?: string }>)
    .filter((e) => e.type === "event" && e.name)
    .map((e) => e.name as string)
    .sort();
}

export function abiErrorNames(): string[] {
  return (VEYA_ABI as Array<{ type?: string; name?: string }>)
    .filter((e) => e.type === "error" && e.name)
    .map((e) => e.name as string)
    .sort();
}
