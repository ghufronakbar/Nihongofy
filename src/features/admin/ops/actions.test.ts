import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Action ops diuji dengan Prisma tiruan; tidak ada koneksi database. Klien
// global dan klien transaksi dibuat terpisah, supaya test dapat memastikan
// perubahan flag dan catatan audit-nya ditulis dalam transaksi yang sama.

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  revalidatePath: vi.fn(),
  updateTag: vi.fn(),
  invalidateFeaturesCache: vi.fn(),
  afterCallbacks: [] as (() => Promise<void> | void)[],
  db: { adminAuditLog: { create: vi.fn() }, appConfig: { findUnique: vi.fn(), upsert: vi.fn() } },
  tx: { adminAuditLog: { create: vi.fn() }, appConfig: { findUnique: vi.fn(), upsert: vi.fn() } },
  transaction: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/constants", () => ({ CONVERSATION_PROVIDER_READY: true }));
vi.mock("@/lib/server-logger", () => ({ reportServerError: vi.fn(), logServerEvent: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/prisma", () => ({ prisma: { ...mocks.db, $transaction: mocks.transaction } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath, updateTag: mocks.updateTag }));
vi.mock("next/server", () => ({
  after: (callback: () => Promise<void> | void) => mocks.afterCallbacks.push(callback),
}));
vi.mock("@/lib/app-config", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/app-config")>()),
  invalidateFeaturesCache: mocks.invalidateFeaturesCache,
}));

import { FEATURE_TOGGLE_DEFAULTS } from "@/lib/app-config";
import { updateFeatureToggleAction } from "./actions";

const ADMIN = {
  userId: 1,
  sessionId: "sesi",
  user: { id: 1, displayName: "Admin Satu", avatarUrl: null, role: "ADMIN" },
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.afterCallbacks.length = 0;
  mocks.requireAdmin.mockResolvedValue(ADMIN);
  mocks.transaction.mockImplementation((callback: (tx: typeof mocks.tx) => unknown) =>
    callback(mocks.tx),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

function expectNoWrites() {
  expect(mocks.tx.appConfig.upsert).not.toHaveBeenCalled();
  expect(mocks.db.appConfig.upsert).not.toHaveBeenCalled();
  expect(mocks.tx.adminAuditLog.create).not.toHaveBeenCalled();
  expect(mocks.db.adminAuditLog.create).not.toHaveBeenCalled();
  expect(mocks.invalidateFeaturesCache).not.toHaveBeenCalled();
  expect(mocks.afterCallbacks).toHaveLength(0);
  expect(mocks.revalidatePath).not.toHaveBeenCalled();
}

describe("updateFeatureToggleAction", () => {
  it("hanya untuk admin", async () => {
    mocks.requireAdmin.mockRejectedValue(new Error("NEXT_NOT_FOUND"));
    await expect(updateFeatureToggleAction({ name: "flashcard", enabled: true })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
    expect(mocks.transaction).not.toHaveBeenCalled();
    expectNoWrites();
  });

  it("menolak nama flag yang tidak dikenal", async () => {
    const result = await updateFeatureToggleAction({ name: "admin" as never, enabled: true });
    expect(result).toEqual({ ok: false, message: "Flag tidak dikenal." });
    expect(mocks.transaction).not.toHaveBeenCalled();
    expectNoWrites();
  });

  it("menulis kolom dan catatan audit dalam satu transaksi", async () => {
    mocks.tx.appConfig.findUnique.mockResolvedValue({ ...FEATURE_TOGGLE_DEFAULTS, flashcard: false });

    const result = await updateFeatureToggleAction({ name: "flashcard", enabled: true });

    expect(result.ok).toBe(true);
    expect(mocks.tx.appConfig.upsert).toHaveBeenCalledWith({
      where: { id: 1 },
      create: { id: 1, flashcard: true },
      update: { flashcard: true },
    });
    expect(mocks.tx.adminAuditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: 1,
        action: "ops.feature_toggle",
        targetType: "feature-flag",
        targetId: "flashcard",
        summary: 'Menyalakan flag "flashcard".',
      }),
    });
    expect(mocks.db.appConfig.upsert).not.toHaveBeenCalled();
    expect(mocks.db.adminAuditLog.create).not.toHaveBeenCalled();
    expect(mocks.invalidateFeaturesCache).toHaveBeenCalledOnce();
  });

  it("membatalkan halaman statis setelah cache flag di semua instance kedaluwarsa", async () => {
    vi.useFakeTimers();
    mocks.tx.appConfig.findUnique.mockResolvedValue(FEATURE_TOGGLE_DEFAULTS);

    await updateFeatureToggleAction({ name: "article", enabled: false });
    // Membatalkan langsung bisa membuat instance lain merender ulang halaman
    // dengan flag lama yang masih ada di cache memorinya.
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expect(mocks.afterCallbacks).toHaveLength(1);

    const scheduled = mocks.afterCallbacks[0]();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(5_000);
    await scheduled;
    expect(mocks.revalidatePath).toHaveBeenCalledExactlyOnceWith("/", "layout");
  });

  it("membuat baris AppConfig bila belum ada", async () => {
    mocks.tx.appConfig.findUnique.mockResolvedValue(null);

    await updateFeatureToggleAction({ name: "dictionary", enabled: true });

    expect(mocks.tx.appConfig.upsert).toHaveBeenCalledWith({
      where: { id: 1 },
      create: { id: 1, dictionary: true },
      update: { dictionary: true },
    });
  });

  it("tidak menulis apa pun bila nilainya sudah sama", async () => {
    // Baris belum ada: kana memakai default-nya, yaitu aktif.
    mocks.tx.appConfig.findUnique.mockResolvedValue(null);

    const result = await updateFeatureToggleAction({ name: "kana", enabled: true });

    expect(result).toEqual({ ok: true, message: 'Flag "kana" sudah aktif.' });
    expectNoWrites();
  });
});
