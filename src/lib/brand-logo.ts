/**
 * Logo Nihongofy: bunga hanamaru (花丸, tanda "bagus sekali" dari guru di Jepang)
 * berisi huruf に. Satu sumber bentuk untuk favicon, ikon aplikasi, logo di
 * header/sidebar, dan file brand di `assets/brand/logo/`.
 *
 * Semua bentuk berupa path, tanpa teks, sehingga hasilnya sama di renderer mana
 * pun (berbeda dari logo 語 lama yang bergantung pada font sistem).
 */

export const LOGO_COLORS = {
  yellow: "#facc00",
  ink: "#111111",
  paper: "#ffffff",
} as const;

/** Kanvas semua varian: 1024 × 1024, pusat di (512, 512). */
export const LOGO_VIEWBOX = "0 0 1024 1024";

/** Delapan kelopak hanamaru. */
export const LOGO_PETALS_PATH =
  "M805.8 633.7A125.3 125.3 0 1 1 633.7 805.8A125.3 125.3 0 1 1 390.3 805.8A125.3 125.3 0 1 1 218.2 633.7A125.3 125.3 0 1 1 218.2 390.3A125.3 125.3 0 1 1 390.3 218.2A125.3 125.3 0 1 1 633.7 218.2A125.3 125.3 0 1 1 805.8 390.3A125.3 125.3 0 1 1 805.8 633.7Z";

/** Tiga goresan に: batang kiri, garis atas, lengkung bawah. */
export const LOGO_NI_PATHS = [
  "M318 268C288 420 288 604 318 756",
  "M512 338C590 346 668 346 744 338",
  "M500 604C508 752 654 764 772 706",
] as const;

/** Menempatkan に di tengah bunga. */
export const LOGO_NI_TRANSFORM = "translate(512 512) scale(0.75) translate(-530 -512)";

export function logoMarkTransform(scale: number) {
  return `translate(512 512) scale(${scale}) translate(-512 -512)`;
}

/** Ketebalan garis; varian `bold` untuk ukuran 48 px ke bawah supaya tidak luruh. */
export function logoStrokeWidths(bold = false) {
  return bold ? { outline: 64, ni: 140 } : { outline: 44, ni: 124 };
}

export type LogoBackground = "square" | "rounded" | "none";

export type LogoSvgOptions = {
  /** Latar kuning penuh, bersudut membulat, atau transparan. */
  background: LogoBackground;
  /** Skala bunga terhadap kanvas. */
  scale: number;
  bold?: boolean;
};

export const LOGO_PRESETS = {
  /** Foto profil media sosial; aman dipotong lingkaran. */
  profile: { background: "square", scale: 0.9 },
  /** favicon.ico dan ikon 32 px. */
  favicon: { background: "square", scale: 0.94, bold: true },
  /** Ikon aplikasi `purpose: any`, apple-icon, dan `public/icon.svg`. */
  app: { background: "rounded", scale: 0.9 },
  /** Ikon maskable: bunga di dalam safe zone lingkaran 80% kanvas. */
  maskable: { background: "square", scale: 0.8 },
  /** Bunga saja di atas latar transparan, untuk Canva dan desain lain. */
  mark: { background: "none", scale: 1.06 },
} as const satisfies Record<string, LogoSvgOptions>;

/** Radius sudut latar `rounded`, sama dengan ikon aplikasi sebelumnya (16%). */
const ROUNDED_RADIUS = 164;

export function logoSvg({ background, scale, bold = false }: LogoSvgOptions) {
  const { ink, paper, yellow } = LOGO_COLORS;
  const stroke = logoStrokeWidths(bold);
  const backdrop =
    background === "none"
      ? ""
      : `<rect width="1024" height="1024"${background === "rounded" ? ` rx="${ROUNDED_RADIUS}"` : ""} fill="${yellow}"/>`;
  const ni = LOGO_NI_PATHS.map((d) => `<path d="${d}"/>`).join("");

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOGO_VIEWBOX}" width="1024" height="1024">` +
    `<title>Nihongofy</title>${backdrop}` +
    `<g transform="${logoMarkTransform(scale)}">` +
    `<path d="${LOGO_PETALS_PATH}" fill="${paper}" stroke="${ink}" stroke-width="${stroke.outline}" stroke-linejoin="round"/>` +
    `<g transform="${LOGO_NI_TRANSFORM}" fill="none" stroke="${ink}" stroke-width="${stroke.ni}" stroke-linecap="round" stroke-linejoin="round">${ni}</g>` +
    `</g></svg>\n`
  );
}

/** Untuk `<img src>` di `ImageResponse`. */
export function logoSvgDataUri(options: LogoSvgOptions) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(logoSvg(options))}`;
}
