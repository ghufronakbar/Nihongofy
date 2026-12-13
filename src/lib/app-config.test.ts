import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  reportServerError: vi.fn(),
  providerReady: true,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/constants", () => ({
  get CONVERSATION_PROVIDER_READY() {
    return mocks.providerReady;
  },
}));
vi.mock("@/lib/prisma", () => ({ prisma: { appConfig: { findUnique: mocks.findUnique } } }));
vi.mock("@/lib/server-logger", () => ({
  logServerEvent: vi.fn(),
  reportServerError: mocks.reportServerError,
}));

async function freshModule() {
  // Cache flag hidup di level modul; setiap test memulai dari instance baru.
  vi.resetModules();
  return import("./app-config");
}

const ALL_ON = {
  kana: true, kotoba: true, flashcard: true, flashcardDiscussion: true, bunpou: true, bunpouDiscussion: true,
  practice: true, testPackage: true, history: true, progress: true, analytics: true, article: true,
  questionComment: true, questionDiscussion: true, report: true, conversation: true, speaking: true,
  publicProfile: true, follow: true, community: true, miniGames: true, kotobaClash: true,
  kanaWordRace: true, onigiriKitchen: true, dictionary: true,
};

beforeEach(() => {
  vi.useRealTimers();
  mocks.findUnique.mockReset();
  mocks.reportServerError.mockReset();
  mocks.providerReady = true;
});

describe("getFeatures", () => {
  it("memakai default bila baris AppConfig belum ada", async () => {
    mocks.findUnique.mockResolvedValue(null);
    const { getFeatures, featureFlagsFrom, FEATURE_TOGGLE_DEFAULTS } = await freshModule();
    expect(await getFeatures()).toEqual(featureFlagsFrom(FEATURE_TOGGLE_DEFAULTS));
    expect(mocks.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 1 } }));
  });

  it("memakai nilai baris dan membacanya sekali selama TTL", async () => {
    vi.useFakeTimers();
    mocks.findUnique.mockResolvedValue({ ...ALL_ON, article: false });
    const { getFeatures } = await freshModule();

    const [first, second] = await Promise.all([getFeatures(), getFeatures()]);
    expect(first.article).toBe(false);
    expect(second).toBe(first);
    await getFeatures();
    expect(mocks.findUnique).toHaveBeenCalledTimes(1);

    mocks.findUnique.mockResolvedValue(ALL_ON);
    vi.advanceTimersByTime(60_001);
    expect((await getFeatures()).article).toBe(true);
    expect(mocks.findUnique).toHaveBeenCalledTimes(2);
  });

  it("tetap memakai nilai terakhir saat database gagal dibaca", async () => {
    vi.useFakeTimers();
    mocks.findUnique.mockResolvedValueOnce({ ...ALL_ON, community: false });
    const { getFeatures } = await freshModule();
    await getFeatures();

    mocks.findUnique.mockRejectedValueOnce(new Error("db down"));
    vi.advanceTimersByTime(60_001);
    expect((await getFeatures()).community).toBe(false);
    expect(mocks.reportServerError).toHaveBeenCalledOnce();
  });
});

describe("invalidateFeaturesCache", () => {
  it("membuat pembacaan berikutnya langsung ke database", async () => {
    mocks.findUnique.mockResolvedValue({ ...ALL_ON, article: false });
    const { getFeatures, invalidateFeaturesCache } = await freshModule();
    await getFeatures();

    mocks.findUnique.mockResolvedValue(ALL_ON);
    invalidateFeaturesCache();
    expect((await getFeatures()).article).toBe(true);
    expect(mocks.findUnique).toHaveBeenCalledTimes(2);
  });

  it("tidak menyimpan hasil pembacaan yang dimulai sebelum cache dibuang", async () => {
    let resolveStale: (row: typeof ALL_ON) => void = () => {};
    mocks.findUnique.mockReturnValueOnce(new Promise((resolve) => (resolveStale = resolve)));
    const { getFeatures, invalidateFeaturesCache } = await freshModule();
    const stale = getFeatures();

    invalidateFeaturesCache();
    resolveStale({ ...ALL_ON, article: false });
    expect((await stale).article).toBe(false);

    mocks.findUnique.mockResolvedValue(ALL_ON);
    expect((await getFeatures()).article).toBe(true);
    expect(mocks.findUnique).toHaveBeenCalledTimes(2);
  });
});

describe("readFeatureToggles", () => {
  it("mengembalikan default dan menandai baris belum ada", async () => {
    mocks.findUnique.mockResolvedValue(null);
    const { readFeatureToggles, FEATURE_TOGGLE_DEFAULTS } = await freshModule();
    expect(await readFeatureToggles()).toEqual({ toggles: FEATURE_TOGGLE_DEFAULTS, stored: false });
  });

  it("mengembalikan nilai kolom apa adanya, tanpa ketergantungan antarmodul", async () => {
    mocks.findUnique.mockResolvedValue({ ...ALL_ON, miniGames: false });
    const { readFeatureToggles } = await freshModule();
    const { toggles, stored } = await readFeatureToggles();
    expect(stored).toBe(true);
    expect(toggles).toMatchObject({ miniGames: false, kotobaClash: true });
  });
});

describe("FEATURE_TOGGLE_PARENTS", () => {
  it("sama dengan aturan ketergantungan di featureFlagsFrom", async () => {
    const { FEATURE_TOGGLE_NAMES, FEATURE_TOGGLE_PARENTS, featureFlagsFrom } = await freshModule();
    const descendants = (name: string): string[] =>
      FEATURE_TOGGLE_NAMES.filter((child) => FEATURE_TOGGLE_PARENTS[child] === name).flatMap(
        (child) => [child, ...descendants(child)],
      );

    for (const name of FEATURE_TOGGLE_NAMES) {
      const flags = featureFlagsFrom({ ...ALL_ON, [name]: false });
      const off = Object.entries(flags)
        .filter(([, enabled]) => !enabled)
        .map(([key]) => key)
        .sort();
      expect(off, name).toEqual([name, ...descendants(name)].sort());
    }
  });
});

describe("featureFlagsFrom", () => {
  it("mematikan modul turunan bila induknya mati", async () => {
    const { featureFlagsFrom } = await freshModule();
    const flags = featureFlagsFrom({
      ...ALL_ON,
      miniGames: false,
      flashcard: false,
      bunpou: false,
      questionComment: false,
      conversation: false,
      publicProfile: false,
    });
    expect(flags).toMatchObject({
      kotobaClash: false,
      kanaWordRace: false,
      onigiriKitchen: false,
      flashcardDiscussion: false,
      bunpouDiscussion: false,
      questionDiscussion: false,
      speaking: false,
      follow: false,
      community: false,
    });
  });

  it("mematikan conversation dan speaking bila provider tidak boleh melayani deployment ini", async () => {
    mocks.providerReady = false;
    const { featureFlagsFrom } = await freshModule();
    expect(featureFlagsFrom(ALL_ON)).toMatchObject({ conversation: false, speaking: false });
  });
});

describe("default AppConfig", () => {
  it("sama dengan default kolom di prisma/schema.prisma", async () => {
    const { FEATURE_TOGGLE_DEFAULTS } = await freshModule();
    const schema = readFileSync(fileURLToPath(new URL("../../prisma/schema.prisma", import.meta.url)), "utf8");
    const model = schema.match(/model AppConfig \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const columns = Object.fromEntries(
      [...model.matchAll(/^\s+(\w+)\s+Boolean\s+@default\((true|false)\)/gm)].map(([, name, value]) => [name, value === "true"]),
    );
    expect(columns).toEqual(FEATURE_TOGGLE_DEFAULTS);
  });

  it("migrasinya memuat setiap kolom flag", async () => {
    const { FEATURE_TOGGLE_DEFAULTS } = await freshModule();
    // Kolom flag ditambah lewat migrasi baru (CREATE TABLE awal atau ADD COLUMN
    // sesudahnya), jadi periksa gabungan semua migrasi yang menyentuh AppConfig.
    const migrations = fileURLToPath(new URL("../../prisma/migrations/", import.meta.url));
    const sql = readdirSync(migrations, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => readFileSync(join(migrations, entry.name, "migration.sql"), "utf8"))
      .filter((content) => content.includes('"AppConfig"'))
      .join("\n");
    for (const key of Object.keys(FEATURE_TOGGLE_DEFAULTS)) expect(sql).toContain(`"${key}" BOOLEAN NOT NULL`);
  });
});
