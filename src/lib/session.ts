import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";
import { env, SESSION_ACTIVITY_UPDATE_SECONDS, SESSION_COOKIE_NAME } from "@/constants";
import { redis, redisKey } from "@/lib/redis";

// Verifikasi session (JWT + metadata Redis) dipisah dari `@/lib/auth` supaya
// modul ini tidak mengimpor Prisma. `src/proxy.ts` hanya butuh `getSession`;
// bila ia mengimpor `@/lib/auth`, seluruh client Prisma (±80 MB termasuk varian
// wasm) ikut ter-trace ke function proxy, dan `outputFileTracingExcludes` tidak
// berlaku untuk trace proxy. JANGAN menambahkan import Prisma ke file ini.
// Kode lain tetap mengimpor dari `@/lib/auth`, yang me-re-export isi file ini.

const encodedSecret = new TextEncoder().encode(env.SESSION_SECRET);

export const SessionPayloadSchema = z.object({
  userId: z.number().int().positive(),
  sessionId: z.uuid(),
});

export const SessionMetadataSchema = z.object({
  sessionId: z.uuid(),
  userId: z.number().int().positive(),
  deviceName: z.string().min(1).max(100),
  createdAt: z.iso.datetime(),
  lastSeenAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
});

export type SessionPayload = z.infer<typeof SessionPayloadSchema>;
export type SessionMetadata = z.infer<typeof SessionMetadataSchema>;

export function sessionKey(sessionId: string) {
  return redisKey("auth", "session", sessionId);
}

export function userSessionsKey(userId: number) {
  return redisKey("auth", "user-sessions", userId);
}

export async function encryptSession(payload: SessionPayload, durationSeconds: number) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setJti(payload.sessionId)
    .setIssuedAt()
    .setExpirationTime(`${durationSeconds}s`)
    .sign(encodedSecret);
}

export async function decryptSession(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, encodedSecret, {
      algorithms: ["HS256"],
    });
    const parsed = SessionPayloadSchema.safeParse(payload);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export const getSession = cache(async (): Promise<SessionPayload | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await decryptSession(token);
  if (!payload) return null;

  try {
    const rawMetadata = await redis.get<unknown>(sessionKey(payload.sessionId));
    const parsedMetadata = SessionMetadataSchema.safeParse(rawMetadata);
    if (
      !parsedMetadata.success ||
      parsedMetadata.data.userId !== payload.userId ||
      new Date(parsedMetadata.data.expiresAt).getTime() <= Date.now()
    ) {
      return null;
    }

    const lastSeenAt = new Date(parsedMetadata.data.lastSeenAt).getTime();
    if (Date.now() - lastSeenAt >= SESSION_ACTIVITY_UPDATE_SECONDS * 1000) {
      const remainingSeconds = Math.max(
        1,
        Math.ceil((new Date(parsedMetadata.data.expiresAt).getTime() - Date.now()) / 1000),
      );
      await redis.set(
        sessionKey(payload.sessionId),
        { ...parsedMetadata.data, lastSeenAt: new Date().toISOString() },
        { ex: remainingSeconds },
      );
    }

    return payload;
  } catch {
    // Session validation fails closed when Redis cannot confirm revocation state.
    return null;
  }
});

// Long-lived transports must bypass React's per-request session cache.
export async function revalidateSession(raw: unknown): Promise<SessionPayload | null> {
  const parsed = SessionPayloadSchema.safeParse(raw);
  if (!parsed.success) return null;
  try {
    const metadata = SessionMetadataSchema.safeParse(await redis.get<unknown>(sessionKey(parsed.data.sessionId)));
    if (!metadata.success || metadata.data.userId !== parsed.data.userId || metadata.data.sessionId !== parsed.data.sessionId ||
      new Date(metadata.data.expiresAt).getTime() <= Date.now()) return null;
    return parsed.data;
  } catch {
    return null;
  }
}
