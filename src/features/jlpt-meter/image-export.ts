import { LOGO_COLORS, LOGO_NI_PATHS, LOGO_PETALS_PATH } from "@/lib/brand-logo";
import type { MeterLevel } from "./data";
import { METER_LEVEL_SIZE, type MeterLevelResult } from "./engine";
import { clipMeterName } from "./labels";
import { METER_PUBLIC_ADDRESS, METER_QR_ROWS } from "./qr";

// Gambar dibuat di browser dengan canvas: tidak ada data hasil yang dikirim ke
// server, dan tidak ada Function yang berjalan untuk tamu.

const INK = LOGO_COLORS.ink;
const YELLOW = LOGO_COLORS.yellow;
const PAPER = "#eef5ff";
const BLUE = "#5294ff";
const GREEN = "#05d878";
const CORAL = "#ffb3b5";
const MUTED = "#465064";
const INSTAGRAM_HANDLE = "@nihongofy.id";
const DISCLAIMER = "Perkiraan untuk belajar, bukan sertifikat resmi dan tidak terkait penyelenggara JLPT.";
const FALLBACK_FONTS = '"Arial", "Hiragino Kaku Gothic ProN", "Yu Gothic", Meiryo, "Noto Sans JP", "Noto Sans CJK JP", sans-serif';

export const METER_DEFAULT_NAME = "Pejuang JLPT";

export type MeterImageKind = "certificate" | "story";
export const METER_IMAGE_SIZE: Record<MeterImageKind, { width: number; height: number }> = {
  certificate: { width: 1600, height: 1131 },
  story: { width: 1080, height: 1920 },
};

export type MeterImageData = {
  name: string;
  level: MeterLevel | null;
  levels: MeterLevelResult[];
  finishedAt: number;
};

/** Tulisan di dalam bunga: "LEVEL N3", atau "MENUJU N5" bila belum lulus N5. */
export function meterSealText(level: MeterLevel | null): { caption: string; level: MeterLevel } {
  return level ? { caption: "LEVEL", level } : { caption: "MENUJU", level: "N5" };
}

export function meterImageFileName(kind: MeterImageKind, { level, name }: Pick<MeterImageData, "level" | "name">): string {
  const safeName = clipMeterName(name.trim().replace(/[^\p{L}\p{M}\p{N}_-]+/gu, "-"));
  const parts = ["jlpt-meter", kind === "certificate" ? "sertifikat" : "story", level?.toLowerCase() ?? "menuju-n5", safeName];
  return `${parts.filter(Boolean).join("-")}.png`;
}

function formatDate(timestamp: number) {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(timestamp);
}

function createPainter(ctx: CanvasRenderingContext2D, family: string) {
  const setFont = (size: number, weight: number) => { ctx.font = `${weight} ${size}px ${family}`; };

  function text(value: string, x: number, y: number, size: number, options: { weight?: number; color?: string; align?: CanvasTextAlign; spacing?: number } = {}) {
    const { weight = 800, color = INK, align = "left", spacing = 0 } = options;
    setFont(size, weight);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    // letterSpacing belum ada di Safari lama; tanpa itu teks hanya lebih rapat.
    if ("letterSpacing" in ctx) ctx.letterSpacing = `${spacing}px`;
    ctx.fillText(value, x, y);
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    ctx.textAlign = "left";
  }

  /** Mengecilkan font sampai muat satu baris, lalu memotong bila masih kepanjangan. */
  function fitted(value: string, maxWidth: number, size: number, minSize: number, weight = 900) {
    let current = size;
    setFont(current, weight);
    while (current > minSize && ctx.measureText(value).width > maxWidth) setFont(--current, weight);
    let shown = value;
    while (shown.length > 1 && ctx.measureText(shown === value ? shown : `${shown}…`).width > maxWidth) shown = Array.from(shown).slice(0, -1).join("");
    return { value: shown === value ? value : `${shown.trimEnd()}…`, size: current };
  }

  function box(x: number, y: number, width: number, height: number, { fill, shadow = 0, border = 6, radius = 14 }: { fill: string; shadow?: number; border?: number; radius?: number }) {
    const trace = (offset: number) => {
      ctx.beginPath();
      ctx.moveTo(x + offset + radius, y + offset);
      ctx.arcTo(x + offset + width, y + offset, x + offset + width, y + offset + height, radius);
      ctx.arcTo(x + offset + width, y + offset + height, x + offset, y + offset + height, radius);
      ctx.arcTo(x + offset, y + offset + height, x + offset, y + offset, radius);
      ctx.arcTo(x + offset, y + offset, x + offset + width, y + offset, radius);
      ctx.closePath();
    };
    if (shadow) {
      trace(shadow);
      ctx.fillStyle = INK;
      ctx.fill();
    }
    trace(0);
    ctx.fillStyle = fill;
    ctx.fill();
    if (border) {
      ctx.lineWidth = border;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }

  function grid(width: number, height: number, color: string, step = 40) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = step; x < width; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
    for (let y = step; y < height; y += step) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
    ctx.stroke();
  }

  /** Bunga hanamaru dari logo, berpusat di (cx, cy) dengan lebar `size`. */
  function flower(cx: number, cy: number, size: number, { shadow = 0, outline = 26 }: { shadow?: number; outline?: number } = {}) {
    const petals = new Path2D(LOGO_PETALS_PATH);
    const scale = size / 850;
    const layer = (offset: number, fill: string) => {
      ctx.save();
      ctx.translate(cx + offset, cy + offset);
      ctx.scale(scale, scale);
      ctx.translate(-512, -512);
      ctx.lineJoin = "round";
      ctx.lineWidth = outline;
      ctx.strokeStyle = INK;
      ctx.fillStyle = fill;
      ctx.fill(petals);
      ctx.stroke(petals);
      ctx.restore();
    };
    if (shadow) layer(shadow, INK);
    layer(0, LOGO_COLORS.paper);
  }

  function seal(cx: number, cy: number, size: number, level: MeterLevel | null) {
    const label = meterSealText(level);
    flower(cx, cy, size, { shadow: size * 0.028 });
    text(label.caption, cx, cy - size * 0.13, size * 0.075, { weight: 900, align: "center", spacing: size * 0.012 });
    text(label.level, cx, cy + size * 0.175, size * 0.36, { weight: 900, align: "center", spacing: -size * 0.012 });
  }

  /** Logo Nihongofy kecil beserta namanya. */
  function brand(x: number, y: number, size: number) {
    flower(x + size / 2, y + size / 2, size, { outline: 44 });
    ctx.save();
    ctx.translate(x + size / 2, y + size / 2);
    ctx.scale((size / 850) * 0.75, (size / 850) * 0.75);
    ctx.translate(-530, -512);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 124;
    ctx.strokeStyle = INK;
    LOGO_NI_PATHS.forEach((path) => ctx.stroke(new Path2D(path)));
    ctx.restore();
    text("Nihongofy", x + size * 1.22, y + size * 0.69, size * 0.56, { weight: 900, spacing: -1 });
  }

  function levelBoxes(levels: MeterLevelResult[], x: number, y: number, width: number, height: number) {
    const gap = width * 0.022;
    const cell = (width - gap * (levels.length - 1)) / levels.length;
    levels.forEach((item, index) => {
      const left = x + index * (cell + gap);
      box(left, y, cell, height, { fill: item.passed ? GREEN : CORAL, border: 5, radius: 12 });
      text(item.level, left + cell / 2, y + height * 0.42, height * 0.31, { weight: 900, align: "center" });
      text(`${item.correct}/${METER_LEVEL_SIZE}`, left + cell / 2, y + height * 0.8, height * 0.25, { weight: 700, align: "center" });
    });
  }

  function qr(x: number, y: number, size: number) {
    // Tepi putih empat modul diwajibkan standar QR supaya mudah dipindai.
    const modules = METER_QR_ROWS.length + 8;
    const unit = Math.floor(size / modules);
    const inset = Math.round((size - unit * METER_QR_ROWS.length) / 2);
    box(x, y, size, size, { fill: "#ffffff", border: 5, radius: 12 });
    ctx.fillStyle = INK;
    METER_QR_ROWS.forEach((row, rowIndex) => {
      Array.from(row).forEach((bit, column) => {
        if (bit === "1") ctx.fillRect(x + inset + column * unit, y + inset + rowIndex * unit, unit, unit);
      });
    });
  }

  return { text, fitted, box, grid, seal, brand, levelBoxes, qr };
}

type Painter = ReturnType<typeof createPainter>;

function drawCertificate(ctx: CanvasRenderingContext2D, paint: Painter, data: MeterImageData, name: string) {
  const { width, height } = METER_IMAGE_SIZE.certificate;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);
  paint.grid(width, height, "#dbe6f7");
  paint.box(44, 44, width - 100, height - 100, { fill: "#ffffff", shadow: 14, border: 8, radius: 20 });

  // Panel kiri: level di dalam bunga.
  paint.box(80, 80, 500, height - 172, { fill: YELLOW, border: 6 });
  paint.seal(330, 400, 420, data.level);
  // 花丸 adalah bunga di logo: tanda "bagus sekali" dari guru di Jepang.
  const [praise, praiseMeaning] = data.level ? ["花丸", "“Bagus sekali!”"] : ["頑張れ", "“Semangat!”"];
  paint.text(praise, 330, 760, 64, { weight: 900, align: "center" });
  paint.text(praiseMeaning, 330, 816, 30, { weight: 800, align: "center" });
  paint.text(formatDate(data.finishedAt), 330, 940, 28, { weight: 700, align: "center" });

  const left = 640;
  const right = width - 100;
  const inner = right - left;
  paint.brand(left, 92, 72);
  paint.text(INSTAGRAM_HANDLE, right, 142, 28, { weight: 800, align: "right" });

  paint.text("SERTIFIKAT", left - 4, 294, 116, { weight: 900, spacing: -3 });
  paint.box(left, 324, 560, 64, { fill: BLUE, border: 5, radius: 10 });
  paint.text("PERKIRAAN LEVEL JLPT", left + 280, 369, 34, { weight: 900, align: "center", spacing: 1 });

  paint.text("Diberikan kepada", left, 462, 28, { weight: 700, color: MUTED });
  const fittedName = paint.fitted(name, inner, 84, 40);
  paint.text(fittedName.value, left, 556, fittedName.size, { weight: 900, spacing: 0 });
  ctx.fillStyle = INK;
  ctx.fillRect(left, 586, inner, 6);

  paint.levelBoxes(data.levels, left, 626, inner, 150);

  paint.qr(left, 812, 200);
  paint.text("Kamu level berapa?", left + 236, 862, 40, { weight: 900 });
  paint.text(METER_PUBLIC_ADDRESS, left + 236, 910, 32, { weight: 800 });
  paint.text("Perkiraan untuk belajar, bukan sertifikat resmi", left + 236, 972, 24, { weight: 600, color: MUTED });
  paint.text("dan tidak terkait penyelenggara JLPT.", left + 236, 1004, 24, { weight: 600, color: MUTED });
}

function drawStory(ctx: CanvasRenderingContext2D, paint: Painter, data: MeterImageData, name: string) {
  const { width, height } = METER_IMAGE_SIZE.story;
  const center = width / 2;
  ctx.fillStyle = YELLOW;
  ctx.fillRect(0, 0, width, height);
  paint.grid(width, height, "#e6bb00", 54);

  // Isi penting berada di y 250–1580: di luar itu tertutup antarmuka Instagram.
  paint.brand(center - 208, 256, 104);
  paint.text("LEVEL BAHASA", center, 474, 84, { weight: 900, align: "center", spacing: -2 });
  paint.text("JEPANGKU", center, 560, 84, { weight: 900, align: "center", spacing: -2 });
  paint.seal(center, 874, 500, data.level);

  paint.box(80, 1190, width - 172, 292, { fill: "#ffffff", shadow: 12, border: 7, radius: 18 });
  const fittedName = paint.fitted(name, width - 260, 58, 34);
  paint.text(fittedName.value, center - 6, 1264, fittedName.size, { weight: 900, align: "center" });
  paint.text(formatDate(data.finishedAt), center - 6, 1304, 26, { weight: 700, align: "center", color: MUTED });
  paint.levelBoxes(data.levels, 116, 1328, width - 244, 122);

  paint.qr(80, 1522, 190);
  paint.text("Cek levelmu juga!", 304, 1584, 50, { weight: 900 });
  paint.text(METER_PUBLIC_ADDRESS, 304, 1640, 38, { weight: 800 });
  paint.text(INSTAGRAM_HANDLE, 304, 1690, 30, { weight: 700 });
  paint.text(DISCLAIMER, center, 1786, 21, { weight: 600, align: "center" });
}

export async function createMeterImage(kind: MeterImageKind, data: MeterImageData): Promise<File> {
  const geist = getComputedStyle(document.documentElement).getPropertyValue("--font-geist-sans").trim();
  const family = geist ? `${geist}, ${FALLBACK_FONTS}` : FALLBACK_FONTS;
  // Canvas tidak memicu unduhan font; tanpa ini gambar pertama bisa memakai Arial.
  if (geist) await Promise.allSettled([600, 700, 800, 900].map((weight) => document.fonts.load(`${weight} 32px ${geist}`)));

  const canvas = document.createElement("canvas");
  canvas.width = METER_IMAGE_SIZE[kind].width;
  canvas.height = METER_IMAGE_SIZE[kind].height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Browser belum mendukung ekspor gambar.");

  const paint = createPainter(ctx, family);
  const name = clipMeterName(data.name.trim()) || METER_DEFAULT_NAME;
  if (kind === "certificate") drawCertificate(ctx, paint, data, name);
  else drawStory(ctx, paint, data, name);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => (value ? resolve(value) : reject(new Error("Gambar gagal dibuat."))), "image/png");
  });
  return new File([blob], meterImageFileName(kind, { ...data, name }), { type: "image/png" });
}

export { downloadQuizImage as downloadMeterImage } from "@/features/kana/quiz/image-export";
