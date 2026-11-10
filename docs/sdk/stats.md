# Progress numbers: `VeyaStats` and `GET /v1/stats`

```ts
import { VeyaStats, getStats } from "@veyanet/sdk";

const stats = new VeyaStats();                 // baseUrl defaults to https://api.veyanet.tech; no key
const testnet = await stats.get("testnet");    // or getStats({ network: "testnet" })
const own = await stats.get();                 // the API's own network
// VeyaAgentControl exposes the same client as `veya.stats`.
```

Types: `VeyaProgressStats`, `StatFigure<T>`, `StatSource`, `StatsNetworkName`, `StatsDailyPoint`, `CallWindows`. A non-2xx reply throws `VeyaApiError`. Outside browsers the SDK sends `X-Veya-Client: sdk/<version>`, which is how `calls.sdk` is counted.

---


Public and read-only, no key needed. These are Veya's progress numbers, counted from its own records at the moment of the request. Use them for the landing page, update posts, the MCP (`veya_progress_stats`) and the SDK (`getStats()` / `new VeyaStats().get()`).

```bash
curl -s "https://api.veyanet.tech/v1/stats?network=testnet"
```

> Status (10 Nov 2026): the endpoint is in the local build only. It goes live on `api.veyanet.tech` with the next backend deploy. The production API reports `network: mainnet`, and wallet permissions are not live on mainnet yet, so the mainnet permission, payment and receipt figures will read **0** until they are.

## The rules every number follows

| Rule | What it means |
|---|---|
| One network per reply | `?network=mainnet` (chain 4663) or `?network=testnet` (chain 46630). Omit it to get the API's own network. Mainnet and testnet are never added together. |
| Every figure is labelled | Each figure is `{ value, source, network, asOf }`. |
| `source: on_chain` | Every counted item has a Robinhood Chain transaction hash stored with it (a payment, a revoke, a smart-account upgrade, an anchored fingerprint). You can open each one in the explorer. |
| `source: read_from_chain` | Veya read the value from Robinhood Chain (an indexed transaction or log). |
| `source: recorded_by_veya` | Veya's own database record. Nothing on chain backs it. |
| `network: all_networks` | Used only for request and MCP call counters, which are not split by network. |
| Zero is zero | Nothing is seeded, estimated or rounded. An empty database returns 0 everywhere and a 30-day series of zeros. |
| Dev/test is left out | Left out of every total and counted under `notCounted.devTest` (with reasons): mock-provider tasks, the dev/test deposit ledger, local-fork transactions, the guest identity wallet, guest showcase, playground and dev-named agents. |
| Team wallets are left out | Activity of known team/test wallets (their receipts and permissions, and payments from or to them) is left out of every total and counted only under `notCounted.excludedTeamTest`. The list is `VEYA_STATS_EXCLUDE_WALLETS`; when unset, the default is the team test wallet `0x580128f1D3C6305c36fa3925d2ecde64e67CE44b` and the dev delegate / test payee `0xcf993b8911e1E6191201cf6947eb818B00A319C7`. |
| No guessing | A task receipt with no permission, payment or transaction attached does not record its network. It is not counted for either network and appears under `notCounted.networkNotRecorded`. |
| Counts only | No wallet address, key, task text, answer, label or agent name is returned. |
| Freshness | Cached for 30 s per network (`Cache-Control: public, max-age=30`). `asOf` is when the numbers were counted. |

## What each number means

| Path (`totals.…`) | Source | Definition |
|---|---|---|
| `agents.registered` | recorded_by_veya | Agents in Veya environments on this network (dev/showcase/playground left out). |
| `agents.registeredOnChain` | on_chain | Those of them with a Veya.sol registration transaction. |
| `agents.withWalletPermission` | recorded_by_veya | Distinct agent ids that hold at least one signed wallet permission. |
| `permissions.granted` | recorded_by_veya | Wallet permissions the user signed (EIP-712). Signing happens off chain. A permission appears on chain only when it is used or revoked. |
| `permissions.active` / `paused` / `expired` / `awaitingSignature` | recorded_by_veya | Current state. `paused` is a Veya-side switch (and includes "revoke requested, waiting for the wallet's transaction"). |
| `permissions.revoked` | recorded_by_veya | Permissions marked revoked, including unsigned requests that were cancelled. |
| `permissions.revokedOnChain` | on_chain | Revokes backed by the user's own `disableDelegation` transaction. |
| `receipts.total` | recorded_by_veya | Every Veya receipt (allowed and blocked) on this network. |
| `receipts.onChain` / `receipts.recordedByVeya` | on_chain / recorded_by_veya | The same receipts split by evidence, using the same rule the receipt itself shows (`evidence: "on_chain"` needs at least one transaction). |
| `receipts.fingerprintAnchored` | on_chain | Receipts whose fingerprint (commitment) was anchored in a transaction. |
| `receipts.byKind.permission` / `task_action` | recorded_by_veya | Wallet-permission receipts vs task-executor receipts. |
| `receipts.byAction.*` | recorded_by_veya | One count per action (`permission_grant`, `permission_spend`, `permission_refuse`, `permission_revoke`, `account_upgrade`, `approve`, `settle`, …). |
| `receipts.indexedFromChain` | read_from_chain | Veya.sol receipts Veya indexed by reading the chain (`/public/receipts/index/:tx`). |
| `actions.allowed` / `actions.blocked` | recorded_by_veya | Receipts with `decision: allowed` vs `blocked`. `topBlockReasons` lists the deny codes (for example `over_cap`, `target_not_allowed`, `revoked`). |
| `approvals.approved` / `declined` / `emergencyStops` | recorded_by_veya | Task approvals signed by the user's wallet, cancelled/declined tasks, and "stop everything" presses. |
| `payments.count` | on_chain | Confirmed payments from users' own wallets under a permission. Each one has a transaction hash. |
| `payments.volumeWei` / `volumeEth` | on_chain | Sum of those payments (exact, no rounding). Testnet ETH has no market value. |
| `payments.refused` | recorded_by_veya | Spends the permission refused before anything was sent, or that failed. |
| `wallets.unique` | recorded_by_veya | Distinct wallets with a receipt or a permission on this network. **Wallets are not people.** |
| `wallets.upgradedToSmartAccount` | on_chain | Wallets with an allowed smart-account upgrade receipt (an EIP-7702 upgrade transaction). |
| `proofs.verified` | on_chain | Sealed runs with a public certificate settled on chain (same filter as `/public/certificates`). |
| `calls.api` | recorded_by_veya, all_networks | API requests by UTC hour. Health checks, preflights, static assets and unmatched paths are left out. |
| `calls.sdk` / `calls.mcpToBackend` | recorded_by_veya, all_networks | The subset of API requests sent by `@veyanet/sdk` (outside browsers) and by `@veyanet/mcp`, from the `X-Veya-Client` header. |
| `calls.mcpToolCalls` | recorded_by_veya, all_networks | Tool calls counted by the hosted MCP's own `GET /stats` (`MCP_STATS_URL`). `null` when that is not configured or not reachable. |

`daily` has 30 UTC days (today included, zero-filled), each with `receipts`, `allowed`, `blocked`, `permissionsGranted`, `payments`, `paymentWei` and `newWallets` (the first day a wallet was seen).

## Publishing a number (template)

```
METRIC   payments under wallet permissions: <totals.payments.count.value> (<totals.payments.volumeEth.value> ETH)
AS OF    <asOf, converted to IST>
NETWORK  <network.label> (<network.chainId>); say "test ETH" on testnet
SOURCE   on_chain — each payment has a tx hash; GET /v1/stats?network=<network.name>
CAVEAT   team/test wallets left out (notCounted.excludedTeamTest); wallets ≠ people
```

Never post a `recorded_by_veya` figure as "on chain". Never combine networks. Say "0" when it is 0.

## Operator notes

- `VEYA_STATS_EXCLUDE_WALLETS`: comma-separated team/test wallets, left out of every total and counted under `notCounted.excludedTeamTest`. Unset means the default list above; `none` excludes no team wallets. Set it in the deploy environment, never commit a real `.env`.
- `MCP_STATS_URL`: the hosted MCP's `/stats` URL for `calls.mcpToolCalls`.
- Read-only snapshot without the server: `DATABASE_URL=file:/path/to/a-copy.db npx tsx scripts/stats-snapshot.ts testnet` (in `backend/`). Point it at a copy.
- The older `GET /public/stats` is unchanged for compatibility.
