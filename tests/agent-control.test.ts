import { describe, expect, it } from "vitest";
import { VeyaAgentControl, VeyaApiError, isOnChain } from "../src/index.js";

type Call = { url: string; method: string; headers: Record<string, string>; body: unknown };
function fakeApi(routes: Record<string, (c: Call) => [number, unknown]>) {
  const calls: Call[] = [];
  const f = (async (url: string, init: RequestInit = {}) => {
    const c: Call = { url, method: init.method ?? "GET", headers: (init.headers ?? {}) as Record<string, string>, body: init.body ? JSON.parse(String(init.body)) : undefined };
    calls.push(c);
    const path = url.replace("https://api.test", "");
    const key = `${c.method} ${path}`;
    const h = routes[key];
    const [status, body] = h ? h(c) : [404, { error: "no route", code: "NOT_FOUND" }];
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;
  return { f, calls };
}
const td = { domain: { name: "DelegationManager" }, types: { Delegation: [] }, primaryType: "Delegation", message: { delegate: "0xabc" } };
const tx = { to: "0x00000000000000000000000000000000000000aa", data: "0x1234", value: "0", chainId: 46630 };

describe("VeyaAgentControl", () => {
  it("grants with the user's own signer: request → sign typed data → submit", async () => {
    const { f, calls } = fakeApi({
      "POST /v1/permissions/grants": () => [200, { grant: { id: "g1", status: "requested" }, typedData: td, receiptId: "r1" }],
      "POST /v1/permissions/grants/g1/signature": () => [200, { grant: { id: "g1", status: "active" }, replay: false, accountReady: true }],
    });
    const v = new VeyaAgentControl({ baseUrl: "https://api.test", apiKey: "veya_dev_x", fetch: f });
    let signed: unknown = null;
    const out = await v.permissions.grantWithSigner(
      { agentId: "bot", asset: "native", periodAmount: "1000", periodSec: 86400, targets: ["0x00000000000000000000000000000000000000aa"], expiresAt: 2_000_000_000 },
      { signTypedData: async (t) => { signed = t; return "0xsig"; } },
    );
    expect(signed).toEqual(td);
    expect(out.grant.status).toBe("active");
    expect(calls[1].body).toEqual({ signature: "0xsig" });
    expect(calls[0].headers.authorization).toBe("Bearer veya_dev_x");
  });

  it("spend and run always send an Idempotency-Key", async () => {
    const { f, calls } = fakeApi({
      "POST /v1/permissions/grants/g1/spend": () => [402, { error: "over the limit", code: "OVER_CAP", receiptId: "r9" }],
      "POST /v1/tasks/t1/run": () => [200, { quote: { id: "t1", status: "settled" }, result: null, replay: false }],
    });
    const v = new VeyaAgentControl({ baseUrl: "https://api.test", apiKey: "k", fetch: f });
    const err = await v.permissions.spend("g1", { target: "0xaa", amount: "1" }).catch((e) => e);
    expect(err).toBeInstanceOf(VeyaApiError);
    expect(err.code).toBe("OVER_CAP");
    expect(err.body.receiptId).toBe("r9");
    await v.tasks.run("t1");
    expect(calls[0].headers["Idempotency-Key"]).toMatch(/^spend-/);
    expect(calls[1].headers["Idempotency-Key"]).toMatch(/^run-/);
  });

  it("approveWithSigner signs the server's approval message with the user's wallet", async () => {
    const { f, calls } = fakeApi({
      "GET /v1/tasks/t1": () => [200, { quote: { id: "t1" }, approvalMessage: "Approve task t1 for at most 2589000000000 wei", receipts: [] }],
      "POST /v1/tasks/t1/approve": () => [200, { quote: { id: "t1", status: "reserved" }, replay: false }],
    });
    const v = new VeyaAgentControl({ baseUrl: "https://api.test", apiKey: "k", fetch: f });
    let msg = "";
    await v.tasks.approveWithSigner("t1", { getAddress: async () => "0x1", signMessage: async (m) => { msg = m; return "0xs"; } }, "g1");
    expect(msg).toContain("Approve task t1");
    expect(calls[1].body).toEqual({ signature: "0xs", grantId: "g1" });
  });

  it("stopEverything: one batch tx from the user's wallet, then confirms on chain", async () => {
    const { f, calls } = fakeApi({
      "POST /v1/permissions/emergency-stop": () => [200, { scope: "all_agents", paused: ["g1", "g2"], closedUnsigned: 0, declinedTasks: 1, txKind: "batch", tx, perPermission: [], receiptId: "r", note: "" }],
      "POST /v1/permissions/revoke/confirm": () => [200, { results: [], allRevoked: true }],
    });
    const v = new VeyaAgentControl({ baseUrl: "https://api.test", apiKey: "k", fetch: f });
    const sent: unknown[] = [];
    const out = await v.permissions.stopEverything({ sendTransaction: async (t) => { sent.push(t); return "0x" + "11".repeat(32); } });
    expect(sent).toEqual([{ to: tx.to, data: tx.data, value: 0n }]);
    expect(out.allRevoked).toBe(true);
    expect(calls[1].body).toEqual({ grantIds: ["g1", "g2"], txHash: "0x" + "11".repeat(32) });
  });

  it("activity receipts paginate and isOnChain needs a real tx", async () => {
    const { f, calls } = fakeApi({
      "GET /v1/activity/receipts?limit=20&before=c1&kind=permission": () => [200, { receipts: [], nextBefore: null }],
    });
    const v = new VeyaAgentControl({ baseUrl: "https://api.test", apiKey: "k", fetch: f });
    await v.activity.receipts({ limit: 20, before: "c1", kind: "permission" });
    expect(calls).toHaveLength(1);
    expect(isOnChain({ evidence: "on_chain", onChain: [] })).toBe(false);
    expect(isOnChain({ evidence: "recorded_by_veya", onChain: [] })).toBe(false);
    expect(isOnChain({ evidence: "on_chain", onChain: [{ label: "Payment", txHash: "0x1", explorerUrl: "" }] })).toBe(true);
  });

  it("rejects path-injection ids and needs an API key", async () => {
    const { f } = fakeApi({});
    const v = new VeyaAgentControl({ baseUrl: "https://api.test", apiKey: "k", fetch: f });
    await expect(v.permissions.get("../admin")).rejects.toThrow(/Invalid id/);
    const noKey = new VeyaAgentControl({ baseUrl: "https://api.test", apiKey: "", fetch: f });
    await expect(noKey.tasks.list()).rejects.toThrow(/API key/);
  });
});
