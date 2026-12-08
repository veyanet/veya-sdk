<div align="center">
  <img src="./assets/logo.png" width="640" alt="VEYA SDK (@veyanet/sdk)" />

  # VEYA TypeScript SDK

  **The official TypeScript client for Veya, the trust layer for AI agents that touch money: allow, limit, block, and prove with receipts on Robinhood Chain.**

  [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
  [![NPM Version](https://img.shields.io/badge/@veyanet/sdk-1.3.1-cb3837.svg?style=flat-edge)](https://www.npmjs.com/package/@veyanet/sdk)
  [![Node Version](https://img.shields.io/badge/Node-%3E%3D20-green.svg?style=flat-edge)](https://nodejs.org)
  [![TypeScript](https://img.shields.io/badge/TypeScript-Strict-blue?style=flat-edge)](https://www.typescriptlang.org/)

  **[Official Website](https://veyanet.tech)** • **[X (Twitter)](https://x.com/withveya)** • **[Documentation Index](./docs/README.md)** • **[Network Specifications](./docs/NETWORK_PIN.md)** • **[Security Policy](./SECURITY.md)**

</div>

---

## 💡 Information: What is VEYA?

**Veya is the trust layer for AI agents that touch money.** Agents act for you, and Veya makes sure they only do what you allowed: **allow** the payees and tools you pick, **limit** spend per day or week, **block** anything outside the rules, and **prove** every step with a receipt on Robinhood Chain. Veya is non-custodial: funds stay in your own wallet under limited, revocable permissions (MetaMask Delegation Framework).

| Status | What |
|---|---|
| ✅ Live in 1.3.0 (npm) | Post-quantum identity, BLAKE3 commitments, 2-of-3 consensus, sealed execution, `Veya.sol` anchoring on Mainnet, `proveInput`, `sealDecision`, `$VEYA` tier reads |
| ✅ Live in 1.3.0 (npm) | `VeyaAgentControl` (wallet permissions, priced tasks, receipts timeline), `VeyaStats` / `getStats()` (public progress numbers) |
| ✅ Live on Mainnet (8 Dec 2026) | Wallet permissions on Robinhood Chain mainnet: an agent spends from your own wallet under a permission you grant (cap per day or week, allowed payees, end date, max uses). You can pause, resume or revoke it, and revoke is a transaction from your own wallet. Veya's spending key pays the gas for each spend. |
| 🗺 Later | Gas sponsorship for your own wallet transactions, KMS/HSM storage for the spending key, optional plug-ins, FHE (Phase 4) |

The **VEYA Protocol** is a cryptographically shielded execution layer engineered for post-quantum resilient autonomous agent fleets on **Robinhood Chain**. Traditional LLM agent frameworks suffer from severe structural vulnerabilities: because agents require private execution contexts-such as API integration credentials, proprietary system prompts, treasury authority, and policy rules-running them in standard host runtimes exposes sensitive state in plaintext to host operators, database administrators, and network intermediaries.

VEYA solves this security gap by establishing client-side cryptographic boundaries and post-quantum attestation primitives. Sensitive agent workloads are protected through local post-quantum key generation (**ML-DSA-44**), quantum-resistant session negotiation (**Kyber-768**), high-throughput cryptographic digests (**BLAKE3-256**), sealed execution with **AES-256-GCM** (software sealed-node), and **2-of-3 multi-node consensus**.

### The VEYA SDK

The `@veyanet/sdk` is the canonical, type-safe developer interface designed to initialize, authenticate, and manage bounded agent workloads under VEYA's cryptographic boundaries. The SDK operates as an in-process gatekeeper, executing key derivation, state hashing, and signature verification before any transaction payload or commitment digest is dispatched to the VEYA API or anchored on-chain.

By integrating `@veyanet/sdk` into your agentic runtime, you enable the following core capabilities:
*   **Post-Quantum Identity & Transport**: Generate FIPS 204 ML-DSA-44 keypairs locally and establish FIPS 203 Kyber-768 session keys for quantum-resistant data exchange.
*   **High-Speed BLAKE3-256 Digesting**: Compute deterministic 32-byte cryptographic commitments for execution payloads, agent memories, and pubkey fingerprints.
*   **Distributed 2-of-3 Consensus**: Orchestrate tasks across separate, cryptographically attested validator nodes to verify execution outputs before committing state transitions.
*   **Sealed Execution (AES-256-GCM)**: Execute confidential tasks within a software sealed-node using AES-256-GCM authenticated encryption and BLAKE3 ciphertext commitments with fail-closed isolation.
*   **On-Chain Attestation & Policy Settlement**: Submit tamper-evident execution commitments, spending limits (in wei), and tool permissions to the protocol contract via `EvmAnchor`.
*   **One proof entry**: `proveInput` takes text, canonical JSON, or a receipt hash. A receipt with a `Veya.sol` log returns the explorer link. A hash with no VEYA log is a refusal. Without anchor, the result is the digest and `anchored` is false, and no transaction is sent. Anchor writes one `storeCommitment` only when a funded payer key and an existing environment id are both present, then reads that transaction back. Anchor without a payer key is a refusal and sends nothing. See [docs/sdk/proof.md](./docs/sdk/proof.md).
*   **One sealed decision**: `sealDecision` takes an evidence id and a decision object. The sealed runtime runs first. If it does not answer, the result is `SEALED_UNREACHABLE` and nothing is sent. If it answers, a 2-of-3 ML-DSA quorum follows. `attestExecution` is sent when `payerPrivateKey` is passed, or when the seal-decision host-signer switch is on. See [docs/sdk/seal-decision.md](./docs/sdk/seal-decision.md).

---

## 📖 Table of Contents

1. [Architectural Design Philosophy](#-architectural-design-philosophy)
2. [High-Level SDK Data Flow](#-high-level-sdk-data-flow)
3. [Installation & Requirements](#-installation--environmental-requirements)
4. [Client Configuration & Initialization](#-client-configuration--initialization)
5. [Core Modules Overview](#-core-modules-overview)
    * [Post-Quantum Identity & Hashing](#1-post-quantum-identity--hashing)
    * [Distributed 2-of-3 Consensus](#2-distributed-2-of-3-consensus)
    * [Sealed Execution (AES-256-GCM)](#3-sealed-execution-aes-256-gcm)
    * [On-Chain Attestation & EVM Anchoring](#4-on-chain-attestation--evm-anchoring)
    * [$VEYA Account Tiers (API limits)](#5-veya-account-tiers-api-limits)
    * [Wallet permissions, tasks & activity](#6-wallet-permissions-tasks--activity-agent-control)
    * [Progress numbers (`/v1/stats`)](#7-progress-numbers-v1stats)
6. [Comprehensive Quickstart Script](#-comprehensive-quickstart-script)
7. [Advanced Cryptography Implementation](#-advanced-cryptography-implementation)
8. [Error Handling & Reliability](#-error-handling--reliability)
9. [Operator Diagnostics & CLI Tools](#-operator-diagnostics--cli-tools)
10. [Documentation Directory Index](#-documentation-directory-index)
11. [Frequently Asked Questions (FAQ)](#-frequently-asked-questions-faq)
12. [Contributing & Security Guidelines](#-contributing--security-guidelines)
13. [License](#-license)

---

## 🛡️ Architectural Design Philosophy

The design of `@veyanet/sdk` is governed by the paradigm of **Client-Side Inversion of Control (IoC)**. In standard service architectures, security is treated as a server-side responsibility where raw payloads are transmitted over TLS and processed in plaintext on the host. VEYA inverts this model: external host environments and network gateways are treated as untrusted layers. The SDK functions as a local cryptographic engine that executes all sanitization, key derivation, state hashing, and post-quantum signing operations within the user's local process boundary *before* network serialization and dispatch.

This core philosophy is implemented through three primary architectural pillars:

### 1. Post-Quantum Identity & Lattice-Based Signatures
Every agent and validator within the VEYA ecosystem maintains an **ML-DSA-44** (Module-Lattice-Based Digital Signature Algorithm, FIPS 204) identity. The SDK generates 1,312-byte public keys and computes 32-byte BLAKE3 public key fingerprints locally. Execution attestations sign 32-byte BLAKE3 digests rather than raw JSON payloads, providing quantum resilience against harvest-now-decrypt-later attacks.

### 2. Double-Ended Tamper-Evident State Verification
Rather than relying on remote database logs to guarantee state integrity, the SDK establishes a strict client-side verification loop. When storing memory states or context tables, the SDK computes a local **BLAKE3-256** cryptographic checksum. The VEYA API acts as a content-addressed storage ledger, storing only 64-character hexadecimal digests. Upon state retrieval, the SDK re-computes the digest of the returned payload locally and asserts its strict equality against the anchored hash, halting execution instantly if mid-flight manipulation occurs.

### 3. Multi-Node Quorum & Fail-Closed Isolation
For high-integrity execution, VEYA routes workloads to a distributed 3-node validator fleet requiring a **2-of-3 quorum**. Each node executes the task on its own, cryptographically signs the output hash using its ML-DSA identity, and returns the attestation to the SDK. If the sealed node or validator fleet is unavailable, the SDK fails closed, preventing unverified or unencrypted state execution.

---

## ⚡ High-Level SDK Data Flow

The following diagram illustrates how `@veyanet/sdk` manages cryptographic boundaries, validator quorum, sealed execution, and on-chain protocol settlement:

```mermaid
flowchart TB
    subgraph ClientSpace["Client-Side Execution (Local Node.js Environment)"]
        PQGen["ML-DSA-44 Keygen (FIPS 204)"]
        KyberGen["Kyber-768 Session (FIPS 203)"]
        BLAKE3Engine["BLAKE3-256 Digesting"]
        StateDigest["32-Byte Execution Digest"]
        
        SDK["@veyanet/sdk (VeyaClient / EvmAnchor)"]
    end

    subgraph APIBoundary["VEYA Network Gateway (https://api.veyanet.tech)"]
        Gateway["API Router & Rate Limiter"]
        PolicyCheck{"Policy & Spend Checker"}
        StateDB[("Content-Addressed Digest Registry")]
    end

    subgraph ComputeBoundary["Distributed Fleet & Enclave Runtimes"]
        ValidatorFleet["Validator Node Fleet\n2-of-3 Quorum Threshold"]
        SealedNode["Sealed Node\nAES-256-GCM Engine"]
        ConsensusEngine["Consensus Engine\nML-DSA Signature Check"]
    end

    subgraph Blockchain["Protocol Settlement Layer (Robinhood Chain)"]
        EvmAnchor["EvmAnchor Client"]
        ProtocolContract[("Veya.sol Protocol Contract\n(Commitments, Spending Limits, Memory Nullifiers)")]
    end

    %% Cryptographic Setup
    PQGen --> StateDigest
    KyberGen --> StateDigest
    BLAKE3Engine --> StateDigest

    %% SDK Dispatch
    StateDigest --> SDK
    
    %% API Requests
    SDK -->|"POST /execute (BLAKE3 Digest)"| Gateway
    Gateway --> PolicyCheck
    PolicyCheck -->|"Store Digest Only"| StateDB

    %% Compute Execution
    PolicyCheck -->|"Quorum Task"| ValidatorFleet
    PolicyCheck -->|"Protected Task"| SealedNode
    ValidatorFleet --> ConsensusEngine
    SealedNode --> ConsensusEngine

    %% Settlement
    ConsensusEngine -->|"Attestation Proof"| SDK
    SDK -->|"storeCommitment / registerEnvironment"| EvmAnchor
    EvmAnchor -->|"Mined Transaction Receipt"| ProtocolContract
```

---

## 📦 Installation & Environmental Requirements

### Runtime Compatibility & Prerequisites
The `@veyanet/sdk` is engineered to leverage modern Web Cryptography and native JavaScript interfaces directly without requiring heavy native compilation bindings:

*   **Node.js Runtime**: Version **20.0.0** or higher (`engines.node >= 20`). Built for ESM and CommonJS modules via `tsup`.
*   **TypeScript**: Version **5.0** or higher targeting `ES2022` or `ESNext`.
*   **Web Cryptography API**: Native support via `globalThis.crypto`.

### Package Installation
Install `@veyanet/sdk` into your project using npm:

```bash
npm install @veyanet/sdk
```

Subpath `@veyanet/sdk/pq` is also available if you only require post-quantum primitives (BLAKE3, ML-DSA-44, Kyber-768) without loading the full client surface:

```typescript
import { VeyaClient, EvmAnchor } from "@veyanet/sdk";
import * as pq from "@veyanet/sdk/pq";
```

---

## 🔑 Client Configuration & Initialization

The `VeyaClient` class provides zero-configuration initialization with sensible production defaults, while supporting constructor overrides and process environment variable fallbacks.

### Configuration Resolution Cascade
Configuration parameters resolve in strict precedence order: constructor options first, process environment variables second, and default network constants third:

```typescript
import { VeyaClient } from "@veyanet/sdk";

// 1. Zero-Config Instantiation (Uses production network defaults)
const client = new VeyaClient();

// 2. Custom Instantiation with Payer Private Key & Custom Node Fleet
const clientWithFleet = new VeyaClient({
  payerPrivateKey: process.env.VEYA_MAINNET_RELAYER_PRIVATE_KEY,
  validatorNodes: [
    "<validator-1-url>",
    "<validator-2-url>",
    "<validator-3-url>",
  ],
  sealedNodeUrl: "<sealed-node-url>",
});
```

### Environment Variables Reference

The default profile is **Mainnet**. `network: "testnet"` or `ROBINHOOD_NETWORK=testnet` selects **Testnet**. Addresses and RPC URLs are in [docs/NETWORK_PIN.md](./docs/NETWORK_PIN.md).

| Variable Name | Description | Default / Fallback |
|---------------|-------------|--------------------|
| `ROBINHOOD_NETWORK` | Profile | Mainnet. `testnet` selects Testnet |
| `ROBINHOOD_MAINNET_RPC_URL` | Mainnet JSON-RPC | Public Mainnet RPC |
| `ROBINHOOD_RPC_URL` | Testnet JSON-RPC (used when `ROBINHOOD_NETWORK=testnet`) | Public Testnet RPC |
| `VEYA_MAINNET_RELAYER_PRIVATE_KEY` | Mainnet payer | unset (read-only until set) |
| `VEYA_DEPLOYER_PRIVATE_KEY` | Testnet payer | unset (read-only until set) |
| `VEYA_VALIDATOR_NODES` | Comma-separated validator URLs | `<validator-1-url>,<validator-2-url>,<validator-3-url>` |
| `VEYA_SEALED_NODE_URL` | Sealed Node Service URL | `<sealed-node-url>` |

---

## 🧩 Core Modules Overview

The `@veyanet/sdk` is architected into focused, logically isolated modules reflecting VEYA's cryptographic and execution hierarchies. Each module provides strict typing and deterministic error boundaries.

### 1. Post-Quantum Identity & Hashing
Generate post-quantum keypairs, create Kyber-768 session keys, and compute BLAKE3-256 digests.

```typescript
import { VeyaClient, pq } from "@veyanet/sdk";

const client = new VeyaClient();

// Generate an ML-DSA-44 Keypair (FIPS 204)
const { publicKey, privateKey } = await client.pqKeygen();

// Compute 32-byte BLAKE3 Pubkey Fingerprint
const pubkeyHash = await pq.publicKeyHashBlake3(publicKey);
console.log("BLAKE3 Pubkey Fingerprint:", pubkeyHash);

// Sign & Verify a 32-byte Digest
const digest = await pq.hashBlake3Bytes("payload content");
const signature = await pq.signPQ(digest, privateKey);
const isValid = await pq.verifyPQ(signature, digest, publicKey);
console.log("ML-DSA-44 Signature Valid:", isValid);
```

### 2. Distributed 2-of-3 Consensus
Distribute execution tasks across validator nodes and verify that a 2-of-3 quorum reaches cryptographic hash agreement.

```typescript
import { VeyaClient } from "@veyanet/sdk";

const client = new VeyaClient();

const result = await client.runConsensus("task-8819", {
  action: "evaluate_policy",
  parameters: { threshold: 500 },
});

console.log("Agreed Hash:", result.agreed_blake3_hash);
console.log("Consensus Reached:", result.consensus_reached); // true if >= 2 nodes agree
```

### 3. Sealed Execution (AES-256-GCM)
Execute encrypted, high-privacy workloads within a sealed node using AES-256-GCM authenticated encryption and BLAKE3 ciphertext commitments.

```typescript
import { randomBytes } from "node:crypto";
import { VeyaClient } from "@veyanet/sdk";

const client = new VeyaClient();

const sealedResult = await client.protectedExecute({
  environmentId: "env-uuid-16bytes",
  agentId: "agent-uuid-16bytes",
  eventType: "secure_compute",
  payload: { confidentialData: "confidential_value" },
  sessionEntropy: randomBytes(32),
});

console.log("Output BLAKE3 Hash:", sealedResult.output_blake3_hash);
console.log("Sealed Ciphertext Commitment:", sealedResult.sealed.blake3_commitment);
```

### 4. On-Chain Attestation & EVM Anchoring
Submit commitments, register environments, set spending limits (in wei), and flag memory nullifiers directly on the protocol contract using `EvmAnchor`.

```typescript
import { VeyaClient } from "@veyanet/sdk";

const client = new VeyaClient({
  payerPrivateKey: process.env.VEYA_MAINNET_RELAYER_PRIVATE_KEY,
});

// Access EvmAnchor instance
const evm = client.evm!;

// Register ML-DSA identity on-chain and store initial commitment
const { environmentTx, memoTx, explorer } = await client.registerPqOnchain(1);

console.log("Environment Tx:", explorer.environment);
console.log("Commitment Tx:", explorer.memo);
```

### 5. $VEYA Account Tiers (API limits)
The hosted API (`https://api.veyanet.tech`) reads the $VEYA held by your sign-in wallet plus up to 3 linked wallets on Robinhood Chain mainnet, sums it, and sets the limits of every authenticated call from that tier. `VeyaTiers` reads your tier and the tier table, and links wallets with a signature (no transaction, no gas).

| Tier | Whole $VEYA held (summed) | Daily actions | Daily receipts | Receipt history | API rate per minute |
|------|---------------------------|---------------|----------------|-----------------|---------------------|
| Base | under 1,000,000 | 2,000 | 100 | 90 days | 1x (dev key 120, live key 600) |
| Holder | 1,000,000 | 5,000 | 250 | 365 days | 1.5x (180 / 900) |
| Builder | 5,000,000 | 10,000 | 500 | full | 2x (240 / 1,200) |
| Core | 10,000,000 | 25,000 | 1,000 | full | 4x (480 / 2,400) |

These are the server defaults; the API is the source of truth, so read them with `getTierTable()` rather than hard-coding them.

```typescript
import { VeyaTiers, VeyaApiError } from "@veyanet/sdk";

const tiers = new VeyaTiers({ apiKey: process.env.VEYA_API_KEY });

const table = await tiers.getTierTable();          // no key needed
const me = await tiers.getTier();                  // tier, limits, today's use
console.log(me.tier.name, me.balance, me.limits.dailyActions, me.today.actions.used);

// Link another wallet you control (counts toward the sum, max 3 linked)
await tiers.linkWalletWithSigner(otherWallet);     // any signer with getAddress + signMessage

try {
  await tiers.getTier();
} catch (e) {
  if (e instanceof VeyaApiError && e.code === "DAILY_LIMIT") console.log(e.tier, e.retryAfterSeconds);
}
```

Source: [src/client/tiers.ts](./src/client/tiers.ts).

### 6. Wallet permissions, tasks & activity (agent control)

`VeyaAgentControl` talks to the VEYA API for three things: spending permissions an agent can use from **your own wallet**, priced tasks you approve before anything is spent, and one receipts timeline. Veya is non-custodial. It never asks for a private key and never holds funds. Anything that gives or removes spending power is signed or sent by your wallet, through a signer you pass in.

```ts
import { VeyaAgentControl } from "@veyanet/sdk";

const veya = new VeyaAgentControl({ apiKey: process.env.VEYA_API_KEY! });

// 1. Permission: Veya prepares it, YOUR wallet approves it (MetaMask Advanced Permissions, MetaMask 13.23+).
//    The daily limit and end date are enforced on Robinhood Chain. Other wallets: grantWithAllowance(req, wallet).
const { grant } = await veya.permissions.grantWithMetaMask(
  { agentId: "research-bot", periodAmount: "200000000000000", periodSec: 86_400,
    targets: [payee], expiresAt: Math.floor(Date.now() / 1000) + 30 * 86_400, maxUses: 10 },
  window.ethereum, // any EIP-1193 provider
);

// 2. Task: exact price first, your wallet approves, then it runs. Charges at most the quote.
const { quote } = await veya.tasks.quote("What is Robinhood Chain?");
await veya.tasks.approveWithSigner(quote.id, signer, grant.id); // pay from this permission
const { result } = await veya.tasks.run(quote.id);               // Idempotency-Key added for you

// 3. Pause (Veya-side, reversible) or stop everything: one revoke transaction from your wallet.
await veya.permissions.pause(grant.id);
await veya.permissions.stopEverything({ sendTransaction: (tx) => walletClient.sendTransaction({ ...tx, account, chain }) });

// 4. Receipts: each one says whether a transaction backs it.
const { receipts } = await veya.activity.receipts({ limit: 50 });
receipts.forEach((r) => console.log(r.action, r.evidence)); // "on_chain" (with explorer links) or "recorded_by_veya"
```

* **On chain vs recorded by Veya.** `evidence: "on_chain"` means a public transaction backs the step (payment, upgrade, revoke or anchored fingerprint), with `onChain[]` explorer links. `"recorded_by_veya"` means it is Veya's own record and not on chain. `isOnChain(r)` checks this for you.
* **Pause is not revoke.** `pause()` stops Veya from using a permission. Only an on-chain revoke (`revokeWithWallet`, `stopEverything`) removes it for everyone, and `revokedOnChain` is true only after the chain confirms.
* **Refusals are receipts too.** A spend over the limit, to an unlisted payee, or after a pause/revoke throws `VeyaApiError` (`OVER_CAP`, `PAUSED`, `REVOKED`, …) and `err.body.receiptId` points to the refusal receipt.

More: [docs/sdk/agent-control.md](./docs/sdk/agent-control.md).

### 7. Progress numbers (`/v1/stats`)

Public numbers, no key: agents, wallet permissions, receipts, allowed vs blocked, approvals, payments and ETH volume under permissions, unique wallets and API/SDK/MCP calls, with a 30-day daily series. One network per reply. Every figure carries `source` (`"on_chain"`, `"read_from_chain"` or `"recorded_by_veya"`), `network` and `asOf`. Zero is 0, and dev/test rows are left out (`notCounted`).

```ts
import { getStats } from "@veyanet/sdk";

const s = await getStats({ network: "testnet" });
const paid = s.totals.payments.volumeEth;           // { value: "0.000001882", source: "on_chain", network: "testnet", asOf }
console.log(`${paid.value} ETH paid under permissions (${paid.source}, ${s.network.label}, as of ${paid.asOf})`);
```

Quote a figure with its source and network. Never call a `recorded_by_veya` figure on-chain, and never add testnet to mainnet. Definitions: [docs/sdk/stats.md](./docs/sdk/stats.md).

---

## 🚀 Comprehensive Quickstart Script

Below is a complete, runnable TypeScript script demonstrating end-to-end post-quantum key generation, BLAKE3 digesting, consensus, and on-chain anchoring.

The first line loads `.env` with `dotenv`, which this package does not install. Install both first:

```bash
npm install @veyanet/sdk dotenv
```

```typescript
import "dotenv/config";
import { VeyaClient, pq, isRobinhoodTestnet } from "@veyanet/sdk";

async function runQuickstart() {
  console.log("🚀 Initializing VEYA SDK...");

  // 1. Construct Client
  const client = new VeyaClient({
    payerPrivateKey: process.env.VEYA_DEPLOYER_PRIVATE_KEY,
  });

  // 2. Post-Quantum Key Generation & Hashing
  console.log("🔒 Generating ML-DSA-44 Post-Quantum Keypair...");
  const { publicKey, privateKey } = await client.pqKeygen();
  const pubkeyHash = await pq.publicKeyHashBlake3(publicKey);
  console.log(`✅ Pubkey Fingerprint (BLAKE3-256): ${pubkeyHash}`);

  // 3. BLAKE3 Commitment Digest
  const rawPayload = JSON.stringify({ action: "rebalance_treasury", maxWei: "1000000000000000000" });
  const digestHex = await client.hashBlake3(rawPayload);
  console.log(`✅ Payload Commitment Digest: ${digestHex}`);

  // 4. On-Chain Registration & Settlement (If Key Provided)
  if (client.evm) {
    console.log("⛓️ Submitting ML-DSA Identity & Commitment On-Chain...");
    try {
      const { environmentTx, memoTx, explorer } = await client.registerPqOnchain(1);
      console.log(`✅ Environment Registered: ${explorer.environment}`);
      console.log(`✅ Commitment Anchored: ${explorer.memo}`);
    } catch (err) {
      console.error("❌ On-chain settlement error:", err);
    }
  } else {
    console.log("ℹ️ Skipping on-chain write (VEYA_DEPLOYER_PRIVATE_KEY not set).");
  }

  console.log("🎉 Quickstart Execution Completed Successfully!");
}

runQuickstart();
```

---

## 🔒 Advanced Cryptography Implementation

The `@veyanet/sdk` abstracts complex cryptographic operations to guarantee client-side BLAKE3 digests and ML-DSA signatures and quantum resilience:

### 1. ML-DSA-44 Post-Quantum Identity (FIPS 204)
*   **Algorithm**: Module-Lattice-Based Digital Signature Algorithm (ML-DSA-44).
*   **Key Sizes**: Public Key: 1,312 bytes. Secret Key: 2,560 bytes.
*   **Signature Size**: Maximum 2,420 bytes (`MAX_MLDSA_SIG_LEN` = 4,627 bytes allocation on-chain).
*   **Verification Boundary**: Off-chain native verification via `pq.verifyPQ` over 32-byte BLAKE3 digests.

### 2. Kyber-768 Session Transport (FIPS 203)
*   **Algorithm**: Module-Lattice-Based Key-Encapsulation Mechanism (ML-KEM-768).
*   **Key Sizes**: Public Key: 1,184 bytes. Secret Key: 2,400 bytes. Ciphertext: 1,088 bytes.
*   **Purpose**: Ephemeral session key negotiation for sealed node communication without exposing shared secrets.

### 3. BLAKE3-256 Digesting
*   **Digest Size**: 32 bytes (64 lowercase hexadecimal characters).
*   **Usage**: Payload commitments, pubkey fingerprints, execution digests, and memory nullifier keys.

### 4. AES-256-GCM Sealed Execution
*   **Symmetric Cipher**: AES-256 in Galois/Counter Mode with 12-byte IV and 16-byte authentication tag.
*   **Fail-Closed Policy**: If sealed-node attestation checks fail, execution aborts instantly.

---

## ⚠️ Error Handling & Reliability

The `@veyanet/sdk` normalizes all network failures, RPC contract reverts, and invalid inputs into a typed `VeyaSdkError` instance.

### Error Classification & Checking
The SDK exports the `isVeyaSdkError` type-guard utility and the `VEYA_ERROR_CODES` enum to facilitate precise recovery policies:

```typescript
import { isVeyaSdkError, VEYA_ERROR_CODES } from "@veyanet/sdk";

try {
  await client.evm?.recordSpend(agentUuid, spendAmountWei);
} catch (error) {
  if (isVeyaSdkError(error)) {
    if (error.code === "CHAIN_MISMATCH") {
      console.error("RPC chain mismatch detected! Execution aborted for safety.");
    } else if (error.code === "SPENDING_LIMIT_EXCEEDED") {
      console.error("Environment spend limit reached in wei.");
    }
  } else {
    console.error("Systemic error:", error);
  }
}
```

---

## 🛠️ Operator Diagnostics & CLI Tools

The package ships with diagnostic scripts for operators and integrators:

```bash
# Run doctor diagnostic (RPC chain ID, contract bytecode, node health checks)
npx tsx scripts/doctor.ts

# Parse live on-chain logs from a transaction hash
npx tsx scripts/live-rpc.ts
```

---

## 📚 Documentation Directory Index

This README serves as the entry point. For detailed method-by-method breakdowns and operational runbooks, refer to our comprehensive documentation directory:

| Document | Topic | Description |
|----------|-------|-------------|
| **[Documentation Hub](./docs/README.md)** | Index | Master documentation catalog and reading paths. |
| **[Network Specifications](./docs/NETWORK_PIN.md)** | Network | Network IDs, contract details, and deployment constants. |
| **[Quickstart Guide](./docs/QUICKSTART.md)** | Tutorial | First hash, consensus, sealed execution, and chain writes. |
| **[System Architecture](./docs/ARCHITECTURE.md)** | Security | Technical architecture, trust boundaries, and component specs. |
| **[Post-Quantum Cryptography](./docs/POST_QUANTUM.md)** | Cryptography | ML-DSA-44, Kyber-768, and BLAKE3 specification details. |
| **[Verification Guide](./docs/VERIFICATION.md)** | Audit | Off-chain attestation and receipt verification procedures. |
| **[Deployment Guide](./docs/DEPLOYMENT.md)** | Operations | Cluster deployment, environment setup, and validator management. |
| **[EVM Anchoring](./docs/sdk/evm-anchoring.md)** | Blockchain | `EvmAnchor` and `Veya.sol` transaction submission. |
| **[Account Tiers](./src/client/tiers.ts)** | API | $VEYA tiers, the limits they set, and `VeyaTiers`. |
| **[Agent control](./docs/sdk/agent-control.md)** | API | Wallet permissions, priced tasks, receipts timeline (`VeyaAgentControl`). |
| **[Progress numbers](./docs/sdk/stats.md)** | API | `GET /v1/stats`, `VeyaStats`, what each number means. |
| **[Configuration Reference](./docs/sdk/configuration.md)** | Config | Configuration resolution cascade and environment variables. |
| **[Types Reference](./docs/api/types-reference.md)** | Reference | Full TypeScript interface and type map. |
| **[Validator Cluster](./docs/operations/consensus-cluster.md)** | Operations | 2-of-3 validator fleet management. |
| **[Sealed Node Runbook](./docs/operations/sealed-node.md)** | Operations | Sealed execution enclave management. |

---

## ❓ Frequently Asked Questions (FAQ)

### 1. Does the SDK store or transmit my private keys?
**No.** `VEYA_DEPLOYER_PRIVATE_KEY` and ML-DSA private keys remain strictly in your local process memory. Public key fingerprints (BLAKE3-256 digests) and signature bytes are submitted for audit logging; private keys never cross the network.

### 2. Where can I find the network chain ID and protocol contract details?
To prevent confusion with custom application token deployments, low-level network constants and protocol contract addresses are documented separately in the **[Network Specifications](./docs/NETWORK_PIN.md)** guide.

### 3. Is VEYA protocol contract an ERC-20 token?
**No.** `Veya.sol` is a protocol contract that manages environment records, agent registrations, execution commitments, spending limits (in wei), and memory nullifiers. It does not implement ERC-20 token interfaces.

### 4. What happens if a validator node goes down?
The SDK consensus engine requires agreement from **2 of 3** validator nodes. If one node is unavailable, quorum can still be reached. If two or more nodes are down, consensus fails closed to protect state integrity.

---

## 🤝 Contributing & Security Guidelines

### Contribution Standards
We welcome contributions to `@veyanet/sdk`. To maintain security integrity, all Pull Requests are subject to code audits:
*   **Client-Side Boundary Enforcement**: Any changes that log plaintext secrets, bypass client-side digests, or expose private key material will be rejected immediately.
*   **Cryptographic Reviews**: Modifications to post-quantum key generation, BLAKE3 hashing, or AES parameters require core security review.

### Vulnerability Disclosure Policy
If you discover a security vulnerability, **do not file a public GitHub issue**.
Submit findings confidentially to **security@veyanet.tech**. See our [Security Policy](./SECURITY.md) for full details.

---

## 📄 License

This repository is licensed under the **MIT License**. See the [LICENSE](LICENSE) file for legal details.
