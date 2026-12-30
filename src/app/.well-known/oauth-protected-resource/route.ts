import { protectedResourceMetadataResponse } from "@/features/article-mcp/oauth";

// Cadangan untuk agen yang mencari metadata di akar domain, bukan mengikuti
// alamat pada header `WWW-Authenticate`. Isinya sama dan dirender saat build.
export const dynamic = "force-static";

export const GET = protectedResourceMetadataResponse;
