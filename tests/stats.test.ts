import { describe, expect, it } from "vitest";
import { SDK_CLIENT_ID, SDK_VERSION, VeyaStats, getStats, VeyaApiError } from "../src/index.js";

function fakeFetch(body: unknown, status = 200) {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const f = (async (url: string, init?: RequestInit) => {
    calls.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;
  return { f, calls };
}

describe("VeyaStats", () => {
  it("client id follows the package version", () => {
    expect(SDK_CLIENT_ID).toBe(`sdk/${SDK_VERSION}`);
  });

  it("reads GET /v1/stats with the network query and the client header, no key", async () => {
    const { f, calls } = fakeFetch({ schema: "veya.stats.v1", network: { name: "testnet", chainId: 46630 } });
    const s = await getStats({ baseUrl: "https://api.example/", fetch: f, network: "testnet" });
    expect(s.schema).toBe("veya.stats.v1");
    expect(calls[0].url).toBe("https://api.example/v1/stats?network=testnet");
    expect(calls[0].headers["x-veya-client"]).toBe(SDK_CLIENT_ID);
    expect(calls[0].headers.authorization).toBeUndefined();
  });

  it("omits the query for the API's own network and maps errors", async () => {
    const ok = fakeFetch({ schema: "veya.stats.v1" });
    await new VeyaStats({ baseUrl: "https://api.example", fetch: ok.f }).get();
    expect(ok.calls[0].url).toBe("https://api.example/v1/stats");
    const bad = fakeFetch({ error: "network must be mainnet or testnet", code: "INVALID_NETWORK" }, 400);
    await expect(new VeyaStats({ fetch: bad.f }).get()).rejects.toBeInstanceOf(VeyaApiError);
    // @ts-expect-error invalid on purpose
    await expect(new VeyaStats({ fetch: ok.f }).get("devnet")).rejects.toThrow(/mainnet or testnet/);
  });
});
