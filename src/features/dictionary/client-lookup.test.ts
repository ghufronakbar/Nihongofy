import { afterEach, describe, expect, it, vi } from "vitest";
import { DICTIONARY_LOOKUP_PATH, DICTIONARY_UNAVAILABLE, requestDictionaryLookup } from "./client-lookup";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);
afterEach(() => fetchMock.mockReset());

const jsonResponse = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("requestDictionaryLookup", () => {
  it("POSTs the query as JSON, keeping it out of the URL", async () => {
    const result = { ok: true, result: { query: "勉強", version: "v", sourceDate: "d", language: "eng", hits: [], truncated: false } };
    fetchMock.mockResolvedValueOnce(jsonResponse(result));
    expect(await requestDictionaryLookup("勉強")).toEqual(result);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(DICTIONARY_LOOKUP_PATH);
    expect(init).toMatchObject({ method: "POST", body: JSON.stringify({ query: "勉強" }) });
  });

  it("passes server refusals through, including non-200 statuses", async () => {
    const busy = { ok: false, code: "busy", message: "Terlalu banyak pencarian.", retryAfterSeconds: 27 };
    fetchMock.mockResolvedValueOnce(jsonResponse(busy, 429));
    expect(await requestDictionaryLookup("勉強")).toEqual(busy);
  });

  it("turns network errors, aborts, non-JSON and unexpected JSON into 'unavailable'", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    fetchMock.mockRejectedValueOnce(new DOMException("aborted", "AbortError"));
    fetchMock.mockResolvedValueOnce(new Response("<html>Gateway timeout</html>", { status: 504 }));
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true, result: { hits: "nope" } }));
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: false, code: "teapot", message: "x" }));
    for (let i = 0; i < 5; i++) expect(await requestDictionaryLookup("勉強")).toEqual(DICTIONARY_UNAVAILABLE);
  });
});
