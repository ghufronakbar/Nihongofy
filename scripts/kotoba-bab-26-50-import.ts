/**
 * Membuat `src/features/kana/kotoba/data-bab-26-50.ts` dari daftar kosakata Minna no Nihongo II di repo
 * materi pengajar (`kosakata/kosakata-bab-26-50.md`).
 *
 *   node --import tsx scripts/kotoba-bab-26-50-import.ts <path/ke/kosakata-bab-26-50.md>
 *
 * Jalankan dari root repo.
 *
 * Grup konflik dihitung terhadap seluruh kata Bab 1-25 di `data.ts`, jadi jalankan ulang skrip ini
 * setiap kali daftar sumber atau data Bab 1-25 berubah. Aturan konversi dijelaskan di kepala file hasil.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { KOTOBA_ENTRIES } from "../src/features/kana/kotoba/data";

type Entry = { key: string; bab: number; number: number; kana: string; kanji: string | null; meaning: string };
type Row = Entry & { note: string | null; nama: boolean };

const OUTPUT = resolve("src/features/kana/kotoba/data-bab-26-50.ts");
/** Keterangan dalam kurung di ujung arti yang lebih panjang dari ini dipindah ke catatan. */
const LONG = 45;
const GROUP: Record<string, string> = { "Grup I": "Kata kerja grup I.", "Grup II": "Kata kerja grup II.", "Grup III": "Kata kerja grup III." };
const SOURCE: Record<string, string> = { Percakapan: "Dari percakapan bab ini.", Bacaan: "Dari bacaan bab ini." };
const RELATED = "kata terkait (*)";
const NAME = "nama diri (※)";
const JAPANESE = "぀-ヿ一-鿿";

const jp = (text: string) => text.replaceAll("［", "（").replaceAll("］", "）").replaceAll("～", "〜").trim();
const key = (bab: number, number: number) => `bab-${bab}-${String(number).padStart(2, "0")}`;

function parse(markdown: string): Row[] {
  const rows: Row[] = [];
  let bab: number | null = null;
  for (const line of markdown.split("\n")) {
    const heading = /^## Bab (\d+)/.exec(line);
    if (heading) { bab = Number(heading[1]); continue; }
    if (bab === null || !/^\| \d+ \|/.test(line)) continue;
    const [numberCell, kana, kanji, rawMeaning, ket] = line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
    const tags = ket.split(";").map((tag) => tag.trim()).filter(Boolean);
    const unknown = tags.filter((tag) => !(tag in GROUP) && !(tag in SOURCE) && tag !== RELATED && tag !== NAME);
    if (unknown.length) throw new Error(`Bab ${bab} No. ${numberCell}: keterangan tidak dikenal ${unknown.join(", ")}`);

    let meaning = rawMeaning.replaceAll("～", "~");
    const notes: string[] = [];
    // Hanya bila arti memuat tepat satu kurung, di ujung; arti seperti "kental (rasa ...), tua (warna)" dibiarkan utuh.
    const bracket = /^([^()]+?)\s*\(([^()]+)\)$/.exec(meaning);
    if (bracket && Array.from(meaning).length > LONG && Array.from(bracket[1]).length >= 3) {
      meaning = bracket[1].trim();
      const extra = bracket[2].trim().replaceAll("［", "（").replaceAll("］", "）")
        .replace(new RegExp(`~(?=[${JAPANESE}])|(?<=[${JAPANESE}])~`, "g"), "〜");
      notes.push(extra[0].toUpperCase() + extra.slice(1) + (/[.?!]$/.test(extra) ? "" : "."));
    }
    for (const tag of tags) if (tag in GROUP) notes.push(GROUP[tag]);
    if (tags.includes(RELATED)) notes.push("Kata terkait: tidak dipakai di bab ini.");
    for (const tag of tags) if (tag in SOURCE) notes.push(SOURCE[tag]);

    const number = Number(numberCell);
    rows.push({ key: key(bab, number), bab, number, kana: jp(kana), kanji: jp(kanji) || null, meaning, note: notes.join(" ") || null, nama: tags.includes(NAME) });
  }
  return rows;
}

function meaningParts(meaning: string): Set<string> {
  const text = meaning.toLowerCase().replace(/\([^)]*\)/g, " ").replaceAll("[", "").replaceAll("]", "").replaceAll("~", " ");
  const parts = new Set<string>();
  for (const part of text.split(/[,;/]/)) {
    const cleaned = part.replace(/\s+/g, " ").trim().replace(/^[ .?!]+|[ .?!]+$/g, "");
    if (Array.from(cleaned).length >= 3) parts.add(cleaned);
  }
  return parts;
}

/** Pasangan yang tidak boleh muncul bersama dalam satu soal; minimal satu kata dari Bab 26-50. */
function conflicts(existing: readonly Entry[], rows: readonly Row[]): [string, string][] {
  const everything: Entry[] = [...existing, ...rows];
  const front = (entry: Entry) => entry.kanji ?? entry.kana;
  const parts = new Map(everything.map((entry) => [entry.key, meaningParts(entry.meaning)]));
  const pairs: [string, string][] = [];
  for (const [index, a] of everything.entries()) {
    for (const b of everything.slice(index + 1)) {
      if (a.bab <= 25 && b.bab <= 25) continue;
      const shared = [...(parts.get(a.key) ?? [])].some((part) => parts.get(b.key)?.has(part));
      if (a.meaning.toLowerCase() === b.meaning.toLowerCase() || a.kana === b.kana || front(a) === front(b) || shared) pairs.push([a.key, b.key]);
    }
  }
  return pairs;
}

function render(rows: readonly Row[], pairs: readonly [string, string][]): string {
  const ts = (value: string) => JSON.stringify(value);
  const ref = (entryKey: string) => { const [, bab, number] = entryKey.split("-"); return `k(${bab}, ${Number(number)})`; };
  const babs = Array.from({ length: 25 }, (_, index) => index + 26);
  const lines = [
    "// Kosakata Minna no Nihongo II Bab 26-50. DIBUAT OTOMATIS dari `kosakata/kosakata-bab-26-50.md` di repo",
    "// materi pengajar; ubah daftar sumbernya lalu jalankan ulang konversinya, jangan menyunting baris di sini satu per satu.",
    "// Aturan konversi: ［ ］ menjadi （ ）, ～ menjadi 〜 (di arti menjadi ~), kolom kanji kosong menjadi null, dan",
    `// keterangan dalam kurung di ujung arti yang lebih dari ${LONG} karakter dipindah ke catatan. Kolom Ket. menjadi`,
    "// catatan (grup kata kerja, kata terkait, percakapan, bacaan); nama diri (※) menjadi kata tambahan `nama`.",
    "",
    'import type { KotobaRow } from "./data";',
    "",
    "export const MINNA_II_ROWS: Record<number, readonly KotobaRow[]> = {",
  ];
  for (const bab of babs) {
    lines.push(`  ${bab}: [`);
    for (const row of rows.filter((item) => item.bab === bab)) {
      const cells = [String(row.number), ts(row.kana), row.kanji ? ts(row.kanji) : "null", ts(row.meaning), ...(row.note ? [ts(row.note)] : [])];
      lines.push(`    [${cells.join(", ")}],`);
    }
    lines.push("  ],");
  }
  lines.push("};", "", "/** Nama diri (※) per bab (nomor baris). */", "export const MINNA_II_NAMA: Partial<Record<number, readonly number[]>> = {");
  for (const bab of babs) {
    const numbers = rows.filter((row) => row.bab === bab && row.nama).map((row) => row.number);
    if (numbers.length) lines.push(`  ${bab}: [${numbers.join(", ")}],`);
  }
  lines.push(
    "};", "",
    "const k = (bab: number, number: number) => `bab-${bab}-${String(number).padStart(2, \"0\")}`;", "",
    "/**",
    " * Pasangan yang tidak boleh muncul bersama dalam satu soal: arti sama, kana sama, tulisan depan sama, atau",
    " * bagian arti yang sama (dipisah koma, titik koma, atau garis miring), termasuk dengan kata Bab 1-25.",
    " */",
    "export const MINNA_II_CONFLICTS: readonly (readonly string[])[] = [",
  );
  for (let index = 0; index < pairs.length; index += 6) {
    lines.push(`  ${pairs.slice(index, index + 6).map(([a, b]) => `[${ref(a)}, ${ref(b)}]`).join(", ")},`);
  }
  lines.push("];");
  return `${lines.join("\n")}\n`;
}

const source = process.argv[2];
if (!source) throw new Error("Pakai: node --import tsx scripts/kotoba-bab-26-50-import.ts <path/ke/kosakata-bab-26-50.md>");
const existing = KOTOBA_ENTRIES.filter((entry) => entry.bab <= 25);
const rows = parse(readFileSync(source, "utf8"));
const pairs = conflicts(existing, rows);
writeFileSync(OUTPUT, render(rows, pairs));
console.log(`${rows.length} kata, ${rows.filter((row) => row.nama).length} nama diri, ${pairs.length} pasangan konflik → ${OUTPUT}`);
