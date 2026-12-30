import { MCP_SCOPE } from "@/constants/mcp";
import { getMcpAdmin, MCP_RESOURCE_URL } from "@/features/article-mcp/oauth";
import { verifyPkceS256 } from "@/features/article-mcp/lib/oauth-client";
import {
  consumeMcpAuthorizationCode,
  createMcpConnection,
  rotateMcpRefreshToken,
  type McpTokens,
} from "@/lib/mcp-connection";
import { reportServerError } from "@/lib/server-logger";

// Menukar kode persetujuan atau refresh token menjadi token akses. Client-nya
// publik (tanpa secret), jadi yang dibuktikan adalah kode sekali pakai + PKCE,
// atau refresh token yang berganti setiap dipakai.

const MAX_BODY_BYTES = 16 * 1024;
const HEADERS = { "Cache-Control": "no-store", Pragma: "no-cache" };

function fail(error: string, description: string, status = 400) {
  return Response.json({ error, error_description: description }, { status, headers: HEADERS });
}

function succeed(tokens: McpTokens) {
  return Response.json(
    {
      access_token: tokens.accessToken,
      token_type: "Bearer",
      expires_in: tokens.expiresIn,
      refresh_token: tokens.refreshToken,
      scope: MCP_SCOPE,
    },
    { headers: HEADERS },
  );
}

async function exchangeCode(form: URLSearchParams, clientId: string) {
  const grant = await consumeMcpAuthorizationCode(form.get("code") ?? "");
  if (
    !grant ||
    grant.clientId !== clientId ||
    grant.redirectUri !== form.get("redirect_uri") ||
    !verifyPkceS256(form.get("code_verifier") ?? "", grant.codeChallenge) ||
    !(await getMcpAdmin(grant.userId))
  )
    return fail("invalid_grant", "The authorization code is invalid, expired, or already used.");
  return succeed(await createMcpConnection(grant));
}

async function refresh(form: URLSearchParams, clientId: string) {
  const tokens = await rotateMcpRefreshToken(
    form.get("refresh_token") ?? "",
    clientId,
    async (userId) => (await getMcpAdmin(userId)) !== null,
  );
  return tokens
    ? succeed(tokens)
    : fail("invalid_grant", "The refresh token is invalid, expired, or revoked.");
}

export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return fail("invalid_request", "Request body is too large.");
  const form = new URLSearchParams(text);

  const clientId = form.get("client_id");
  if (!clientId) return fail("invalid_client", "client_id is required.", 401);
  const resource = form.get("resource");
  if (resource && resource.replace(/\/$/, "") !== MCP_RESOURCE_URL)
    return fail("invalid_target", `This server only issues tokens for ${MCP_RESOURCE_URL}.`);

  try {
    switch (form.get("grant_type")) {
      case "authorization_code":
        return await exchangeCode(form, clientId);
      case "refresh_token":
        return await refresh(form, clientId);
      default:
        return fail("unsupported_grant_type", "Use authorization_code or refresh_token.");
    }
  } catch (error) {
    // 5xx, bukan `invalid_grant`: agen akan mencoba lagi, bukan meminta login ulang.
    reportServerError("mcp.token.failed", error);
    return fail("server_error", "The token could not be issued. Try again.", 503);
  }
}
