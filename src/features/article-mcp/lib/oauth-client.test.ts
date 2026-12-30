import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  authorizationResponseUrl,
  parseAuthorizeRequest,
  readAuthorizeParams,
  type AuthorizeParams,
} from "./authorize-request";
import {
  decodeClientId,
  encodeClientId,
  isAllowedRedirectUri,
  matchesRedirectUri,
  normalizeClientName,
  parseClientRegistration,
  verifyPkceS256,
} from "./oauth-client";

const SECRET = "rahasia-untuk-tes";
const CLAUDE = "https://claude.ai/api/mcp/auth_callback";
const server = { secret: SECRET, issuer: "https://situs.test", resource: "https://situs.test/api/mcp" };

describe("alamat callback agen", () => {
  it.each([CLAUDE, "http://localhost:3118/callback", "http://127.0.0.1/cb", "http://[::1]:9/cb"])(
    "menerima %s",
    (uri) => expect(isAllowedRedirectUri(uri)).toBe(true),
  );
  it.each([
    "https://jahat.test/callback",
    "https://claude.ai.jahat.test/api/mcp/auth_callback",
    "https://claude.ai/api/mcp/auth_callback?next=https://jahat.test",
    "https://localhost/callback",
    "http://localhost.jahat.test/callback",
    "http://localhost@jahat.test/callback",
    "http://user:pass@localhost/callback",
    "http://localhost/callback#x",
    "javascript:alert(1)",
    "bukan url",
  ])("menolak %s", (uri) => expect(isAllowedRedirectUri(uri)).toBe(false));

  it("mengabaikan port loopback, tetapi tidak host dan path-nya", () => {
    const registered = "http://localhost:3118/callback";
    expect(matchesRedirectUri(registered, "http://localhost:50000/callback")).toBe(true);
    expect(matchesRedirectUri(registered, "http://127.0.0.1:3118/callback")).toBe(false);
    expect(matchesRedirectUri(registered, "http://localhost:3118/lain")).toBe(false);
    expect(matchesRedirectUri(registered, CLAUDE)).toBe(false);
  });
});

describe("pendaftaran agen", () => {
  it("membuang callback di luar daftar dan menolak bila tidak ada yang tersisa", () => {
    expect(
      parseClientRegistration({ client_name: "Claude", redirect_uris: ["https://jahat.test", CLAUDE] }),
    ).toEqual({ ok: true, client: { name: "Claude", redirectUris: [CLAUDE] } });
    expect(parseClientRegistration({ redirect_uris: ["https://jahat.test"] })).toMatchObject({
      error: "invalid_redirect_uri",
    });
    for (const input of [null, {}, { redirect_uris: [] }, { redirect_uris: "x" }])
      expect(parseClientRegistration(input)).toMatchObject({ error: "invalid_client_metadata" });
  });

  it("membersihkan nama yang menyamar", () => {
    expect(normalizeClientName("Claude\u202e\u200b\n  Code")).toBe("Claude Code");
    expect(normalizeClientName("  ")).toBe("Agen tanpa nama");
    expect(normalizeClientName(12)).toBe("Agen tanpa nama");
    expect(normalizeClientName("a".repeat(100))).toHaveLength(60);
  });

  it("client_id tidak dapat diubah atau dipakai dengan secret lain", () => {
    const client = { name: "Claude", redirectUris: [CLAUDE] };
    const id = encodeClientId(client, SECRET);
    expect(decodeClientId(id, SECRET)).toEqual(client);
    expect(decodeClientId(id, "secret-lain")).toBeNull();
    const forged = Buffer.from(JSON.stringify(["Claude", ["http://localhost/x"]])).toString("base64url");
    expect(decodeClientId(`nhc_${forged}.${id.split(".")[1]}`, SECRET)).toBeNull();
    for (const broken of ["", "nhc_", "nhc_a.b", `${id}.x`, id.slice(4)])
      expect(decodeClientId(broken, SECRET)).toBeNull();
  });

  it("memeriksa PKCE S256", () => {
    const verifier = "v".repeat(43);
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    expect(verifyPkceS256(verifier, challenge)).toBe(true);
    expect(verifyPkceS256("w".repeat(43), challenge)).toBe(false);
    expect(verifyPkceS256("pendek", challenge)).toBe(false);
  });
});

describe("permintaan izin", () => {
  const valid: AuthorizeParams = {
    client_id: encodeClientId({ name: "Claude", redirectUris: [CLAUDE] }, SECRET),
    redirect_uri: CLAUDE,
    response_type: "code",
    code_challenge: "c".repeat(43),
    code_challenge_method: "S256",
    state: "abc&d=e",
    resource: "https://situs.test/api/mcp",
  };

  it("diterima bila lengkap", () => {
    expect(parseAuthorizeRequest(valid, server)).toMatchObject({
      kind: "ok",
      request: { clientName: "Claude", destination: "claude.ai", state: "abc&d=e" },
    });
  });

  it("tidak pernah mengalihkan ke alamat yang tidak terdaftar", () => {
    for (const params of [
      null,
      {},
      { ...valid, client_id: "nhc_palsu.x" },
      { ...valid, redirect_uri: "https://jahat.test" },
      { ...valid, redirect_uri: "http://localhost/callback" },
      { ...valid, redirect_uri: undefined },
    ])
      expect(parseAuthorizeRequest(params, server).kind).toBe("untrusted");
  });

  it.each([
    ["unsupported_response_type", { response_type: "token" }],
    ["invalid_request", { code_challenge_method: "plain" }],
    ["invalid_request", { code_challenge: undefined }],
    ["invalid_target", { resource: "https://lain.test/api/mcp" }],
  ])("mengembalikan %s ke agen", (error, change) => {
    const result = parseAuthorizeRequest({ ...valid, ...change }, server);
    if (result.kind !== "rejected") throw new Error(result.kind);
    const url = new URL(result.redirectTo);
    expect(url.origin + url.pathname).toBe(CLAUDE);
    expect(url.searchParams.get("error")).toBe(error);
    expect(url.searchParams.get("state")).toBe("abc&d=e");
  });

  it("menolak parameter ganda", () => {
    expect(readAuthorizeParams({ client_id: ["a", "b"] })).toBeNull();
    expect(readAuthorizeParams({ client_id: "a", lain: ["x", "y"] })).toEqual({ client_id: "a" });
  });

  it("menyertakan state dan iss pada jawaban", () => {
    const url = new URL(
      authorizationResponseUrl({ redirectUri: CLAUDE, state: "s" }, server.issuer, { code: "k" }),
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({ code: "k", state: "s", iss: server.issuer });
  });
});
