/**
 * VEYA Post-Quantum SDK — Robinhood Chain
 *
 * TypeScript SDK for bounded agent infra: environments, sealed execution,
 * 2-of-3 validator consensus, and Veya.sol settlement on Robinhood Chain.
 * Commitments use BLAKE3. Identities use ML-DSA-44. Coordination sessions
 * use Kyber-768 KEM.
 */

export const SDK_NAME = "@veyanet/sdk";
export const SDK_VERSION = "1.2.13";

/** What this package is, in one object operators can log from doctor scripts. */
export const SDK_SURFACE = {
  name: SDK_NAME,
  version: SDK_VERSION,
  chain: "Robinhood Chain",
  chainId: 4663,
  contract: "Veya.sol",
  identity: "ML-DSA-44",
  kem: "Kyber-768",
  commitment: "BLAKE3-256",
  sealed: "AES-256-GCM",
  settlement: "mainnet",
} as const;

export { VeyaClient } from "./client/VeyaClient.js";
export { VeyaTiers, VeyaApiError, getTier, getTierTable, DEFAULT_API_URL, SDK_CLIENT_ID } from "./client/tiers.js";
export type { AccountTier, TierLimits, TierTable, TierTableEntry, TierId, VeyaApiOptions, MessageSigner } from "./client/tiers.js";
export { proveInput, canonicalJson, TX_HASH_RE } from "./proof.js";
export {
  SETTLEMENT,
  PHASE3_DECISION,
  MAINNET_DEPLOY_CONFIRM,
  receiptNetwork,
  receiptExplorer,
  assertReceiptChain,
  mainnetDeployAllowed,
  mainnetDeployPlan,
  mainnetFundingStatus,
  guestUseOnMainnetAllowed,
  assertRealEthSpend,
  mainnetIncident,
} from "./settlement.js";
export type { ReceiptNetwork, MainnetIncident } from "./settlement.js";
export type { ProveSource, ProveOptions, ProofResult } from "./proof.js";
export { sealDecision, resolveSealPayer, resolveSealDecisionIds, SEAL_DECISION_ENVIRONMENT_ID, SEAL_DECISION_AGENT_ID } from "./sealDecision.js";
export type {
  SealDecisionInput,
  SealDecisionOptions,
  SealDecisionResult,
  SealDecisionSuccess,
  SealDecisionRefusal,
} from "./sealDecision.js";
export type { VeyaClientConfig, ResolvedVeyaConfig } from "./config.js";
export { resolveConfig, describeConfig } from "./config.js";

export {
  ROBINHOOD_TESTNET,
  ROBINHOOD_TESTNET_CHAIN_ID,
  ROBINHOOD_TESTNET_FAUCET_URL,
  ROBINHOOD_MAINNET,
  ROBINHOOD_MAINNET_CHAIN_ID,
  MAINNET_MAX_FEE_WEI,
  MAINNET_GAS_CEILING,
  explorerTxUrl,
  explorerAddressUrl,
  explorerContractUrl,
  isRobinhoodTestnet,
  isRobinhoodMainnet,
  resolveNetworkName,
  assertMainnetFee,
  walletAddChainParams,
  defaultRobinhoodProfile,
  pingRpc,
} from "./chain.js";
export type { RobinhoodNetwork, VeyaNetworkName } from "./chain.js";

export { VEYA_ABI, VEYA_BYTECODE, VEYA_PROTOCOL_CONTRACT_ADDRESS, VEYA_CONTRACT_ADDRESS, abiFunctionNames, abiEventNames, abiErrorNames } from "./abi/index.js";

export * as pq from "./pq/index.js";
export * from "./sealed/index.js";
export * from "./compute/consensus.js";
export * from "./coordination/router.js";
export * from "./coordination/sessions.js";
export * from "./coordination/policyAgent.js";
export * from "./memory/nullifier.js";
export * from "./spending/limits.js";
export { EvmAnchor } from "./client/evm.js";
export { parseVeyaLogs, parseProofFromTransaction } from "./client/receipts.js";
export { VeyaAgentControl, VeyaPermissions, VeyaTasks, VeyaActivity, isOnChain } from "./client/agentControl.js";
export { VeyaStats, getStats } from "./client/stats.js";
export type { VeyaProgressStats, StatFigure, StatSource, StatsNetworkName, StatsDailyPoint, CallWindows } from "./client/stats.js";
export type {
  Grant,
  GrantStatus,
  GrantRequest,
  TypedDataPayload,
  TypedDataSigner,
  TxSender,
  WalletTx,
  EmergencyStopResult,
  OnChainEvidence,
  ActivityReceipt,
  TaskQuote,
  MetaMaskPermissionRequest,
  MetaMaskPermissionPrepared,
  AllowanceRequest,
  AllowancePrepared,
  Eip1193Provider,
} from "./client/agentControl.js";
export type { ParsedVeyaProof } from "./client/receipts.js";
export * from "./program/instructions.js";
export {
  VeyaSdkError,
  isVeyaSdkError,
  fromAnchorRevert,
  isUnfundedPayerError,
  NO_TESTNET_TOKENS,
  NO_MAINNET_FUNDS,
  noFundsMessage,
  VEYA_ERROR_CODES,
  VEYA_REVERT_SELECTORS,
} from "./errors/veya-error.js";
export type { VeyaErrorCode } from "./errors/veya-error.js";
export { uuidStringToBytes, uuidBytesToString, randomUuidBytes } from "./encoding/uuid.js";
export { setLogSink, resetLogSink, stderrJsonSink } from "./observability/log.js";
