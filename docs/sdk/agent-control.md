# Agent control: wallet permissions, tasks and activity

`VeyaAgentControl` (`permissions`, `tasks`, `activity`) wraps `/v1/permissions/*`, `/v1/tasks/*` and `/v1/activity/receipts`.
Auth: an API key or a wallet session token (`apiKey`).

## Trust model

| Step | Who acts | Where it is enforced |
| --- | --- | --- |
| Smart-account upgrade (EIP-7702) | your wallet sends it | Robinhood Chain |
| Give a permission | your wallet signs EIP-712 typed data | DelegationManager + caveat enforcers on chain (limit per period, payees, end date, uses) |
| Spend | Veya's spending key redeems the permission | on chain (the limits) **and** Veya (pause, approvals) |
| Pause / resume | Veya | Veya only (not on chain, reversible) |
| Revoke / stop everything | your wallet sends one transaction | on chain, after which nobody, Veya included, can use it |

Veya never receives a private key. Helpers that need a signature take a signer you control:
`TypedDataSigner { signTypedData(typedData) }`, `MessageSigner { getAddress(); signMessage(msg) }` and `TxSender { sendTransaction({ to, data, value }) }`.

## Methods

**permissions**
- `config()` and `account()`: network, contracts, and whether this wallet is ready.
- `confirmWalletUpgrade(txHash?)`: call after your wallet sent the upgrade. Veya checks the chain, then writes a receipt.
- `list()` and `get(id)`: `get` includes the on-chain status, spends and receipts.
- MetaMask Advanced Permissions: `prepareMetaMask(req)`, then `submitMetaMask(id, walletResponse)`; or `grantWithMetaMask(req, provider)` for both.
- Any wallet (capped token approve): `prepareAllowance(req)`, then `confirmAllowance(id, txHash)`; or `grantWithAllowance(req, wallet)`.
- `request` / `submitSignature` / `grantWithSigner` are deprecated: the hosted API answers `410 LEGACY_GRANT_OFF`.
- `spend(id, { target, amount, callData? }, idempotencyKey?)`
- `pause(id)` and `resume(id)`
- `revoke(id)`, then `confirmRevoke(id, txHash?)`; or `revokeWithWallet(id, wallet)` for both.
- `emergencyStop(agentId?)`, then `confirmRevokeMany(ids, txHash?)`; or `stopEverything(wallet, agentId?)` for both. A stop for all agents gives ONE batch transaction.

**tasks**
- `config()` and `list(limit?)`
- `quote(question, maxSpendWei?)`: returns `approvalMessage`.
- `get(id)`: `approvalMessage` is set while the task waits for approval.
- `approve(id, signature, grantId?)`, or `approveWithSigner(id, signer, grantId?)`.
- `run(id, idempotencyKey?)`: charges at most the quote and releases the rest.
- `cancel(id)`

**activity**
- `receipts({ limit?, before?, kind? })`: newest first. Pass `nextBefore` as `before` to get the next page.

## Errors

A non-2xx answer throws `VeyaApiError` with `status`, `code` and `body`. Refusals carry `body.receiptId`.
Common codes:
- `OVER_CAP`, `TARGET_NOT_ALLOWED`, `EXPIRED`: refused on chain or in Veya.
- `PAUSED`, `REVOKED`: refused in Veya.
- `NOT_UPGRADED`: the wallet is not a smart account yet.
- `ORACLE_STALE`: the ETH/USD price is too old, so no quote was issued.
- `IDEMPOTENCY_KEY_REQUIRED`.

## Evidence

Each receipt has `evidence: "on_chain" | "recorded_by_veya"` and `onChain: { label, txHash, explorerUrl, network }[]`.
Never present a `recorded_by_veya` receipt as on-chain proof.
