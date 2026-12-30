import { requireBearerAuth } from "@modelcontextprotocol/server";
import { MCP_SCOPE } from "@/constants/mcp";
import {
  MCP_RESOURCE_METADATA_URL,
  MCP_RESOURCE_URL,
  mcpTokenVerifier,
} from "@/features/article-mcp/oauth";
import { serveMcpRequest } from "@/features/article-mcp/server";

// MCP artikel. Dikecualikan dari redirect login di src/proxy.ts karena agen
// memakai token, bukan cookie; semua permintaan tanpa token yang sah dijawab 401
// beserta alamat metadata login-nya.

const authenticate = requireBearerAuth({
  verifier: mcpTokenVerifier,
  requiredScopes: [MCP_SCOPE],
  resourceMetadataUrl: MCP_RESOURCE_METADATA_URL,
  expectedResource: new URL(MCP_RESOURCE_URL),
});

async function handle(request: Request) {
  const auth = await authenticate(request);
  if (auth instanceof Response) return auth;
  return serveMcpRequest(request, auth);
}

export { handle as DELETE, handle as GET, handle as POST };
