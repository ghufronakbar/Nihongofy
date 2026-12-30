// Memotong satu rekaman berisi semua bunyi kana menjadi satu MP3 per bunyi di
// public/kana/audio/. Rekamannya dirender di ElevenLabs dengan urutan SOUNDS dan
// jeda di antara bunyi; naskah dan suaranya dicatat di docs/module/kana.md.
//
// Pakai: node scripts/kana-audio.mjs <rekaman> [folder-hasil] [--lewati=21-25]
// --lewati membuang bunyi yang salah atau terulang di rekaman, dihitung dari 1.
// Butuh ffmpeg. Berhenti tanpa menulis apa pun bila jumlah bunyi tidak cocok.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

// を dibaca sama dengan お, jadi tidak punya berkas sendiri.
const SOUNDS = [
  "a", "i", "u", "e", "o", "ka", "ki", "ku", "ke", "ko", "sa", "shi", "su", "se", "so",
  "ta", "chi", "tsu", "te", "to", "na", "ni", "nu", "ne", "no", "ha", "hi", "fu", "he", "ho",
  "ma", "mi", "mu", "me", "mo", "ya", "yu", "yo", "ra", "ri", "ru", "re", "ro", "wa", "n",
];

const SILENCE = { level: "-42dB", seconds: 0.25 };
// Hening tambahan di kedua ujung, supaya bunyi pertama dan terakhir ikut terpotong rapat.
const PADDING = 0.5;
const LEAD = 0.04;
const TAIL = 0.12;
const TARGET_MEAN_DB = -20;
const MAX_PEAK_DB = -1.5;

const { values, positionals } = parseArgs({ allowPositionals: true, options: { lewati: { type: "string" } } });
const [input, outputDir = "public/kana/audio"] = positionals;
const [skipFrom, skipTo] = values.lewati?.match(/^(\d+)-(\d+)$/)?.slice(1).map(Number) ?? [0, 0];
if (!input || (values.lewati && !skipFrom)) {
  console.error("Pakai: node scripts/kana-audio.mjs <rekaman> [folder-hasil] [--lewati=21-25]");
  process.exit(1);
}

// ffmpeg menulis hasil filter analisis ke stderr.
function analyse(args) {
  return spawnSync("ffmpeg", ["-hide_banner", "-nostats", ...args, "-f", "null", "-"], { encoding: "utf8" }).stderr;
}

function findSounds() {
  const log = analyse([
    "-i", input,
    "-af", `adelay=${PADDING * 1000}:all=1,apad=pad_dur=${PADDING},silencedetect=noise=${SILENCE.level}:d=${SILENCE.seconds}`,
  ]);
  const silenceStarts = [...log.matchAll(/silence_start: (-?[\d.]+)/g)].map((match) => Number(match[1]) - PADDING);
  const silenceEnds = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((match) => Number(match[1]) - PADDING);
  return silenceEnds
    .map((start, index) => ({ start: Math.max(0, start), end: silenceStarts[index + 1] }))
    .filter(({ start, end }) => end !== undefined && end - start > 0.05);
}

function level(range) {
  const log = analyse(["-ss", String(range.start), "-to", String(range.end), "-i", input, "-af", "volumedetect"]);
  return {
    mean: Number(log.match(/mean_volume: (-?[\d.]+)/)?.[1]),
    peak: Number(log.match(/max_volume: (-?[\d.]+)/)?.[1]),
  };
}

const sounds = findSounds().filter((_, index) => index + 1 < skipFrom || index + 1 > skipTo);
if (sounds.length !== SOUNDS.length) {
  console.error(`Ditemukan ${sounds.length} bunyi, seharusnya ${SOUNDS.length}:`);
  sounds.forEach((range, index) => console.error(`${index + 1}\t${range.start.toFixed(2)}-${range.end.toFixed(2)}`));
  process.exit(1);
}

mkdirSync(outputDir, { recursive: true });
sounds.forEach((range, index) => {
  const { mean, peak } = level(range);
  const gain = Math.min(TARGET_MEAN_DB - mean, MAX_PEAK_DB - peak);
  const start = Math.max(0, range.start - LEAD);
  const length = range.end + TAIL - start;
  const file = path.join(outputDir, `${SOUNDS[index]}.mp3`);
  execFileSync("ffmpeg", [
    "-hide_banner", "-loglevel", "error", "-y",
    "-ss", String(start), "-i", input, "-t", String(length),
    "-af", `apad=pad_dur=${TAIL},volume=${gain.toFixed(2)}dB,afade=t=in:d=0.01,afade=t=out:st=${(length - 0.08).toFixed(3)}:d=0.08`,
    "-ac", "1", "-ar", "44100", "-b:a", "96k", "-map_metadata", "-1", file,
  ]);
  console.log(`${SOUNDS[index]}\t${range.start.toFixed(2)}-${range.end.toFixed(2)}\t${(range.end - range.start).toFixed(2)}s\t${gain.toFixed(1)}dB`);
});
