<div align="center">
  <img src="../assets/logo.png" width="400" alt="VEYA Logo" />

  # VEYA SDK Quickstart

  **From zero to post-quantum agent settlement on Robinhood Chain.**

  [![Node](https://img.shields.io/badge/Node-%3E%3D20-green?style=flat-edge)](../package.json)
  [![ethers](https://img.shields.io/badge/ethers-v6-purple?style=flat-edge)](https://docs.ethers.org/v6/)
  [![Mainnet](https://img.shields.io/badge/Default-Mainnet-blue?style=flat-edge)](https://robinhoodchain.blockscout.com/address/0x87dC582eEA544A434a5C1e30Ca3d12c1e548a674)

  **[Documentation Hub](../README.md)** • **[Architecture](./ARCHITECTURE.md)** • **[Post-Quantum](./POST_QUANTUM.md)** • **[Verification](./VERIFICATION.md)**

</div>

---

Get `@veyanet/sdk` running locally, execute a full post-quantum workflow, and optionally anchor on the selected profile. The default is **Mainnet**. **Testnet** is `network: "testnet"`. This walkthrough does **not** require the hosted API at `https://api.veyanet.tech`. Writes need a funded wallet on the profile you select. Validator and sealed-node processes are local HTTP services the SDK calls; they are not a VEYA cloud.

`Veya.sol` is a protocol contract. It is not a token. The Mainnet address is `0x87dC582eEA544A434a5C1e30Ca3d12c1e548a674`. Pins are in [NETWORK_PIN.md](./NETWORK_PIN.md). Examples later in this file that name the Testnet RPC are the Testnet profile, not the default.

### Prerequisites

| Tool | Version | Verify |
|------|---------|--------|
| **Node.js** | 20+ | `node --version` |
| **npm** | 10+ (bundled with Node) | `npm --version` |
| **Funded wallet** | ETH on the selected profile. Mainnet is Robinhood Chain Mainnet. Testnet is Robinhood Chain Testnet | needed only for on-chain writes |
| **validator-node** | local binaries | their configured ports for consensus |
| **sealed-node** | local binary | port <sealed-port> for protected execution |

### What you will accomplish

```mermaid
flowchart LR
    A["Install SDK"] --> B["Hash locally"]
    B --> C["PQ keygen"]
    C --> D["Start validator fleet"]
    D --> E["Run consensus"]
    E --> F["Start sealed-node"]
    F --> G["Protected execution"]
    G --> H["Register on Veya.sol"]
    H --> I["Verify receipt"]
```

Hashing and keygen need no chain. Consensus needs three local nodes. Writes need `VEYA_DEPLOYER_PRIVATE_KEY` and ETH for gas.

---

## Table of Contents

1. [Install and Build](#1-install-and-build)
2. [Construct a Client](#2-construct-a-client)
3. [Generate Post-Quantum Keys](#3-generate-post-quantum-keys)
4. [Hash a Commitment](#4-hash-a-commitment)
5. [Start Validator Nodes](#5-start-validator-nodes)
6. [Run Consensus](#6-run-consensus)
7. [Start Sealed Node](#7-start-sealed-node)
8. [Protected Sealed Execution](#8-protected-sealed-execution)
9. [Configure Robinhood Chain](#9-configure-robinhood-chain)
10. [Register an Environment On-Chain](#10-register-an-environment-on-chain)
11. [Call the Ten Solidity Functions](#11-call-the-ten-solidity-functions)
12. [Verify a Receipt](#12-verify-a-receipt)
13. [Run Tests](#13-run-tests)
14. [Use With the Hosted API](#14-use-with-the-hosted-api)
15. [End-to-End Lifecycle Diagram](#15-end-to-end-lifecycle-diagram)
16. [Environment Variables](#16-environment-variables)
17. [Troubleshooting](#17-troubleshooting)
18. [Operator Runbook](#18-operator-runbook)
19. [Next Steps](#19-next-steps)

---

## 1. Install and Build

From this repository:

```bash
npm install
npm test
npm run build
```

This compiles `src/` with tsup into ESM + CJS under `dist/`, including types.

### Consume from another package

`https://api.veyanet.tech` depends on the published SDK at an exact version:

```json
"@veyanet/sdk": "1.2.13"
```

```ts
import {
  VeyaClient,
  EvmAnchor,
  ROBINHOOD_MAINNET,
  runConsensus,
  protectedExec,
  pq,
} from "@veyanet/sdk";
```

### Verify build artifacts

| Artifact | Path |
|----------|------|
| ESM bundle | `dist/index.js` |
| CJS bundle | `dist/index.cjs` |
| Types | `dist/index.d.ts` |
| PQ subpath | `dist/pq/index.js` (`@veyanet/sdk/pq`) |
| Example | `examples/quickstart.ts` |

Run the example (hash only, no wallet):

```bash
npx tsx examples/quickstart.ts
```

Expected shape: `network` `mainnet`, the Mainnet protocol contract, a 64-character BLAKE3 hex string, and no payer. Numeric pins are in [NETWORK_PIN.md](./NETWORK_PIN.md).

---

## 2. Construct a Client

Local hashing needs no wallet:

```ts
import { VeyaClient } from "@veyanet/sdk";

const client = new VeyaClient();
const digest = await client.hashBlake3("treasury vote 31 Aug");
console.log(client.config.network); // mainnet
console.log(digest);
```

On-chain write on the default profile (funded Mainnet payer). This sample sends a transaction only when you run it with a key:

```ts
const client = new VeyaClient({
  payerPrivateKey: process.env.VEYA_MAINNET_RELAYER_PRIVATE_KEY!,
});

const { environmentTx, memoTx, explorer } = await client.registerPqOnchain();
console.log(explorer.memo);
```

`registerPqOnchain` is a convenience that generates an ML-DSA identity, calls `registerEnvironment`, then `storeCommitment` of the pubkey fingerprint. The return field `memoTx` is that `storeCommitment` transaction.

`EvmAnchor` refuses to send if the RPC `eth_chainId` does not match the selected profile.

### Configuration fields

| Field | Default | Purpose |
|-------|---------|---------|
| `network` | `mainnet` | `testnet` selects Testnet |
| `rpcUrl` | Mainnet RPC | JSON-RPC for the selected profile |
| `contractAddress` | Mainnet protocol contract | `Veya.sol`. Not a token |
| `payerPrivateKey` | unset | `VEYA_MAINNET_RELAYER_PRIVATE_KEY` on Mainnet |
| `validatorNodes` | `<validator-1-url>,<validator-2-url>,<validator-3-url>` | Consensus |
| `sealedNodeUrl` | `<sealed-node-url>` | Protected exec |

Without a private key, `client.evm` is undefined and `registerPqOnchain` throws `payerPrivateKey required for on-chain ops on Robinhood Chain`. Hashing, consensus, and sealed-node calls still work.

---

## 3. Generate Post-Quantum Keys

```ts
import { VeyaClient } from "@veyanet/sdk";
import * as pq from "@veyanet/sdk/pq";

const client = new VeyaClient();
const { publicKey, privateKey } = await client.pqKeygen();
const hash = await pq.publicKeyHashBlake3(publicKey);
console.log("BLAKE3 fingerprint:", hash);
```

`pqKeygen` is `generatePQIdentity` from `src/pq/mldsa.ts`: `@noble/post-quantum` `ml_dsa44.keygen()`. The public key is 1,312 bytes (ML-DSA-44). The secret key is 2,560 bytes. Neither belongs in git, logs, or `Veya.sol`.

Sign and verify a digest:

```ts
const digestBytes = await pq.hashBlake3Bytes("execution payload");
const sig = await pq.signPQ(digestBytes, privateKey);
const ok = await pq.verifyPQ(sig, digestBytes, publicKey);
```

**Critical:** on-chain attestations sign the **32-byte BLAKE3 digest**, not the raw JSON and not the hex string.

Cryptographic details: [POST_QUANTUM.md](./POST_QUANTUM.md)

---

## 4. Hash a Commitment

```ts
import { pq } from "@veyanet/sdk";

const hex = await pq.hashBlake3("veya-sdk-quickstart");
const bytes = await pq.hashBlake3Bytes(new TextEncoder().encode("veya-sdk-quickstart"));
```

`hashBlake3` always returns 64 lowercase hex characters. `hashBlake3Bytes` returns `Uint8Array(32)` suitable for `ethers.hexlify` into a `bytes32` argument.

Do not introduce SHA-256 on new SDK commitment paths. Browser Use-mode content proofs in the hosted product may hash with SHA-256 so anyone can preview without WASM; that split lives in the API, not in this package.

---

## 5. Start Validator Nodes

Open **three terminals** (or your process supervisor). Bind the canonical local ports:

```bash
# Terminal 1
validator-node alpha <port-1>

# Terminal 2
validator-node beta <port-2>

# Terminal 3
validator-node gamma <port-3>
```

Each node listens on `POST /execute` and returns a BLAKE3 execution hash signed with its node ML-DSA identity. The SDK does not start these processes for you.

### Health check

```bash
curl -s -X POST <validator-1-url>/execute \
  -H "Content-Type: application/json" \
  -d "{\"task_id\":\"ping\",\"payload\":{\"action\":\"ping\"}}"
```

A live node returns JSON containing a `result` object with `blake3_execution_hash` and `mldsa_signature`. Connection refused means the node is not running; start it and retry.

Default URLs in `resolveConfig`:

| Node | URL |
|------|-----|
| alpha | `<validator-1-url>` |
| beta | `<validator-2-url>` |
| gamma | `<validator-3-url>` |

Override with `VEYA_VALIDATOR_NODES` as a comma-separated list.

---

## 6. Run Consensus

```ts
import { VeyaClient } from "@veyanet/sdk";

const client = new VeyaClient({
  validatorNodes: [
    "<validator-1-url>",
    "<validator-2-url>",
    "<validator-3-url>",
  ],
});

const result = await client.runConsensus("task-001", {
  action: "rebalance",
  amount: 1000,
});
console.log(result.agreed_blake3_hash, result.consensus_reached);
```

Successful output shape (`ConsensusResult`):

```json
{
  "task_id": "task-001",
  "agreed_blake3_hash": "<64 hex chars>",
  "consensus_reached": true,
  "threshold": 2,
  "node_results": []
}
```

The quorum requires **2-of-3** matching BLAKE3 hashes among successful node results. Save `agreed_blake3_hash` for on-chain attestation. If two nodes are down, `consensus_reached` is false. That is correct.

You can also call `runConsensus(urls, taskId, payload)` as a standalone function without constructing `VeyaClient`.

---

## 7. Start Sealed Node

```bash
sealed-node <sealed-port>
```

Listens on `POST /protected` for encrypted execution requests.

| Service | Bind | Endpoint |
|---------|------|----------|
| sealed-node | `<sealed-node-url>` | `POST /protected` |

Override with `VEYA_SEALED_NODE_URL`. If the node is down, `protectedExec` throws. The hosted API treats that as fail-closed (HTTP 503). Do not paint a protected badge when this step did not run.

---

## 8. Protected Sealed Execution

Ensure the sealed node from step 7 is running, then:

```ts
import { randomBytes } from "node:crypto";
import { VeyaClient } from "@veyanet/sdk";

const client = new VeyaClient({
  sealedNodeUrl: "<sealed-node-url>",
});

const result = await client.protectedExecute({
  environmentId: "env-uuid",
  agentId: "agent-uuid",
  eventType: "policy_eval",
  payload: { rule: "max_spend", value: 500 },
  sessionEntropy: randomBytes(32),
});

console.log(result.output_blake3_hash, result.verified);
```

`sessionEntropy` must be 32 bytes. The SDK hex-encodes it as `session_entropy_hex`. The node returns `SealedExecResult`:

| Field | Meaning |
|-------|---------|
| `output_blake3_hash` | Execution digest |
| `mldsa_signature` | Node signature over the digest |
| `verified` | Node-side check flag |
| `sealed.ciphertext` | Encrypted payload bytes |
| `sealed.blake3_commitment` | Commitment over ciphertext |
| `sealed.context_label` | Domain label |

Anchor the hash with `storeSealedState` or `storeCommitment` after you have a registered environment. Live sealed-path receipt: [0xd68ab196…31d8](https://explorer.testnet.chain.robinhood.com/tx/0xd68ab19671f0a3be63651cb6d6e24f5decf591da981708502827bca3689d31d8).

---

## 9. Configure Robinhood Chain

| Field | Value |
|-------|-------|
| **Network** | Robinhood Chain Testnet |
| **RPC** | `https://rpc.testnet.chain.robinhood.com` |
| **Explorer** | `https://explorer.testnet.chain.robinhood.com` |
| **Veya.sol** | `0x1a1Dc3c55550FCE9F70ef6cDEeF967c0b72a5d84` |
| **Native currency** | ETH (18 decimals) |

```ts
import { ROBINHOOD_MAINNET, ROBINHOOD_TESTNET_CHAIN_ID, VEYA_ABI } from "@veyanet/sdk";

ROBINHOOD_MAINNET.chainId;         
ROBINHOOD_MAINNET.contractAddress; // Veya.sol
VEYA_ABI;                          // compiled ABI, inlined: no extra package
```

Override only when you mean to:

```ts
new VeyaClient({
  rpcUrl: process.env.ROBINHOOD_MAINNET_RPC_URL,
  contractAddress: process.env.VEYA_MAINNET_CONTRACT_ADDRESS,
  chainId: Number(process.env.ROBINHOOD_MAINNET_CHAIN_ID ?? ROBINHOOD_MAINNET.chainId),
  validatorNodes: [
    "<validator-1-url>",
    "<validator-2-url>",
    "<validator-3-url>",
  ],
  sealedNodeUrl: "<sealed-node-url>",
});
```

MetaMask (or any wallet you use beside the SDK) must be on the selected chain (Mainnet, or Testnet when selected). A write that lands on Ethereum mainnet is a misconfiguration the SDK is designed to refuse.

---

## 10. Register an Environment On-Chain

```ts
import { VeyaClient } from "@veyanet/sdk";

const client = new VeyaClient({
  payerPrivateKey: process.env.VEYA_DEPLOYER_PRIVATE_KEY!,
});

const { publicKeyHash, environmentTx, memoTx, explorer } =
  await client.registerPqOnchain(1); // 1 = SecureEnclave

console.log(publicKeyHash);
console.log(explorer.environment);
console.log(explorer.memo);
```

Environment types (`Veya.sol` `EnvironmentType`):

| Type | Enum | Typical use |
|------|------|-------------|
| Execution | `0` | General agent work |
| SecureEnclave | `1` | Default for `registerPqOnchain`; spend-sensitive rooms |
| Governance | `2` | Policy agents, tool ACLs |

The convenience path generates a random `bytes16` UUID. For a stable room identity (the hosted API maps an app UUID onto 16 bytes), call `EvmAnchor.registerEnvironment` yourself with a chosen UUID.

Live registration-path receipt: [0x9a00af5e…8ad4](https://explorer.testnet.chain.robinhood.com/tx/0x9a00af5ef80fdefb3734df19ad30b82aa57fa212bd493b7ad5b224a343808ad4).

Guest content-proof receipt (hosted API using this SDK): [0x4314faef…395d](https://explorer.testnet.chain.robinhood.com/tx/0x4314faefee6f1c635f91dd075384d4816e10abd84b9bb88e3328b51e630e395d).

---

## 11. Call the Ten Solidity Functions

`client.evm` is an `EvmAnchor`. Methods match ABI names in `INSTRUCTION_NAMES`.

```ts
import { randomBytes } from "node:crypto";
import { VeyaClient, pq } from "@veyanet/sdk";

const client = new VeyaClient({
  payerPrivateKey: process.env.VEYA_DEPLOYER_PRIVATE_KEY!,
});
const evm = client.evm!;

const envUuid = randomBytes(16);
const agentUuid = randomBytes(16);
const { publicKey, privateKey } = await client.pqKeygen();
const envHash = Uint8Array.from(Buffer.from(await pq.publicKeyHashBlake3(publicKey), "hex"));
const agentHash = envHash; // distinct keygen in production

await evm.registerEnvironment(envUuid, envHash, 1);
await evm.registerAgent(envUuid, agentUuid, 1, agentHash);

const digest = await pq.hashBlake3Bytes("payload");
const sig = await pq.signPQ(digest, privateKey);
await evm.attestExecution(envUuid, digest, sig);
await evm.anchorPqAttestation(envUuid, envHash, digest);
await evm.storeCommitment(envUuid, digest);

await evm.initSpendingLimit(agentUuid, 1_000_000_000_000_000_000n, 3600);
await evm.recordSpend(agentUuid, 1_000_000_000_000_000n);
await evm.defineToolPolicy(envUuid, agentUuid, "veya_hash_blake3", true);

const memoryId = randomBytes(16);
await evm.flagMemoryNullifier(envUuid, memoryId);

const chunk = new Uint8Array(32);
const chunkHash = await pq.hashBlake3Bytes(chunk);
const stateId = randomBytes(16);
await evm.storeSealedState(envUuid, stateId, 0, chunkHash, chunk);
```

Spending amounts are **wei**, not any other chain's native unit. `initSpendingLimit` requires the environment owner. `recordSpend` may be called by a host signer. Duplicate `storeCommitment` of the same 32-byte digest reverts `CommitmentAlreadyExists`.

Read back:

```ts
const env = await evm.getEnvironment(envUuid);
console.log(env.owner, env.pqPubkeyHash, env.exists);
```

---

## 12. Verify a Receipt

After anchoring, verification is off-chain. The chain stores bytes; cryptographic assurance is your responsibility.

```ts
import { ethers } from "ethers";
import { ROBINHOOD_MAINNET, VEYA_ABI } from "@veyanet/sdk";

const provider = new ethers.JsonRpcProvider(ROBINHOOD_MAINNET.rpcUrl);
const txHash = "0x7e5c99259b32efd8d7a02e445b942fab6ea586badf4bea6761a31d11b139e0d6"; // a mainnet storeCommitment
const receipt = await provider.getTransactionReceipt(txHash);

if (receipt?.to?.toLowerCase() !== ROBINHOOD_MAINNET.contractAddress.toLowerCase()) {
  throw new Error("receipt is not a Veya.sol write");
}

const iface = new ethers.Interface(VEYA_ABI);
for (const log of receipt.logs) {
  try {
    console.log(iface.parseLog({ topics: log.topics as string[], data: log.data }));
  } catch {
    /* not a Veya.sol event */
  }
}
```

Then load the ML-DSA public key, confirm `blake3(pubkey) == pqPubkeyHash`, and `verifyPQ` over the 32-byte digest. Full procedures: [VERIFICATION.md](./VERIFICATION.md)

```mermaid
flowchart LR
    A[Fetch receipt] --> B{to == Veya.sol?}
    B -->|no| R[Reject]
    B -->|yes| C[Decode event]
    C --> D[Load ML-DSA pubkey]
    D --> E{blake3 pk match?}
    E -->|no| R
    E -->|yes| F[ML-DSA verify]
    F -->|fail| R
    F -->|pass| G[Accept]
```

---

## 13. Run Tests

```bash
npm install
npm test
npm run lint
```

Unit tests pin both chain profiles, explorer host, `VEYA_CONTRACT_ADDRESS`, and ABI camelCase function names such as `registerEnvironment`. PQ tests round-trip ML-DSA sign/verify and BLAKE3.

Live RPC writes are **not** part of unit tests. They need a funded key. The hosted tree covers them with `scripts/live-ship-check.ts` in the API repo.

| Suite | Command | Scope |
|-------|---------|-------|
| SDK unit | `npm test` | Chain defaults, ABI, PQ roundtrip |
| Typecheck | `npm run lint` | `tsc --noEmit` |
| Live ship | live-ship-check | Funded RPC + nodes |

---

## 14. Use With the Hosted API

The SDK does not depend on a hosted API server.

When you **do** run the API:

1. Point `VEYA_VALIDATOR_NODES` and `VEYA_SEALED_NODE_URL` at the same local fleet
2. Fund the host signer wallet on the selected chain
3. Keep guest JWT off write routes (guest may verify proofs; guest may not drive `registerEnvironment`)
4. Confirm receipts with `receipt.to === Veya.sol`, not merely `status === 1`

The hosted product console talks HTTP to the API. Integrators who want crypto + chain in-process skip both and import `@veyanet/sdk`.

If the API is down, this quickstart still works: you have Node, three validators, one sealed-node, and a payer key.

---

## 15. End-to-End Lifecycle Diagram

```mermaid
sequenceDiagram
    participant Op as Operator
    participant SDK as VeyaClient
    participant PQ as pq module
    participant Val as Validators their configured ports
    participant Seal as sealed-node <sealed-port>
    participant Chain as Robinhood Chain

    Op->>SDK: new VeyaClient
    Op->>SDK: pqKeygen / hashBlake3
    SDK->>PQ: ML-DSA-44 + BLAKE3
    PQ-->>Op: pubkey fingerprint
    Op->>Val: runConsensus
    Val-->>SDK: NodeResults
    SDK->>SDK: threshold 2
    Op->>Seal: protectedExecute
    Seal-->>SDK: SealedExecResult
    Op->>Chain: registerPqOnchain
    Chain-->>Op: environmentTx + commitment tx
    Op->>SDK: explorerFor txHash
```

---

## 16. Environment Variables

| Variable | Default | Purpose |
|----------|---------|---------|
| `ROBINHOOD_MAINNET_RPC_URL` | public Robinhood Chain RPC | JSON-RPC |
| `ROBINHOOD_MAINNET_CHAIN_ID` | Mainnet profile (optional override) | Must match `eth_chainId` |
| `ROBINHOOD_MAINNET_EXPLORER_URL` | Robinhood Chain explorer origin | Link helper |
| `VEYA_MAINNET_CONTRACT_ADDRESS` | `0x87dC582eEA544A434a5C1e30Ca3d12c1e548a674` | Protocol contract |
| `VEYA_DEPLOYER_PRIVATE_KEY` |: | Hex key; never commit |
| `VEYA_VALIDATOR_NODES` | three validator URLs | Comma-separated origins |
| `VEYA_SEALED_NODE_URL` | `<sealed-node-url>` | Sealed execution |

### Optional Testnet shell

```bash
export ROBINHOOD_MAINNET_RPC_URL="https://rpc.mainnet.chain.robinhood.com"


export VEYA_VALIDATOR_NODES="<validator-1-url>,<validator-2-url>,<validator-3-url>"
export VEYA_SEALED_NODE_URL="<sealed-node-url>"
# export VEYA_DEPLOYER_PRIVATE_KEY=0x...   # funded; local only
```

Chain configuration in this package is the Robinhood Chain id (Mainnet by default, Testnet when selected), the `Veya.sol` address, and the RPC URL.

---

## 17. Troubleshooting

### Install and build

| Issue | Symptom | Fix |
|-------|---------|-----|
| Node too old | engine warning / ESM errors | Install Node 20+ |
| SDK build fails | tsup / types | `rm -rf node_modules dist && npm install && npm run build` |
| Example cannot import | path vs package name | Run from `@veyanet/sdk` with `npx tsx examples/quickstart.ts` |

### Consensus

| Issue | Symptom | Fix |
|-------|---------|-----|
| `consensus_reached: false` | No agreed hash | Ensure all three validator nodes are running on their configured ports |
| Node connection refused | `fetch` failed | Start `validator-node`; verify your host firewall |
| Divergent hashes | Quorum fails with different hashes | Use identical payload objects; check canonical JSON |
| Node timeout | Partial `node_results` | Restart overloaded node; confirm `/execute` |

### Sealed execution

| Issue | Symptom | Fix |
|-------|---------|-----|
| `sealed-node error: 500` | HTTP 500 | Check sealed-node logs; verify the sealed-node port is not in use |
| Connection refused | ECONNREFUSED | Start `sealed-node` before `protectedExecute` |
| Invalid environment | 403 | Register the environment UUID on-chain and locally |

### Robinhood Chain

| Issue | Symptom | Fix |
|-------|---------|-----|
| Chain mismatch | expected chain id differs | Point RPC at the selected network (`rpc.mainnet.chain.robinhood.com` or `rpc.testnet.chain.robinhood.com`) |
| Insufficient funds | ethers `INSUFFICIENT_FUNDS` | Fund the payer with ETH on the selected chain |
| Wrong `to` on receipt | Proof looks confirmed | Require `receipt.to === Veya.sol` |
| `CommitmentAlreadyExists` | Retry of same digest | Read the mapping; do not resubmit |
| `EnvironmentDoesNotExist` | Attest before register | `registerEnvironment` first |
| RPC rate limit | HTTP 429 | Back off; dedicated RPC if you have one |
| `eth_estimateGas` revert | Preflight fails | Decode `VeyaSdkError` / custom error selector |

### Cryptography

| Issue | Symptom | Fix |
|-------|---------|-----|
| PQ verify failed | `verifyPQ` false | Sign the **BLAKE3 hash bytes** (32), not hex text |
| Identity mismatch | Hash comparison fails | Reload the matching ML-DSA pubkey |
| Kyber mismatch | Shared secrets differ | Same public key on encapsulate and decapsulate |

### Recovery flowchart

```mermaid
flowchart TD
    E["Error encountered"] --> T{"Category?"}
    T -->|Build| B["Node 20+ reinstall deps"]
    T -->|Consensus| C["Restart their configured ports"]
    T -->|Sealed| S["Restart sealed-node <sealed-port>"]
    T -->|Chain| D["Fund payer confirm Robinhood Chain"]
    T -->|Crypto| P["Sign digest not payload"]
    B --> R["Retry"]
    C --> R
    S --> R
    D --> R
    P --> R
```

---

## 18. Operator Runbook

Use this when bringing a fresh machine online.

### Cold start

1. Clone the repository. `npm install && npm test`.
2. Confirm `examples/quickstart.ts` prints `network` `mainnet`.
3. Start validator-node on <port-1>, <port-2>, <port-3>. Curl `/execute` on each.
4. Start sealed-node on <sealed-port>. A connection refused here is a stop, not a skip.
5. Export `VEYA_DEPLOYER_PRIVATE_KEY` (Testnet) or `VEYA_MAINNET_RELAYER_PRIVATE_KEY` (Mainnet) for a wallet that already holds ETH on the selected network.
6. Run `registerPqOnchain(1)`. Open `explorer.environment` in the Robinhood Chain explorer.
7. Confirm the receipt `to` address is `0x1a1Dc3c55550FCE9F70ef6cDEeF967c0b72a5d84`.
8. Archive the three live baseline hashes (guest proof, sealed commitment, registration path) so you can tell a new receipt from a known-good one.

### Daily checks

| Check | Pass criteria |
|-------|---------------|
| Validators | Three `/execute` responses, threshold 2 still reachable |
| Sealed-node | `POST /protected` not connection-refused |
| RPC | `eth_chainId` matches the selected profile |
| Contract | `eth_getCode` at Veya.sol is non-empty |
| Host signer (if API used) | ETH balance covers several `storeCommitment` writes |

### Incident: quorum lost

With one validator down, two matching hashes still reach quorum. With two down, restore a node before retrying. Keep the threshold at 2 in production.

### Incident: sealed-node down

Treat every in-flight protected execution as failed. Restart the process. Re-run `protectedExecute`. Only then consider `storeSealedState`. A hash from a previous day is not proof that today’s payload ran.

### Incident: RPC returns the wrong chain

The SDK throws before send. Fix the URL. If you wrapped `EvmAnchor` and skipped `ensureRobinhoodChain`, you have a fork, not this package: restore the guard.

### Incident: duplicate commitment

The contract is working. Look up `commitments[digest]`. The original `authority` and `timestamp` are the audit record. Submit a new digest if the payload changed; never “retry until it sticks” for the same 32 bytes.

---

## 19. Next Steps

| Goal | Guide |
|------|-------|
| System design deep dive | [ARCHITECTURE.md](./ARCHITECTURE.md) |
| PQ byte sizes and NIST refs | [POST_QUANTUM.md](./POST_QUANTUM.md) |
| Off-chain audit procedures | [VERIFICATION.md](./VERIFICATION.md) |
| Package README | [../README.md](../README.md) |
| Contract ABI | [../src/abi/Veya.json](../src/abi/Veya.json) |

---

<div align="center">

**@veyanet/sdk Quickstart**: Post-quantum agent settlement on Robinhood Chain. Protocol contract, not a token. Hosted API optional.

[Architecture](./ARCHITECTURE.md) • [Post-Quantum](./POST_QUANTUM.md) • [Verification](./VERIFICATION.md)

</div>
