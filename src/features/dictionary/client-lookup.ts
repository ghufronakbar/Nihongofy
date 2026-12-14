import type { DictionaryResponse } from "./types";

export const DICTIONARY_LOOKUP_PATH = "/api/dictionary/lookup";

export const DICTIONARY_UNAVAILABLE: DictionaryResponse = {
  ok: false,
  code: "unavailable",
  message: "Kamus belum dapat dimuat. Coba lagi.",
};

const FAILURE_CODES = new Set(["disabled", "invalid", "busy", "unavailable"]);

// Respons dari jaringan tetap dicek bentuknya: halaman error proxy/CDN, body
// kosong, atau JSON lain tidak boleh sampai ke UI sebagai hasil kamus.
function isDictionaryResponse(value: unknown): value is DictionaryResponse {
  if (typeof value !== "object" || value === null || !("ok" in value)) return false;
  if (value.ok === true) {
    return "result" in value && typeof value.result === "object" && value.result !== null &&
      "hits" in value.result && Array.isArray(value.result.hits);
  }
  return value.ok === false && "code" in value && typeof value.code === "string" && FAILURE_CODES.has(value.code) &&
    "message" in value && typeof value.message === "string";
}

export async function requestDictionaryLookup(query: string, signal?: AbortSignal): Promise<DictionaryResponse> {
  try {
    const response = await fetch(DICTIONARY_LOOKUP_PATH, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
      cache: "no-store",
      credentials: "same-origin",
      signal,
    });
    const body: unknown = await response.json();
    return isDictionaryResponse(body) ? body : DICTIONARY_UNAVAILABLE;
  } catch {
    return DICTIONARY_UNAVAILABLE;
  }
}
