import { decodeClientId, describeRedirectUri, matchesRedirectUri } from "./oauth-client";

/** Parameter yang diteruskan dari alamat halaman persetujuan ke form-nya. */
export const AUTHORIZE_PARAMS = [
  "client_id",
  "redirect_uri",
  "response_type",
  "code_challenge",
  "code_challenge_method",
  "state",
  "scope",
  "resource",
] as const;

export type AuthorizeParams = Partial<Record<(typeof AUTHORIZE_PARAMS)[number], string>>;

export type AuthorizeRequest = {
  clientId: string;
  clientName: string;
  redirectUri: string;
  /** Tujuan kode akses, untuk ditampilkan. */
  destination: string;
  codeChallenge: string;
  state: string | null;
};

export type AuthorizeRequestResult =
  | { kind: "ok"; request: AuthorizeRequest }
  /** Agen atau alamatnya tidak dikenal: jangan pernah mengalihkan ke sana. */
  | { kind: "untrusted"; message: string }
  /** Agennya sah tetapi permintaannya salah: kesalahannya dikembalikan ke agen. */
  | { kind: "rejected"; redirectTo: string };

/** `null` bila ada parameter ganda, yang tidak diizinkan OAuth dan dapat menyamarkan nilai. */
export function readAuthorizeParams(
  source: Record<string, string | string[] | undefined>,
): AuthorizeParams | null {
  const params: AuthorizeParams = {};
  for (const name of AUTHORIZE_PARAMS) {
    const value = source[name];
    if (Array.isArray(value)) return null;
    if (value) params[name] = value;
  }
  return params;
}

export function authorizationResponseUrl(
  request: Pick<AuthorizeRequest, "redirectUri" | "state">,
  issuer: string,
  fields: { code: string } | { error: string; error_description?: string },
) {
  const url = new URL(request.redirectUri);
  for (const [name, value] of Object.entries(fields)) url.searchParams.set(name, value);
  if (request.state !== null) url.searchParams.set("state", request.state);
  // RFC 9207: agen dapat memastikan jawaban ini dari server yang ia tuju.
  url.searchParams.set("iss", issuer);
  return url.toString();
}

const sameResource = (left: string, right: string) =>
  left.replace(/\/$/, "") === right.replace(/\/$/, "");

export function parseAuthorizeRequest(
  params: AuthorizeParams | null,
  { secret, issuer, resource }: { secret: string; issuer: string; resource: string },
): AuthorizeRequestResult {
  const client = params?.client_id ? decodeClientId(params.client_id, secret) : null;
  if (!params?.client_id || !client)
    return {
      kind: "untrusted",
      message: "Permintaan ini tidak dikenali. Mulai lagi dari aplikasi agen kamu.",
    };
  const redirectUri = params.redirect_uri;
  if (!redirectUri || !client.redirectUris.some((uri) => matchesRedirectUri(uri, redirectUri)))
    return {
      kind: "untrusted",
      message: "Alamat tujuan permintaan ini tidak terdaftar, jadi akses tidak dapat diberikan.",
    };

  const state = params.state ?? null;
  const reject = (error: string, description: string): AuthorizeRequestResult => ({
    kind: "rejected",
    redirectTo: authorizationResponseUrl({ redirectUri, state }, issuer, {
      error,
      error_description: description,
    }),
  });
  if (params.response_type !== "code")
    return reject("unsupported_response_type", "Only response_type=code is supported.");
  if (params.code_challenge_method !== "S256" || !/^[A-Za-z0-9_-]{43}$/.test(params.code_challenge ?? ""))
    return reject("invalid_request", "PKCE with code_challenge_method=S256 is required.");
  if (params.resource && !sameResource(params.resource, resource))
    return reject("invalid_target", `This server only issues tokens for ${resource}.`);

  return {
    kind: "ok",
    request: {
      clientId: params.client_id,
      clientName: client.name,
      redirectUri,
      destination: describeRedirectUri(redirectUri),
      codeChallenge: params.code_challenge!,
      state,
    },
  };
}
