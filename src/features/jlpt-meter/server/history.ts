import "server-only";
import { prisma } from "@/lib/prisma";
import { getUserTimeZone } from "@/lib/user-time-zone";

export const METER_HISTORY_LIMIT = 10;

/** Riwayat JLPT Meter satu user: hasil terbaru, level tertinggi, dan jumlah tes. */
export async function getMeterHistory(userId: number) {
  const [attempts, best, totalAttempts, timeZone] = await Promise.all([
    prisma.jlptMeterAttempt.findMany({
      where: { userId },
      orderBy: [{ finishedAt: "desc" }, { id: "desc" }],
      take: METER_HISTORY_LIMIT,
      select: { id: true, level: true, correctCount: true, questionCount: true, finishedAt: true },
    }),
    // Enum JlptLevel di Postgres berurutan N5 → N1, jadi `desc` = level tertinggi.
    prisma.jlptMeterAttempt.findFirst({
      where: { userId, level: { not: null } },
      orderBy: { level: "desc" },
      select: { level: true },
    }),
    prisma.jlptMeterAttempt.count({ where: { userId } }),
    getUserTimeZone(userId),
  ]);
  return { attempts, bestLevel: best?.level ?? null, totalAttempts, timeZone };
}

export type MeterHistory = Awaited<ReturnType<typeof getMeterHistory>>;
