import { readdirSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getKanaByScript, type KanaCard } from "../data/kana";

const KANA_CARDS = [...getKanaByScript("hiragana"), ...getKanaByScript("katakana")];

const speakJapanese = vi.hoisted(() => vi.fn(() => ({ ok: true as const })));
vi.mock("@/features/study/lib/tts", () => ({ speakJapanese }));

const play = vi.fn<() => Promise<void>>();
const created: { src: string; currentTime: number }[] = [];

class FakeAudio {
  src = "";
  currentTime = 0;
  play = play;
  constructor() {
    created.push(this);
  }
}

function card(char: string): KanaCard {
  const found = KANA_CARDS.find((item) => item.char === char);
  if (!found) throw new Error(`Kartu ${char} tidak ada`);
  return found;
}

describe("berkas bunyi kana", () => {
  it("tersedia untuk setiap kartu tanpa berkas tersisa", async () => {
    const { kanaAudioPath } = await import("./kana-audio");
    const files = readdirSync(path.join(process.cwd(), "public/kana/audio")).map((file) => `/kana/audio/${file}`);
    const used = new Set(KANA_CARDS.map((item) => kanaAudioPath(item.romaji)));
    expect([...used].sort()).toEqual(files.sort());
  });
});

describe("playKana", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal("Audio", FakeAudio);
    created.length = 0;
    speakJapanese.mockClear();
    play.mockReset().mockResolvedValue(undefined);
  });

  it("memutar rekaman yang sama untuk hiragana dan katakana", async () => {
    const { playKana } = await import("./kana-audio");
    await expect(playKana(card("し"))).resolves.toEqual({ ok: true });
    expect(created[0].src).toBe("/kana/audio/shi.mp3");
    created[0].currentTime = 0.3;
    await playKana(card("シ"));
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({ src: "/kana/audio/shi.mp3", currentTime: 0 });
    expect(speakJapanese).not.toHaveBeenCalled();
  });

  it("memakai suara browser bila rekaman gagal, lalu mencoba rekaman lagi", async () => {
    const { playKana } = await import("./kana-audio");
    play.mockRejectedValueOnce(new DOMException("gagal dimuat", "NotSupportedError"));
    await playKana(card("ア"));
    expect(speakJapanese).toHaveBeenCalledWith("ア");
    created[0].src = "";
    await playKana(card("ア"));
    expect(created[0].src).toBe("/kana/audio/a.mp3");
    expect(speakJapanese).toHaveBeenCalledTimes(1);
  });

  it("tidak membunyikan huruf lama saat pengguna sudah pindah huruf", async () => {
    const { playKana } = await import("./kana-audio");
    play.mockRejectedValueOnce(new DOMException("diganti", "AbortError"));
    await expect(playKana(card("か"))).resolves.toEqual({ ok: true });
    expect(speakJapanese).not.toHaveBeenCalled();
  });
});
