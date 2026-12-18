/**
 * Menulis ulang file logo statis dari `src/lib/brand-logo.ts`:
 * `public/icon.svg`, `src/app/favicon.ico`, dan file brand di `assets/brand/logo/`.
 * Ikon PNG lain (`icon`, `apple-icon`, `/app-icon/*`) dirender saat build.
 *
 *   npm run brand:assets
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { LOGO_PRESETS, logoSvg, type LogoSvgOptions } from "../src/lib/brand-logo";

// Dijalankan lewat npm script, jadi cwd adalah root project.
const root = process.cwd();
const brandDir = path.join(root, "assets/brand/logo");

function png(options: LogoSvgOptions, size: number) {
  // Density tinggi supaya SVG dirasterisasi tajam sebelum diperkecil.
  return sharp(Buffer.from(logoSvg(options)), { density: 288 }).resize(size, size).png().toBuffer();
}

/** ICO berisi PNG (didukung semua browser modern), satu entri per ukuran. */
async function ico(options: LogoSvgOptions, sizes: number[]) {
  const images = await Promise.all(sizes.map((size) => png(options, size)));
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach((image, index) => {
    const entry = 6 + 16 * index;
    header.writeUInt8(sizes[index] % 256, entry);
    header.writeUInt8(sizes[index] % 256, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(image.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += image.length;
  });
  return Buffer.concat([header, ...images]);
}

async function main() {
  await mkdir(brandDir, { recursive: true });
  await writeFile(path.join(root, "public/icon.svg"), logoSvg(LOGO_PRESETS.app));
  await writeFile(path.join(root, "src/app/favicon.ico"), await ico(LOGO_PRESETS.favicon, [16, 32, 48]));

  for (const [name, preset] of [
    ["nihongofy-profile", LOGO_PRESETS.profile],
    ["nihongofy-mark", LOGO_PRESETS.mark],
  ] as const) {
    await writeFile(path.join(brandDir, `${name}.svg`), logoSvg(preset));
    await writeFile(path.join(brandDir, `${name}.png`), await png(preset, 1080));
  }

  console.log("Logo ditulis ke public/icon.svg, src/app/favicon.ico, dan assets/brand/logo/.");
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
