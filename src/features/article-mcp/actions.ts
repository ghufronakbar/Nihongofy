"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { recordAdminAction } from "@/features/admin/audit";
import { MCP_AUTHORIZE_PATH } from "@/constants/mcp";
import { destroySession, requireAdmin } from "@/lib/auth";
import {
  createMcpAuthorizationCode,
  revokeAllMcpConnections,
  revokeMcpConnection,
} from "@/lib/mcp-connection";
import { authorizationResponseUrl, readAuthorizeParams } from "./lib/authorize-request";
import { MCP_ISSUER, readAuthorizeRequest } from "./oauth";

function authorizeParamsFrom(formData: FormData) {
  const source: Record<string, string | string[]> = {};
  for (const name of new Set(formData.keys())) {
    const values = formData.getAll(name).filter((value) => typeof value === "string");
    source[name] = values.length === 1 ? values[0]! : values;
  }
  return readAuthorizeParams(source);
}

/**
 * Jawaban admin di halaman persetujuan. Parameter dari form diperiksa ulang
 * seluruhnya; yang tampil di halaman tidak dipercaya.
 */
export async function decideMcpAccessAction(formData: FormData) {
  const sessionUser = await requireAdmin();
  const result = readAuthorizeRequest(authorizeParamsFrom(formData));
  if (result.kind === "untrusted") redirect(MCP_AUTHORIZE_PATH);
  if (result.kind === "rejected") redirect(result.redirectTo);

  const { request } = result;
  if (formData.get("decision") !== "allow")
    redirect(authorizationResponseUrl(request, MCP_ISSUER, { error: "access_denied" }));

  const code = await createMcpAuthorizationCode({
    userId: sessionUser.user.id,
    clientId: request.clientId,
    clientName: request.clientName,
    destination: request.destination,
    redirectUri: request.redirectUri,
    codeChallenge: request.codeChallenge,
  });
  await recordAdminAction({
    actor: sessionUser,
    action: "mcp.connect",
    targetType: "mcp",
    summary: `Mengizinkan agen ${request.clientName} (${request.destination}) mengelola artikel.`,
  });
  redirect(authorizationResponseUrl(request, MCP_ISSUER, { code }));
}

/** Keluar dari akun yang bukan admin, lalu kembali ke permintaan yang sama. */
export async function switchMcpAccountAction(formData: FormData) {
  const params = new URLSearchParams(
    (authorizeParamsFrom(formData) ?? {}) as Record<string, string>,
  );
  await destroySession();
  redirect(`/login?next=${encodeURIComponent(`${MCP_AUTHORIZE_PATH}?${params}`)}`);
}

const RevokeSchema = z.object({ connectionId: z.string().regex(/^[A-Za-z0-9_-]{16}$/) });

export type McpConnectionActionResult = { ok: boolean; message: string };

export async function revokeMcpConnectionAction(
  input: z.infer<typeof RevokeSchema>,
): Promise<McpConnectionActionResult> {
  const sessionUser = await requireAdmin();
  const parsed = RevokeSchema.safeParse(input);
  const connection = parsed.success
    ? await revokeMcpConnection(sessionUser.user.id, parsed.data.connectionId)
    : null;
  revalidatePath("/admin/article/mcp");
  if (!connection) return { ok: false, message: "Agen ini sudah tidak terhubung." };
  await recordAdminAction({
    actor: sessionUser,
    action: "mcp.revoke",
    targetType: "mcp",
    targetId: connection.id,
    summary: `Mencabut akses agen ${connection.clientName}.`,
  });
  return { ok: true, message: `Akses ${connection.clientName} dicabut.` };
}

export async function revokeAllMcpConnectionsAction(): Promise<McpConnectionActionResult> {
  const sessionUser = await requireAdmin();
  await revokeAllMcpConnections(sessionUser.user.id);
  await recordAdminAction({
    actor: sessionUser,
    action: "mcp.revoke_all",
    targetType: "mcp",
    summary: "Mencabut akses semua agen.",
  });
  revalidatePath("/admin/article/mcp");
  return { ok: true, message: "Akses semua agen dicabut." };
}
