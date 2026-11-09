/**
 * Public progress numbers from the VEYA API (`GET /v1/stats`). No key needed.
 *
 * Every figure carries:
 *   - `source`: "on_chain" (each counted item has a Robinhood Chain transaction hash), "read_from_chain"
 *     (read from Robinhood Chain), or "recorded_by_veya" (Veya's own record, nothing on chain backs it);
 *   - `network`: "mainnet" | "testnet" (one network per reply, never mixed), or "all_networks" for
 *     request counters that are not split by network;
 *   - `asOf`: ISO time the numbers were counted.
 * Zero is 0. Dev/test rows are left out and counted under `notCounted`. Counts only: no wallets or task text.
 */
import { DEFAULT_API_URL, VeyaApiError, clientHeaders, type VeyaApiOptions } from "./tiers.js";

export type StatSource = "on_chain" | "read_from_chain" | "recorded_by_veya";
export type StatsNetworkName = "mainnet" | "testnet";

export interface StatFigure<T = number> {
  value: T;
  source: StatSource;
  network: StatsNetworkName | "all_networks";
  asOf: string;
}

export interface CallWindows {
  total: number;
  last24h: number;
  last7d: number;
  last30d: number;
}

export interface StatsDailyPoint {
  date: string;
  receipts: number;
  allowed: number;
  blocked: number;
  permissionsGranted: number;
  payments: number;
  /** Wei, decimal string. */
  paymentWei: string;
  newWallets: number;
}

export interface VeyaProgressStats {
  schema: "veya.stats.v1";
  network: { name: StatsNetworkName; label: string; chainId: 4663 | 46630; testnet: boolean };
  asOf: string;
  cacheSeconds: number;
  sources: Record<StatSource, string>;
  totals: {
    agents: { registered: StatFigure; registeredOnChain: StatFigure; withWalletPermission: StatFigure };
    permissions: {
      granted: StatFigure;
      active: StatFigure;
      paused: StatFigure;
      revoked: StatFigure;
      revokedOnChain: StatFigure;
      awaitingSignature: StatFigure;
      expired: StatFigure;
    };
    receipts: {
      total: StatFigure;
      onChain: StatFigure;
      recordedByVeya: StatFigure;
      fingerprintAnchored: StatFigure;
      byKind: { permission: StatFigure; task_action: StatFigure };
      byAction: Record<string, StatFigure>;
      indexedFromChain: StatFigure;
    };
    actions: { allowed: StatFigure; blocked: StatFigure; topBlockReasons: { code: string; count: number }[] };
    approvals: { approved: StatFigure; declined: StatFigure; emergencyStops: StatFigure };
    payments: { count: StatFigure; volumeWei: StatFigure<string>; volumeEth: StatFigure<string>; refused: StatFigure; asset: "ETH" };
    wallets: { unique: StatFigure; upgradedToSmartAccount: StatFigure };
    proofs: { verified: StatFigure | null };
    calls: {
      api: StatFigure<CallWindows> | null;
      sdk: StatFigure<CallWindows> | null;
      mcpToBackend: StatFigure<CallWindows> | null;
      mcpToolCalls: StatFigure<CallWindows> | null;
    };
  };
  daily: StatsDailyPoint[];
  notCounted: {
    devTest: { receipts: number; permissions: number; payments: number; agents: number; reasons: Record<string, number>; note: string };
    networkNotRecorded: { receipts: number; note: string };
    /** Known team/test wallets: left out of every total and counted only here. */
    excludedTeamTest?: { wallets: number; receipts: number; permissions: number; payments: number; paymentWei: string; note: string };
  };
  notes: string[];
}

export class VeyaStats {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(opts: Omit<VeyaApiOptions, "apiKey"> = {}) {
    this.baseUrl = (opts.baseUrl ?? DEFAULT_API_URL).replace(/\/+$/, "");
    const f = opts.fetch ?? (globalThis as { fetch?: typeof fetch }).fetch;
    if (!f) throw new Error("No fetch available: pass opts.fetch");
    this.fetchImpl = f;
  }

  /** Progress numbers for one network. Omit `network` for the API's own network (production: mainnet). */
  async get(network?: StatsNetworkName): Promise<VeyaProgressStats> {
    if (network !== undefined && network !== "mainnet" && network !== "testnet") throw new Error("network must be mainnet or testnet");
    const res = await this.fetchImpl(`${this.baseUrl}/v1/stats${network ? `?network=${network}` : ""}`, {
      headers: { accept: "application/json", ...clientHeaders() },
    });
    const text = await res.text();
    let json: Record<string, unknown> = {};
    try {
      json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      json = { error: text.slice(0, 200) };
    }
    if (!res.ok) throw new VeyaApiError(res.status, json);
    return json as unknown as VeyaProgressStats;
  }
}

/** One-call helper: `await getStats({ network: "testnet" })`. */
export async function getStats(opts: Omit<VeyaApiOptions, "apiKey"> & { network?: StatsNetworkName } = {}): Promise<VeyaProgressStats> {
  return new VeyaStats(opts).get(opts.network);
}
