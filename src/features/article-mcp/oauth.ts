import "server-only";

import { OAuthError, OAuthErrorCode, type OAuthTokenVerifier } from "@modelcontextprotocol/server";
import { env, SITE_URL } from "@/constants";
import {
  MCP_AUTHORIZE_PATH,
  MCP_ENDPOINT_PATH,
  MCP_REGISTER_PATH,
  MCP_RESOURCE_METADATA_PATH,
  MCP_SCOPE,
  MCP_TOKEN_PATH,
} from "@/constants/mcp";
import type { AdminActor } from "@/features/admin/audit";
import { readMcpAccessToken } from "@/lib/mcp-connection";
import { prisma } from "@/lib/prisma";
import { parseAuthorizeRequest, type AuthorizeParams } from "./lib/authorize-request";

// Server ini berperan ganda: penerbit token (authorization server) sekaligus
// pemilik datanya (resource server). Alamatnya selalu dari `SITE_URL`, bukan dari
// header Host, karena agen membandingkannya persis dengan alamat yang ia tuju.
export const MCP_ISSUER = SITE_URL.origin;
export const MCP_RESOURCE_URL = `${MCP_ISSUER}${MCP_ENDPOINT_PATH}`;
export const MCP_RESOURCE_METADATA_URL = `${MCP_ISSUER}${MCP_RESOURCE_METADATA_PATH}`;

const METADATA_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, max-age=3600",
};

export function protectedResourceMetadataResponse() {
  return Response.json(
    {
      resource: MCP_RESOURCE_URL,
      resource_name: "Nihongofy Artikel",
      authorization_servers: [MCP_ISSUER],
      scopes_supported: [MCP_SCOPE],
      bearer_methods_supported: ["header"],
    },
    { headers: METADATA_HEADERS },
  );
}

export function authorizationServerMetadataResponse() {
  return Response.json(
    {
      issuer: MCP_ISSUER,
      authorization_endpoint: `${MCP_ISSUER}${MCP_AUTHORIZE_PATH}`,
      token_endpoint: `${MCP_ISSUER}${MCP_TOKEN_PATH}`,
      registration_endpoint: `${MCP_ISSUER}${MCP_REGISTER_PATH}`,
      response_types_supported: ["code"],
      response_modes_supported: ["query"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      scopes_supported: [MCP_SCOPE],
      authorization_response_iss_parameter_supported: true,
    },
    { headers: METADATA_HEADERS },
  );
}

export function readAuthorizeRequest(params: AuthorizeParams | null) {
  return parseAuthorizeRequest(params, {
    secret: env.SESSION_SECRET,
    issuer: MCP_ISSUER,
    resource: MCP_RESOURCE_URL,
  });
}

/** Role dibaca dari database setiap kali, jadi mencabut role admin langsung menutup aksesnya. */
export async function getMcpAdmin(userId: number): Promise<AdminActor | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, displayName: true, role: true },
  });
  return user?.role === "ADMIN"
    ? { user: { id: user.id, displayName: user.displayName } }
    : null;
}

export type McpAuthExtra = { actor: AdminActor; connectionId: string; clientName: string };

export const mcpTokenVerifier: OAuthTokenVerifier = {
  async verifyAccessToken(token) {
    const access = await readMcpAccessToken(token);
    const actor = access ? await getMcpAdmin(access.connection.userId) : null;
    if (!access || !actor)
      throw new OAuthError(OAuthErrorCode.InvalidToken, "Token is invalid, expired, or revoked.");
    const extra: McpAuthExtra = {
      actor,
      connectionId: access.connection.id,
      clientName: access.connection.clientName,
    };
    return {
      token,
      clientId: access.connection.clientId,
      scopes: [MCP_SCOPE],
      expiresAt: access.expiresAt,
      resource: new URL(MCP_RESOURCE_URL),
      extra,
    };
  },
};
