/**
 * Wallet permissions, tasks and activity over the VEYA API.
 *
 * Non-custodial by design: Veya never receives a private key and never holds funds. Anything that gives or
 * removes spending power (the smart-account upgrade, signing a permission, revoking it on chain) is signed or
 * sent by the user's own wallet. These helpers take a signer you already control; they never ask for a key.
 *
 * Evidence: every receipt says whether a public transaction backs it (`evidence: "on_chain"` with explorer links)
 * or whether it is Veya's own record (`"recorded_by_veya"`, not on chain). Pause is a Veya-side switch only;
 * a permission is revoked only after the on-chain revoke confirms.
 */

import { DEFAULT_API_URL, VeyaApiError, clientHeaders, type MessageSigner, type VeyaApiOptions } from "./tiers.js";
import { VeyaStats } from "./stats.js";

// ------------------------------------------------------------------ shared types

export type GrantStatus = "requested" | "active" | "paused" | "revoking" | "revoked" | "expired" | string;

export interface Grant {
  id: string;
  agentId: string;
  label?: string | null;
  status: GrantStatus;
  chainId: number;
  /** Wei per period, as a decimal string. */
  periodAmount: string;
  periodSec: number;
  targets: string[];
  expiresAt: string;
  maxUses?: number | null;
  [k: string]: unknown;
}

export interface GrantRequest {
  agentId: string;
  label?: string;
  asset: "native";
  /** Wei per period, decimal string. */
  periodAmount: string;
  periodSec: number;
  /** The only addresses this agent may pay. */
  targets: string[];
  /** Unix seconds. */
  expiresAt: number;
  maxUses?: number;
}

/** EIP-712 payload the user's wallet signs (viem `signTypedData` / ethers `signer.signTypedData` shape). */
export interface TypedDataPayload {
  domain: Record<string, unknown>;
  types: Record<string, { name: string; type: string }[]>;
  primaryType: string;
  message: Record<string, unknown>;
}

/** A transaction the user's own wallet must send (Veya never sends it for them). */
export interface WalletTx {
  from?: string;
  to: string;
  data: string;
  value: string;
  chainId: number;
}

export interface EmergencyStopResult {
  scope: "all_agents" | { agentId: string };
  paused: string[];
  closedUnsigned: number;
  declinedTasks: number;
  txKind: "none" | "single" | "batch" | "per_permission";
  tx: WalletTx | null;
  perPermission: { grantId: string; tx: WalletTx }[];
  /** USDG and other token allowances: one approve(spender, 0) per token. Empty when there are none. */
  allowanceTxs?: { grantIds: string[]; tx: WalletTx }[];
  /** Grants that `tx` or `perPermission` revoke (wallet delegations, not token allowances). */
  delegationGrantIds?: string[];
  receiptId: string;
  note: string;
}

export interface OnChainEvidence {
  label: string;
  txHash: string;
  explorerUrl: string;
  network?: string;
}

export interface ActivityReceipt {
  id: string;
  kind: "permission" | "task_action";
  action: string;
  decision: "allowed" | "blocked" | string;
  createdAt: string;
  evidence: "on_chain" | "recorded_by_veya";
  onChain: OnChainEvidence[];
  [k: string]: unknown;
}

export interface TaskQuote {
  id: string;
  status: string;
  amountWei: string;
  expiresAt: string;
  fundingMode?: "ledger" | "permission" | string;
  permissionId?: string | null;
  /** Approvals inbox: "app" = the owner asked in the Veya app; "agent" = an agent with one of the owner's API keys. */
  requestedVia?: "app" | "agent";
  /** Name of the owner's API key the agent used (owner-only). */
  requestedByKey?: string | null;
  [k: string]: unknown;
}

/** Signs EIP-712 typed data with the user's wallet. Adapt ethers with: `{ signTypedData: (t) => signer.signTypedData(t.domain, omitDomainType(t.types), t.message) }`. */
export interface TypedDataSigner {
  signTypedData(typedData: TypedDataPayload): Promise<string>;
}

/** Sends a transaction from the user's wallet and returns its hash. */
export interface TxSender {
  sendTransaction(tx: { to: string; data: string; value: bigint }): Promise<string>;
}

/** Request for a MetaMask Advanced Permission (ERC-7715). Same fields as GrantRequest; the asset is always native. */
export interface MetaMaskPermissionRequest extends Omit<GrantRequest, "asset"> {
  asset?: "native";
  /** Rule types the wallet reported (wallet_getSupportedExecutionPermissions). "payee" puts the payee list on chain. */
  supportedRuleTypes?: string[];
}

/** What the user's wallet must be asked for: `provider.request({ method, params })`. */
export interface MetaMaskPermissionPrepared {
  grant: Grant;
  method: "wallet_requestExecutionPermissions";
  params: unknown[];
  enforcement: Record<string, string>;
  receiptId: string;
}

/** Capped token approve (any wallet). The token enforces the total; Veya enforces the daily limit, payees, end date and uses. */
export interface AllowanceRequest {
  agentId: string;
  label?: string;
  /** Daily limit in token base units (USDG has 6 decimals), decimal string. */
  dailyAmount: string;
  /** Total the wallet approves, token base units, decimal string. */
  totalCap: string;
  targets: string[];
  /** Unix seconds. */
  expiresAt: number;
  maxUses?: number;
}

export interface AllowancePrepared {
  grant: Grant;
  token: { address: string; symbol: string; decimals: number };
  /** The approve transaction the user's wallet must send. */
  tx: WalletTx;
  tradeoffs: string[];
  receiptId: string;
}

/** Minimal EIP-1193 provider (MetaMask's window.ethereum and most wallet SDKs). */
export interface Eip1193Provider {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
}

// ------------------------------------------------------------------ transport

class Transport {
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly fetchImpl: typeof fetch;

  constructor(opts: VeyaApiOptions) {
    this.baseUrl = (opts.baseUrl ?? DEFAULT_API_URL).replace(/\/+$/, "");
    this.apiKey = opts.apiKey;
    const f = opts.fetch ?? (globalThis as { fetch?: typeof fetch }).fetch;
    if (!f) throw new Error("No fetch available: pass opts.fetch");
    this.fetchImpl = f;
  }

  async request<T>(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<T> {
    if (!this.apiKey) throw new Error("This call needs an API key or session token (apiKey option)");
    const headers: Record<string, string> = { ...clientHeaders(), ...(init.headers ?? {}), accept: "application/json", authorization: `Bearer ${this.apiKey}` };
    if (init.body !== undefined) headers["content-type"] = "application/json";
    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method: init.method ?? "GET",
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
    const text = await res.text();
    let json: Record<string, unknown> = {};
    try {
      json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      json = { error: text.slice(0, 200) };
    }
    if (!res.ok) {
      const ra = Number(res.headers.get("retry-after"));
      throw new VeyaApiError(res.status, json, Number.isFinite(ra) && ra > 0 ? ra : undefined);
    }
    return json as T;
  }
}

const ID = /^[A-Za-z0-9_-]{1,128}$/; // UUIDs; no dots, so "../" can never reach the path
function seg(id: string): string {
  if (!ID.test(id)) throw new Error(`Invalid id: ${JSON.stringify(id).slice(0, 60)}`);
  return encodeURIComponent(id);
}
function newIdempotencyKey(prefix: string): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  const r = c?.randomUUID ? c.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}-${r}`.slice(0, 128);
}
function toTx(tx: WalletTx): { to: string; data: string; value: bigint } {
  return { to: tx.to, data: tx.data, value: BigInt(tx.value || "0") };
}

// ------------------------------------------------------------------ permissions

export class VeyaPermissions {
  constructor(private readonly t: Transport) {}

  /** Network, delegation contracts and whether permissions are enabled on this server. */
  async config(): Promise<Record<string, unknown>> {
    return this.t.request("/v1/permissions/config");
  }
  /** Is the signed-in wallet a smart account Veya can use? */
  async account(): Promise<{ ready: boolean; [k: string]: unknown }> {
    return this.t.request("/v1/permissions/account");
  }
  /** After the wallet itself sent the EIP-7702 upgrade: records it (checked on chain) and writes a receipt. */
  async confirmWalletUpgrade(txHash?: string): Promise<{ ready: boolean; receiptId: string; replay: boolean }> {
    return this.t.request("/v1/permissions/account/upgrade/confirm", { method: "POST", body: txHash ? { txHash } : {} });
  }
  async list(): Promise<{ grants: Grant[] }> {
    return this.t.request("/v1/permissions/grants");
  }
  async get(id: string): Promise<{ grant: Grant; onchain: { read: boolean; disabled?: boolean; availableThisPeriod?: string }; spends: unknown[]; receipts: ActivityReceipt[] }> {
    return this.t.request(`/v1/permissions/grants/${seg(id)}`);
  }
  /**
   * Legacy typed-sign grant. Switched off on the hosted API (HTTP 410, code LEGACY_GRANT_OFF) because wallets such as
   * MetaMask refuse to sign a raw delegation from a website. Use prepareMetaMask() or prepareAllowance().
   * @deprecated
   */
  async request(req: GrantRequest): Promise<{ grant: Grant; typedData: TypedDataPayload; receiptId: string }> {
    return this.t.request("/v1/permissions/grants", { method: "POST", body: req });
  }
  /** Legacy step 2 for request(). @deprecated Off on the hosted API (410 LEGACY_GRANT_OFF). */
  async submitSignature(id: string, signature: string): Promise<{ grant: Grant; replay: boolean; accountReady: boolean | null }> {
    return this.t.request(`/v1/permissions/grants/${seg(id)}/signature`, { method: "POST", body: { signature } });
  }
  /** Legacy request + sign + submit. @deprecated Off on the hosted API (410 LEGACY_GRANT_OFF); use grantWithMetaMask() or grantWithAllowance(). */
  async grantWithSigner(req: GrantRequest, signer: TypedDataSigner): Promise<{ grant: Grant; receiptId: string }> {
    const { grant, typedData, receiptId } = await this.request(req);
    const signature = await signer.signTypedData(typedData);
    const done = await this.submitSignature(grant.id, signature);
    return { grant: done.grant, receiptId };
  }
  /** Step 1 (MetaMask Advanced Permissions): Veya records the request and returns the exact wallet_requestExecutionPermissions params. Nothing is signed or spent. */
  async prepareMetaMask(req: MetaMaskPermissionRequest): Promise<MetaMaskPermissionPrepared> {
    return this.t.request("/v1/permissions/erc7715/prepare", { method: "POST", body: { ...req, asset: "native" } });
  }
  /** Step 2: the wallet's wallet_requestExecutionPermissions result. Veya checks it against the request and the permission becomes active. */
  async submitMetaMask(id: string, response: unknown): Promise<{ grant: Grant; replay: boolean; accountReady?: boolean | null }> {
    return this.t.request(`/v1/permissions/grants/${seg(id)}/erc7715`, { method: "POST", body: { response } });
  }
  /** Prepare, ask the user's wallet (it shows the limit in its own screen), then submit. */
  async grantWithMetaMask(req: MetaMaskPermissionRequest, provider: Eip1193Provider): Promise<{ grant: Grant; receiptId: string }> {
    const prep = await this.prepareMetaMask(req);
    const response = await provider.request({ method: prep.method, params: prep.params });
    const done = await this.submitMetaMask(prep.grant.id, response);
    return { grant: done.grant, receiptId: prep.receiptId };
  }
  /** Step 1 (any wallet): returns ONE approve(spender, totalCap) transaction for the user's wallet. */
  async prepareAllowance(req: AllowanceRequest): Promise<AllowancePrepared> {
    return this.t.request("/v1/permissions/allowance", { method: "POST", body: req });
  }
  /** Step 2: Veya reads the allowance on chain; the permission goes live only when the approved total is there. */
  async confirmAllowance(id: string, txHash?: string): Promise<{ grant: Grant; replay: boolean }> {
    return this.t.request(`/v1/permissions/grants/${seg(id)}/allowance/confirm`, { method: "POST", body: txHash ? { txHash } : {} });
  }
  /** Prepare, the user's wallet sends the approve, then confirm on chain. */
  async grantWithAllowance(req: AllowanceRequest, wallet: TxSender): Promise<{ grant: Grant; receiptId: string; txHash: string }> {
    const prep = await this.prepareAllowance(req);
    const txHash = await wallet.sendTransaction(toTx(prep.tx));
    const done = await this.confirmAllowance(prep.grant.id, txHash);
    return { grant: done.grant, receiptId: prep.receiptId, txHash };
  }
  /** Pays `amount` wei to an allowed `target` under the permission. Refused (with a receipt) if over the limit, paused or revoked. */
  async spend(id: string, input: { target: string; amount: string; callData?: string }, idempotencyKey = newIdempotencyKey("spend")): Promise<Record<string, unknown>> {
    return this.t.request(`/v1/permissions/grants/${seg(id)}/spend`, { method: "POST", body: input, headers: { "Idempotency-Key": idempotencyKey } });
  }
  /** Veya stops using it at once (reversible, not on chain). */
  async pause(id: string): Promise<{ grant: Grant }> {
    return this.t.request(`/v1/permissions/grants/${seg(id)}/pause`, { method: "POST", body: {} });
  }
  async resume(id: string): Promise<{ grant: Grant }> {
    return this.t.request(`/v1/permissions/grants/${seg(id)}/resume`, { method: "POST", body: {} });
  }
  /** Stops it in Veya and returns the revoke transaction the user's wallet must send. */
  async revoke(id: string): Promise<{ grant: Grant; tx: WalletTx | null; alreadyRevoked?: boolean; note?: string }> {
    return this.t.request(`/v1/permissions/grants/${seg(id)}/revoke`, { method: "POST", body: {} });
  }
  /** Reads the chain: `revokedOnChain` is true only once DelegationManager reports it disabled. */
  async confirmRevoke(id: string, txHash?: string): Promise<{ grant: Grant; revokedOnChain: boolean; note?: string }> {
    return this.t.request(`/v1/permissions/grants/${seg(id)}/revoke/confirm`, { method: "POST", body: txHash ? { txHash } : {} });
  }
  /** Revoke with the user's wallet: request → wallet sends → confirm on chain. */
  async revokeWithWallet(id: string, wallet: TxSender): Promise<{ revokedOnChain: boolean; txHash: string | null }> {
    const r = await this.revoke(id);
    if (!r.tx) return { revokedOnChain: !!r.alreadyRevoked, txHash: null };
    const txHash = await wallet.sendTransaction(toTx(r.tx));
    const c = await this.confirmRevoke(id, txHash);
    return { revokedOnChain: c.revokedOnChain, txHash };
  }
  /** Pause everything (or one agent), decline pending approvals, and get ONE revoke transaction for the wallet. */
  async emergencyStop(agentId?: string): Promise<EmergencyStopResult> {
    return this.t.request("/v1/permissions/emergency-stop", { method: "POST", body: agentId ? { agentId } : {} });
  }
  async confirmRevokeMany(grantIds: string[], txHash?: string): Promise<{ results: { id: string; revokedOnChain: boolean; status: string }[]; allRevoked: boolean }> {
    return this.t.request("/v1/permissions/revoke/confirm", { method: "POST", body: { grantIds, ...(txHash ? { txHash } : {}) } });
  }
  /** Emergency stop + the user's wallet sends the revoke(s) + on-chain confirmation. */
  async stopEverything(wallet: TxSender, agentId?: string): Promise<{ stop: EmergencyStopResult; txHashes: string[]; allRevoked: boolean }> {
    const stop = await this.emergencyStop(agentId);
    const txHashes: string[] = [];
    if (stop.paused.length === 0) return { stop, txHashes, allRevoked: true };
    let all = true;
    // Wallet delegations: one disable (or one batch) for all of them, or one transaction each.
    const delegationIds = stop.delegationGrantIds ?? stop.paused;
    if (stop.tx && delegationIds.length) {
      const hash = await wallet.sendTransaction(toTx(stop.tx));
      txHashes.push(hash);
      all = (await this.confirmRevokeMany(delegationIds, hash)).allRevoked && all;
    }
    for (const p of stop.perPermission ?? []) {
      const hash = await wallet.sendTransaction(toTx(p.tx));
      txHashes.push(hash);
      all = (await this.confirmRevoke(p.grantId, hash)).revokedOnChain && all;
    }
    // Token allowances end with approve(spender, 0).
    for (const a of stop.allowanceTxs ?? []) {
      const hash = await wallet.sendTransaction(toTx(a.tx));
      txHashes.push(hash);
      all = (await this.confirmRevokeMany(a.grantIds, hash)).allRevoked && all;
    }
    return { stop, txHashes, allRevoked: all };
  }
}

// ------------------------------------------------------------------ tasks

export class VeyaTasks {
  constructor(private readonly t: Transport) {}

  async config(): Promise<Record<string, unknown>> {
    return this.t.request("/v1/tasks/config");
  }
  async list(limit = 50): Promise<{ tasks: TaskQuote[] }> {
    return this.t.request(`/v1/tasks?limit=${Math.max(1, Math.min(200, Math.floor(limit)))}`);
  }
  /** Exact price before anything is spent. `approvalMessage` is what the user's wallet signs to approve. */
  async quote(question: string, maxSpendWei?: string): Promise<{ quote: TaskQuote; approvalMessage: string; receiptId: string }> {
    return this.t.request("/v1/tasks/quote", { method: "POST", body: { question, ...(maxSpendWei ? { maxSpendWei } : {}) } });
  }
  async get(id: string): Promise<{ quote: TaskQuote; approvalMessage: string | null; receipts: ActivityReceipt[]; [k: string]: unknown }> {
    return this.t.request(`/v1/tasks/${seg(id)}`);
  }
  /** `grantId`: pay from this wallet permission (permission funding mode). */
  async approve(id: string, signature: string, grantId?: string): Promise<{ quote: TaskQuote; replay: boolean; receiptId?: string }> {
    return this.t.request(`/v1/tasks/${seg(id)}/approve`, { method: "POST", body: { signature, ...(grantId ? { grantId } : {}) } });
  }
  /** Signs the task's approval message with the user's wallet, then approves. */
  async approveWithSigner(id: string, signer: MessageSigner, grantId?: string): Promise<{ quote: TaskQuote; replay: boolean; receiptId?: string }> {
    const { approvalMessage } = await this.get(id);
    if (!approvalMessage) throw new Error("This task is not waiting for approval");
    return this.approve(id, await signer.signMessage(approvalMessage), grantId);
  }
  /** Runs an approved task. Charges at most the quote; the rest is released. Safe to retry with the same key. */
  async run(id: string, idempotencyKey = newIdempotencyKey("run")): Promise<{ quote: TaskQuote; result: unknown; replay: boolean }> {
    return this.t.request(`/v1/tasks/${seg(id)}/run`, { method: "POST", body: {}, headers: { "Idempotency-Key": idempotencyKey } });
  }
  async cancel(id: string): Promise<{ quote: TaskQuote }> {
    return this.t.request(`/v1/tasks/${seg(id)}/cancel`, { method: "POST", body: {} });
  }
}

// ------------------------------------------------------------------ activity

export class VeyaActivity {
  constructor(private readonly t: Transport) {}

  /** Newest first. Pass `nextBefore` from the previous page as `before`. */
  async receipts(q: { limit?: number; before?: string; kind?: "permission" | "task_action" } = {}): Promise<{ receipts: ActivityReceipt[]; nextBefore: string | null }> {
    const p = new URLSearchParams();
    if (q.limit) p.set("limit", String(Math.max(1, Math.min(200, Math.floor(q.limit)))));
    if (q.before) p.set("before", q.before);
    if (q.kind) p.set("kind", q.kind);
    const qs = p.toString();
    return this.t.request(`/v1/activity/receipts${qs ? `?${qs}` : ""}`);
  }
}

/** One object for permissions, tasks, the receipts timeline and the public progress numbers. */
export class VeyaAgentControl {
  readonly permissions: VeyaPermissions;
  readonly tasks: VeyaTasks;
  readonly activity: VeyaActivity;
  /** Public `GET /v1/stats` (no key is sent for it). */
  readonly stats: VeyaStats;
  constructor(opts: VeyaApiOptions & { apiKey: string }) {
    const t = new Transport(opts);
    this.permissions = new VeyaPermissions(t);
    this.tasks = new VeyaTasks(t);
    this.activity = new VeyaActivity(t);
    this.stats = new VeyaStats({ baseUrl: opts.baseUrl, fetch: opts.fetch });
  }
}

/** True only when a public transaction backs the receipt. */
export function isOnChain(r: Pick<ActivityReceipt, "evidence" | "onChain">): boolean {
  return r.evidence === "on_chain" && Array.isArray(r.onChain) && r.onChain.length > 0;
}
