import { speakJapanese, type SpeechResult } from "@/features/study/lib/tts";
import type { KanaCard } from "../data/kana";

/** Satu rekaman dipakai hiragana dan katakana; を dibaca sama dengan お. */
export function kanaAudioPath(romaji: string) {
  return `/kana/audio/${romaji === "wo" ? "o" : romaji}.mp3`;
}

// Satu pemutar untuk semua kartu, supaya bunyi baru menghentikan bunyi sebelumnya.
let player: HTMLAudioElement | null = null;
let playing: string | null = null;

/** Memutar rekaman bunyi kana; bila berkasnya gagal diputar, memakai suara browser. */
export async function playKana(kana: KanaCard): Promise<SpeechResult> {
  const source = kanaAudioPath(kana.romaji);
  try {
    player ??= new Audio();
    if (playing === source) {
      player.currentTime = 0;
    } else {
      player.src = source;
      playing = source;
    }
    await player.play();
    return { ok: true };
  } catch (error) {
    // Pengguna sudah membuka huruf lain sebelum bunyi ini sempat diputar.
    if (error instanceof DOMException && error.name === "AbortError") return { ok: true };
    if (playing === source) playing = null;
    return speakJapanese(kana.char);
  }
}
