"use server";

import { JLPT_METER_SAVE_RATE_LIMITS } from "@/constants";
import { clearStaleSessionHint, getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatRetryAfter } from "@/lib/rate-limit";
import { limitByRedis } from "@/lib/redis-rate-limit";
import { SaveMeterAttemptSchema, scoreMeterAnswers, type SaveMeterAttemptInput } from "./engine";
import { getMeterHistory, type MeterHistory } from "./server/history";

// Halaman /jlpt-meter statis dan tesnya berjalan di browser. Action di sini hanya
// dipanggil bila ada penanda login, jadi tamu tidak menjalankan Function.

export type MeterViewer = { displayName: string; history: MeterHistory };

export type SaveMeterAttemptResult =
  | { ok: true; history: MeterHistory }
  | { ok: false; reason: "guest" | "invalid" | "limited"; message: string };

/** Nama dan riwayat viewer; `null` untuk tamu atau penanda login yang basi. */
export async function getMeterViewerAction(): Promise<MeterViewer | null> {
  const session = await getSession();
  if (!session) {
    await clearStaleSessionHint();
    return null;
  }
  const [user, history] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.userId }, select: { displayName: true } }),
    getMeterHistory(session.userId),
  ]);
  return user ? { displayName: user.displayName, history } : null;
}

/** Menyimpan satu tes yang selesai. Level dan skor dihitung ulang dari jawabannya. */
export async function saveMeterAttemptAction(input: SaveMeterAttemptInput): Promise<SaveMeterAttemptResult> {
  const session = await getSession();
  if (!session) {
    await clearStaleSessionHint();
    return { ok: false, reason: "guest", message: "Masuk dulu untuk menyimpan hasil." };
  }

  const parsed = SaveMeterAttemptSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: "invalid", message: "Hasil tes ini tidak dapat disimpan." };

  const limit = await limitByRedis("jlpt-meter-save", session.userId, JLPT_METER_SAVE_RATE_LIMITS);
  if (!limit.allowed) {
    return {
      ok: false,
      reason: "limited",
      message: `Terlalu banyak tes dalam waktu singkat. Coba simpan lagi dalam ${formatRetryAfter(limit.retryAfterSeconds)}.`,
    };
  }

  const { answers, clientKey, durationSeconds } = parsed.data;
  const score = scoreMeterAnswers(answers);
  await prisma.jlptMeterAttempt.createMany({
    data: [{
      userId: session.userId,
      clientKey,
      level: score.level,
      correctCount: score.correct,
      questionCount: answers.length,
      durationSeconds,
      answers,
    }],
    // Kiriman ulang dari tab yang sama (refresh, jaringan putus) tidak menambah baris.
    skipDuplicates: true,
  });

  return { ok: true, history: await getMeterHistory(session.userId) };
}
