import { beforeEach, describe, expect, it, vi } from "vitest";
import { answerMeterQuestion, createMeterSession, toSaveMeterInput, type MeterSession } from "./engine";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  clearStaleSessionHint: vi.fn(),
  limitByRedis: vi.fn(),
  createMany: vi.fn(),
  findUnique: vi.fn(),
  getMeterHistory: vi.fn(),
}));

vi.mock("@/constants", () => ({ JLPT_METER_SAVE_RATE_LIMITS: [{ seconds: 3600, max: 30 }] }));
vi.mock("@/lib/auth", () => ({ getSession: mocks.getSession, clearStaleSessionHint: mocks.clearStaleSessionHint }));
vi.mock("@/lib/redis-rate-limit", () => ({ limitByRedis: mocks.limitByRedis }));
vi.mock("@/lib/prisma", () => ({ prisma: { jlptMeterAttempt: { createMany: mocks.createMany }, user: { findUnique: mocks.findUnique } } }));
vi.mock("./server/history", () => ({ getMeterHistory: mocks.getMeterHistory }));

import { getMeterViewerAction, saveMeterAttemptAction } from "./actions";

const HISTORY = { attempts: [], bestLevel: null, totalAttempts: 0, timeZone: "Asia/Jakarta" };

/** Semua soal N5 benar, sisanya salah. */
function finishedRun() {
  let session: MeterSession = createMeterSession({ clientKey: "3f0d1f0a-6a51-4d0e-9a55-0b8d0a3c7e11", now: 0 });
  for (const { id } of session.questions) session = answerMeterQuestion(session, id, id.startsWith("n5-") ? 0 : 3, 90_000);
  return toSaveMeterInput(session);
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getSession.mockResolvedValue({ userId: 7 });
  mocks.limitByRedis.mockResolvedValue({ allowed: true });
  mocks.getMeterHistory.mockResolvedValue(HISTORY);
});

describe("saveMeterAttemptAction", () => {
  it("menilai ulang di server dan menyimpan untuk user sesi, tanpa baris ganda", async () => {
    const input = finishedRun();
    // Klaim skor dari klien tidak ikut dibaca.
    const forged = { ...input, level: "N1", correctCount: 30, userId: 99 };
    await expect(saveMeterAttemptAction(forged)).resolves.toEqual({ ok: true, history: HISTORY });
    expect(mocks.createMany).toHaveBeenCalledWith({
      data: [{
        userId: 7,
        clientKey: input.clientKey,
        level: "N5",
        correctCount: 6,
        questionCount: 30,
        durationSeconds: 90,
        answers: input.answers,
      }],
      skipDuplicates: true,
    });
  });

  it("menolak tamu, hasil yang tidak mungkin, dan kiriman berlebihan tanpa menulis", async () => {
    const input = finishedRun();
    mocks.getSession.mockResolvedValueOnce(null);
    await expect(saveMeterAttemptAction(input)).resolves.toMatchObject({ ok: false, reason: "guest" });
    expect(mocks.clearStaleSessionHint).toHaveBeenCalledOnce();

    await expect(saveMeterAttemptAction({ ...input, answers: input.answers.slice(0, 29) })).resolves.toMatchObject({ ok: false, reason: "invalid" });

    mocks.limitByRedis.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 120 });
    await expect(saveMeterAttemptAction(input)).resolves.toMatchObject({ ok: false, reason: "limited" });
    expect(mocks.createMany).not.toHaveBeenCalled();
  });
});

describe("getMeterViewerAction", () => {
  it("mengembalikan null untuk tamu dan data milik sesi untuk user login", async () => {
    mocks.getSession.mockResolvedValueOnce(null);
    await expect(getMeterViewerAction()).resolves.toBeNull();
    mocks.findUnique.mockResolvedValue({ displayName: "Sakura" });
    await expect(getMeterViewerAction()).resolves.toEqual({ displayName: "Sakura", history: HISTORY });
    expect(mocks.getMeterHistory).toHaveBeenCalledWith(7);
  });
});
