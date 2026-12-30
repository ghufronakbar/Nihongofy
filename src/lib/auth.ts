import "server-only";

import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { MAX_ACTIVE_SESSIONS, SESSION_COOKIE_NAME, SESSION_DURATION_SECONDS } from "@/constants";
import { redis } from "@/lib/redis";
import { prisma } from "@/lib/prisma";
import { revokeAllMcpConnections } from "@/lib/mcp-connection";
import { SESSION_HINT_COOKIE_NAME, SESSION_HINT_COOKIE_OPTIONS } from "@/lib/session-hint";
import {
  decryptSession,
  encryptSession,
  getSession,
  SessionMetadataSchema,
  sessionKey,
  userSessionsKey,
  type SessionMetadata,
} from "@/lib/session";

// Verifikasi session tinggal di `@/lib/session` (tanpa Prisma, dipakai proxy);
// di-re-export di sini supaya pemanggil lain tetap mengimpor dari `@/lib/auth`.
export { getSession, revalidateSession, type SessionMetadata, type SessionPayload } from "@/lib/session";

function getDeviceName(userAgent: string | null) {
  if (!userAgent) return "Perangkat tidak dikenal";

  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /OPR\//.test(userAgent)
      ? "Opera"
      : /CriOS\//.test(userAgent)
        ? "Chrome"
        : /FxiOS\//.test(userAgent)
          ? "Firefox"
          : /Chrome\//.test(userAgent)
            ? "Chrome"
            : /Firefox\//.test(userAgent)
              ? "Firefox"
              : /Safari\//.test(userAgent)
                ? "Safari"
                : "Browser";

  const platform = /iPhone|iPad|iPod/.test(userAgent)
    ? "iOS"
    : /Android/.test(userAgent)
      ? "Android"
      : /Mac OS X/.test(userAgent)
        ? "macOS"
        : /Windows/.test(userAgent)
          ? "Windows"
          : /Linux/.test(userAgent)
            ? "Linux"
            : "perangkat lain";

  return `${browser} di ${platform}`;
}

async function deleteSessionEntries(userId: number, sessionIds: string[]) {
  if (sessionIds.length === 0) return;

  const transaction = redis.multi();
  for (const sessionId of sessionIds) {
    transaction.del(sessionKey(sessionId));
  }
  transaction.zrem(userSessionsKey(userId), ...sessionIds);
  await transaction.exec();
}

export async function createSession(userId: number) {
  const requestHeaders = await headers();
  const now = new Date();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { deletionScheduledFor: true },
  });
  if (!user || (user.deletionScheduledFor && user.deletionScheduledFor <= now)) {
    throw new Error("Account is not available for a new session.");
  }

  const defaultExpiresAt = new Date(now.getTime() + SESSION_DURATION_SECONDS * 1000);
  const expiresAt =
    user.deletionScheduledFor && user.deletionScheduledFor < defaultExpiresAt
      ? user.deletionScheduledFor
      : defaultExpiresAt;
  const durationSeconds = Math.max(
    1,
    Math.ceil((expiresAt.getTime() - now.getTime()) / 1000),
  );
  const sessionId = crypto.randomUUID();
  const metadata: SessionMetadata = {
    sessionId,
    userId,
    deviceName: getDeviceName(requestHeaders.get("user-agent")),
    createdAt: now.toISOString(),
    lastSeenAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };

  const transaction = redis.multi();
  transaction.set(sessionKey(sessionId), metadata, { ex: durationSeconds });
  transaction.zadd(userSessionsKey(userId), { score: expiresAt.getTime(), member: sessionId });
  transaction.expire(userSessionsKey(userId), durationSeconds);
  await transaction.exec();

  const sessionIds = await redis.zrange<string[]>(userSessionsKey(userId), 0, -1);
  const overflow = sessionIds.slice(0, Math.max(0, sessionIds.length - MAX_ACTIVE_SESSIONS));
  await deleteSessionEntries(userId, overflow);

  const token = await encryptSession({ userId, sessionId }, durationSeconds);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    expires: expiresAt,
    path: "/",
  });
  // Penanda tampilan untuk halaman publik statis, bukan bukti login.
  cookieStore.set(SESSION_HINT_COOKIE_NAME, "1", { ...SESSION_HINT_COOKIE_OPTIONS, expires: expiresAt });

  return sessionId;
}

// Role dibaca dari database per request, BUKAN dari payload JWT. JWT berlaku 7
// hari, jadi role yang ikut ditandatangani di dalamnya akan membuat demote admin
// baru berlaku setelah token kedaluwarsa. `cache()` membatasi biayanya menjadi
// satu query per request meski dipanggil layout dan beberapa Server Action.
export const getSessionUser = cache(async () => {
  const session = await getSession();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, displayName: true, avatarUrl: true, role: true },
  });
  if (!user) return null;

  return { ...session, user };
});

export type SessionUser = NonNullable<Awaited<ReturnType<typeof getSessionUser>>>;

// Dipakai oleh layout /admin DAN oleh setiap Server Action admin. Layout tidak
// melindungi Server Action, jadi memanggilnya sekali di layout saja tidak cukup.
//
// Sengaja `notFound()`, bukan redirect ke /login: user biasa yang menebak URL
// tidak perlu tahu bahwa area admin itu ada. Guest pun mendapat 404 yang sama,
// karena membedakan "belum login" dan "bukan admin" sudah membocorkan hal itu.
export async function requireAdmin() {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.user.role !== "ADMIN") notFound();
  return sessionUser;
}

export async function listUserSessions(userId: number) {
  const indexKey = userSessionsKey(userId);
  await redis.zremrangebyscore(indexKey, 0, Date.now());
  const sessionIds = await redis.zrange<string[]>(indexKey, 0, -1, { rev: true });
  if (sessionIds.length === 0) return [];

  const values = await redis.mget<unknown[]>(...sessionIds.map(sessionKey));
  const staleSessionIds: string[] = [];
  const sessions: SessionMetadata[] = [];

  values.forEach((value, index) => {
    const parsed = SessionMetadataSchema.safeParse(value);
    if (!parsed.success || parsed.data.userId !== userId) {
      const sessionId = sessionIds[index];
      if (sessionId) staleSessionIds.push(sessionId);
      return;
    }
    sessions.push(parsed.data);
  });

  if (staleSessionIds.length > 0) {
    await redis.zrem(indexKey, ...staleSessionIds);
  }

  return sessions;
}

export async function revokeUserSession(userId: number, sessionId: string) {
  const rawMetadata = await redis.get<unknown>(sessionKey(sessionId));
  const parsed = SessionMetadataSchema.safeParse(rawMetadata);
  if (!parsed.success || parsed.data.userId !== userId) return false;

  await deleteSessionEntries(userId, [sessionId]);
  return true;
}

/**
 * Akses agen MCP ikut dicabut: ganti password, reset password, dan "keluar dari
 * perangkat lain" harus memutus semua yang bertindak atas nama akun ini.
 */
export async function revokeAllUserSessions(userId: number, exceptSessionId?: string) {
  const sessionIds = await redis.zrange<string[]>(userSessionsKey(userId), 0, -1);
  const revokedSessionIds = exceptSessionId
    ? sessionIds.filter((sessionId) => sessionId !== exceptSessionId)
    : sessionIds;
  await deleteSessionEntries(userId, revokedSessionIds);
  await revokeAllMcpConnections(userId);
  return revokedSessionIds.length;
}

/**
 * Untuk Server Action data pribadi di halaman publik statis: browser masih
 * membawa penanda login (src/lib/session-hint.ts) padahal sesinya sudah tidak
 * berlaku. Penanda dihapus supaya halaman berikutnya kembali tampil sebagai tamu
 * dan tidak terus meminta data yang pasti ditolak.
 */
export async function clearStaleSessionHint() {
  const cookieStore = await cookies();
  if (cookieStore.has(SESSION_HINT_COOKIE_NAME)) cookieStore.delete(SESSION_HINT_COOKIE_NAME);
}

export async function destroySession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.delete(SESSION_HINT_COOKIE_NAME);
  if (!token) return;

  const payload = await decryptSession(token);
  if (!payload) return;

  try {
    await revokeUserSession(payload.userId, payload.sessionId);
  } catch {
    // The browser cookie is still removed even if Redis is temporarily unavailable.
  }
}
