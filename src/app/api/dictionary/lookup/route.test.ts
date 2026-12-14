import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DictionaryResponse } from "@/features/dictionary/types";

const mocks = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock("@/features/dictionary/service", () => ({ lookupDictionaryRequest: mocks.lookup }));
import { POST } from "./route";

const ok: DictionaryResponse = {
  ok: true,
  result: { query: "勉強", version: "v", sourceDate: "2026-10-12", language: "eng", hits: [], truncated: false },
};

function post(body: string, headers: Record<string, string> = {}) {
  return POST(new Request("https://example.test/api/dictionary/lookup", { method: "POST", body, headers }));
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.lookup.mockResolvedValue(ok);
});

describe("POST /api/dictionary/lookup", () => {
  it("passes the query and forwarded address to the service, never caching the answer", async () => {
    const response = await post(JSON.stringify({ query: "勉強" }), { "x-forwarded-for": "203.0.113.1" });
    expect(mocks.lookup).toHaveBeenCalledWith("勉強", "203.0.113.1");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual(ok);
  });

  it("hands malformed bodies to the service as an empty query, so the flag is still checked first", async () => {
    await post("not json");
    await post(JSON.stringify(["勉強"]));
    await post(JSON.stringify({ text: "勉強" }));
    expect(mocks.lookup.mock.calls.map((call) => call[0])).toEqual([null, null, null]);
  });

  it.each([
    [{ ok: false, code: "disabled", message: "off" }, 404],
    [{ ok: false, code: "invalid", message: "bad" }, 400],
    [{ ok: false, code: "unavailable", message: "down" }, 503],
  ] satisfies [DictionaryResponse, number][])("maps %o to HTTP %i", async (result, status) => {
    mocks.lookup.mockResolvedValueOnce(result);
    const response = await post(JSON.stringify({ query: "勉強" }));
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual(result);
  });

  it("returns 429 with Retry-After when the limiter denies the request", async () => {
    mocks.lookup.mockResolvedValueOnce({ ok: false, code: "busy", message: "wait", retryAfterSeconds: 27 });
    const response = await post(JSON.stringify({ query: "勉強" }));
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("27");
  });
});
