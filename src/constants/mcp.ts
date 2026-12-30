// Konstanta MCP artikel yang dipakai bersama halaman, route, dan tes. Tidak
// membaca `env`, jadi aman diimpor dari mana saja.

export const MCP_ENDPOINT_PATH = "/api/mcp";
export const MCP_AUTHORIZE_PATH = "/oauth/authorize";
export const MCP_TOKEN_PATH = "/oauth/token";
export const MCP_REGISTER_PATH = "/oauth/register";
// RFC 9728: path resource disisipkan setelah segmen well-known.
export const MCP_RESOURCE_METADATA_PATH = `/.well-known/oauth-protected-resource${MCP_ENDPOINT_PATH}`;

/** Satu-satunya izin: membaca dan mengelola artikel. */
export const MCP_SCOPE = "articles";

export const MCP_AUTHORIZATION_CODE_TTL_SECONDS = 2 * 60;
export const MCP_ACCESS_TOKEN_TTL_SECONDS = 60 * 60;
// Diperpanjang setiap kali agen memperbarui tokennya. Agen yang tidak dipakai
// selama ini harus dihubungkan ulang.
export const MCP_REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;
export const MCP_MAX_CONNECTIONS_PER_USER = 10;

// Agen yang berulang-ulang gagal atau salah instruksi tidak boleh memenuhi
// tabel artikel, audit, dan bucket gambar.
export const MCP_WRITE_RATE_LIMITS = [
  { seconds: 60 * 60, max: 60 },
  { seconds: 24 * 60 * 60, max: 300 },
] as const;
export const MCP_IMAGE_UPLOAD_RATE_LIMITS = [
  { seconds: 60 * 60, max: 40 },
  { seconds: 24 * 60 * 60, max: 150 },
] as const;
