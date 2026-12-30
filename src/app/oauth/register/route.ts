import { env } from "@/constants";
import { encodeClientId, parseClientRegistration } from "@/features/article-mcp/lib/oauth-client";

// Pendaftaran agen (RFC 7591), terbuka tanpa login. Tidak menyimpan apa pun:
// `client_id` membawa datanya sendiri dan ditandatangani server.

const MAX_BODY_BYTES = 16 * 1024;
const HEADERS = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  let body: unknown = null;
  const text = await request.text();
  if (text.length <= MAX_BODY_BYTES) {
    try {
      body = JSON.parse(text);
    } catch {
      // Diperlakukan sebagai data tidak valid di bawah.
    }
  }
  const result = parseClientRegistration(body);
  if (!result.ok)
    return Response.json(
      { error: result.error, error_description: result.description },
      { status: 400, headers: HEADERS },
    );
  return Response.json(
    {
      client_id: encodeClientId(result.client, env.SESSION_SECRET),
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: result.client.name,
      redirect_uris: result.client.redirectUris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    },
    { status: 201, headers: HEADERS },
  );
}
