import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

// Identitas agen (client OAuth) untuk MCP artikel. Pendaftaran terbuka bagi siapa
// saja sesuai protokolnya, jadi tidak disimpan: nama dan alamat callback dibawa
// `client_id` itu sendiri dan ditandatangani server. Pendaftaran tidak memberi
// akses apa pun; aksesnya baru ada setelah admin menekan Izinkan.

/**
 * Alamat yang boleh menerima kode akses, selain loopback di komputer pengguna.
 * Tanpa daftar ini, tautan persetujuan buatan orang lain dapat mengirim kode
 * akses admin ke server mereka. Aplikasi baru ditambahkan di sini.
 */
export const ALLOWED_REDIRECT_URIS: readonly string[] = [
  "https://claude.ai/api/mcp/auth_callback",
  "https://claude.com/api/mcp/auth_callback",
];

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const CLIENT_ID_PREFIX = "nhc_";
const CLIENT_ID_MAX_LENGTH = 2_000;
const CLIENT_NAME_MAX_LENGTH = 60;
const DEFAULT_CLIENT_NAME = "Agen tanpa nama";

export type McpClient = { name: string; redirectUris: string[] };

const ClientPayloadSchema = z.tuple([
  z.string().min(1).max(CLIENT_NAME_MAX_LENGTH),
  z.array(z.string().max(500)).min(1).max(10),
]);

function parseUrl(value: string) {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

function loopbackUrl(value: string) {
  const url = parseUrl(value);
  if (!url || url.protocol !== "http:" || !LOOPBACK_HOSTS.has(url.hostname)) return null;
  if (url.username || url.password || url.hash) return null;
  return url;
}

export function isAllowedRedirectUri(value: string) {
  return ALLOWED_REDIRECT_URIS.includes(value) || loopbackUrl(value) !== null;
}

/** Port loopback diabaikan (RFC 8252): aplikasi memilih port kosong setiap kali login. */
export function matchesRedirectUri(registered: string, requested: string) {
  if (registered === requested) return isAllowedRedirectUri(requested);
  const left = loopbackUrl(registered);
  const right = loopbackUrl(requested);
  return Boolean(
    left &&
      right &&
      left.hostname === right.hostname &&
      left.pathname === right.pathname &&
      left.search === right.search,
  );
}

/** Tujuan kode akses dalam kata yang dapat dinilai admin di halaman persetujuan. */
export function describeRedirectUri(value: string) {
  return loopbackUrl(value) ? "aplikasi di komputer ini" : (parseUrl(value)?.hostname ?? value);
}

export function normalizeClientName(value: unknown) {
  if (typeof value !== "string") return DEFAULT_CLIENT_NAME;
  const name = value
    // Karakter kontrol dan pengubah arah teks dapat menyamarkan nama di layar persetujuan.
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, CLIENT_NAME_MAX_LENGTH)
    .trim();
  return name || DEFAULT_CLIENT_NAME;
}

/** Kunci terpisah dari JWT session, supaya tanda tangan keduanya tidak dapat dipertukarkan. */
function signature(payload: string, secret: string) {
  const key = createHmac("sha256", secret).update("nihongofy:mcp-client:v1").digest();
  return createHmac("sha256", key).update(payload).digest().subarray(0, 16).toString("base64url");
}

export function encodeClientId(client: McpClient, secret: string) {
  const payload = Buffer.from(JSON.stringify([client.name, client.redirectUris])).toString(
    "base64url",
  );
  return `${CLIENT_ID_PREFIX}${payload}.${signature(payload, secret)}`;
}

export function decodeClientId(clientId: string, secret: string): McpClient | null {
  if (clientId.length > CLIENT_ID_MAX_LENGTH || !clientId.startsWith(CLIENT_ID_PREFIX)) return null;
  const [payload, mac, ...rest] = clientId.slice(CLIENT_ID_PREFIX.length).split(".");
  if (!payload || !mac || rest.length > 0) return null;
  const expected = Buffer.from(signature(payload, secret));
  const received = Buffer.from(mac);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
  try {
    const parsed = ClientPayloadSchema.safeParse(
      JSON.parse(Buffer.from(payload, "base64url").toString("utf8")),
    );
    return parsed.success ? { name: parsed.data[0], redirectUris: parsed.data[1] } : null;
  } catch {
    return null;
  }
}

const RegistrationSchema = z.object({
  redirect_uris: z.array(z.string().max(500)).min(1).max(10),
  client_name: z.unknown().optional(),
});

export type RegistrationResult =
  | { ok: true; client: McpClient }
  | { ok: false; error: "invalid_client_metadata" | "invalid_redirect_uri"; description: string };

/**
 * Alamat callback di luar daftar dibuang, bukan membatalkan pendaftaran: sebagian
 * aplikasi mendaftarkan beberapa alamat sekaligus dan hanya memakai satu.
 */
export function parseClientRegistration(input: unknown): RegistrationResult {
  const parsed = RegistrationSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      error: "invalid_client_metadata",
      description: "redirect_uris is required and must list 1 to 10 URLs.",
    };
  const redirectUris = [...new Set(parsed.data.redirect_uris.filter(isAllowedRedirectUri))];
  if (redirectUris.length === 0)
    return {
      ok: false,
      error: "invalid_redirect_uri",
      description:
        "This server only accepts Claude's callback URLs and http loopback addresses (localhost).",
    };
  return { ok: true, client: { name: normalizeClientName(parsed.data.client_name), redirectUris } };
}

const CODE_VERIFIER_PATTERN = /^[A-Za-z0-9._~-]{43,128}$/;

export function verifyPkceS256(verifier: string, challenge: string) {
  if (!CODE_VERIFIER_PATTERN.test(verifier)) return false;
  const computed = Buffer.from(createHash("sha256").update(verifier).digest("base64url"));
  const expected = Buffer.from(challenge);
  return computed.length === expected.length && timingSafeEqual(computed, expected);
}
