// Membuat src/features/kana/data/strokes.ts dari berkas SVG KanjiVG (CC BY-SA 3.0).
//
//   node scripts/kana-strokes.mjs            ambil langsung dari GitHub KanjiVG
//   node scripts/kana-strokes.mjs <folder>   pakai berkas 03042.svg dst. yang sudah ada
//
// Perintah path relatif diubah menjadi absolut (hanya M dan C), supaya penilai
// tulisan di stroke-matching.ts cukup membaca satu bentuk kurva.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const CHARACTERS = [
  ..."あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん",
  ..."アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン",
];
const SOURCE = "https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji";
const OUTPUT = path.join(import.meta.dirname, "../src/features/kana/data/strokes.ts");
const folder = process.argv[2];

const round = (value) => Math.round(value * 10) / 10;

async function loadSvg(char) {
  const file = `${char.codePointAt(0).toString(16).padStart(5, "0")}.svg`;
  if (folder) return readFile(path.join(folder, file), "utf8");
  const response = await fetch(`${SOURCE}/${file}`);
  if (!response.ok) throw new Error(`${char}: ${file} gagal diambil (${response.status})`);
  return response.text();
}

function toAbsolute(d, char) {
  const tokens = d.match(/[A-Za-z]|-?(?:\d+\.\d+|\.\d+|\d+)/g) ?? [];
  let index = 0;
  let x = 0;
  let y = 0;
  let output = "";
  const next = () => {
    const value = Number(tokens[index++]);
    if (!Number.isFinite(value)) throw new Error(`${char}: angka tidak terbaca pada "${d}"`);
    return value;
  };
  while (index < tokens.length) {
    const command = tokens[index++];
    if (command === "M") {
      [x, y] = [next(), next()];
      output += `M${round(x)} ${round(y)}`;
    } else if (command === "c" || command === "C") {
      const [baseX, baseY] = command === "c" ? [1, 1] : [0, 0];
      while (index < tokens.length && !/[A-Za-z]/.test(tokens[index])) {
        const points = Array.from({ length: 6 }, next).map((value, position) =>
          position % 2 === 0 ? value + x * baseX : value + y * baseY,
        );
        [x, y] = points.slice(4);
        output += `C${points.map(round).join(" ")}`;
      }
    } else {
      throw new Error(`${char}: perintah path "${command}" belum didukung`);
    }
  }
  return output;
}

const lines = [];
for (const char of CHARACTERS) {
  const svg = await loadSvg(char);
  const paths = [...svg.matchAll(/<path [^>]*?\sd="([^"]+)"/g)].map((match) => toAbsolute(match[1], char));
  const labels = [...svg.matchAll(/matrix\(1 0 0 1 ([\d.-]+) ([\d.-]+)\)/g)].map((match) => [
    round(Number(match[1])),
    round(Number(match[2])),
  ]);
  if (paths.length === 0 || paths.length !== labels.length) {
    throw new Error(`${char}: ${paths.length} goresan, ${labels.length} nomor`);
  }
  const strokes = paths.map((d, index) => `    { d: "${d}", label: [${labels[index].join(", ")}] },`);
  lines.push(`  ${char}: [\n${strokes.join("\n")}\n  ],`);
}

await writeFile(
  OUTPUT,
  `// Dibuat oleh scripts/kana-strokes.mjs. Jangan diedit manual.
//
// Data goresan berasal dari KanjiVG (https://kanjivg.tagaini.net),
// copyright Ulrich Apel, lisensi Creative Commons Attribution-Share Alike 3.0
// (https://creativecommons.org/licenses/by-sa/3.0/). Perubahan: koordinat dijadikan
// absolut dan dibulatkan. Berkas turunan ini memakai lisensi yang sama.

export type KanaStroke = {
  /** Path di kanvas 109 x 109, hanya berisi perintah M dan C absolut. */
  d: string;
  /** Posisi nomor urutan goresan (titik kiri bawah teks). */
  label: readonly [number, number];
};

export const KANA_STROKES: Readonly<Record<string, readonly KanaStroke[]>> = {
${lines.join("\n")}
};
`,
);
console.log(`${lines.length} kana ditulis ke ${path.relative(process.cwd(), OUTPUT)}`);
