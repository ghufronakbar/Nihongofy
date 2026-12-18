import { ImageResponse } from "next/og";
import { LOGO_PRESETS, logoSvgDataUri } from "@/lib/brand-logo";

/**
 * Ikon PNG untuk `manifest.webmanifest`. Android menolak memasang PWA yang
 * hanya menyediakan ikon SVG, dan butuh varian `maskable` tersendiri karena
 * ikon `any` akan terpotong saat OS menerapkan mask-nya.
 *
 * Dirender lewat `next/og` alih-alih menyimpan PNG di `public/`, mengikuti
 * `icon.tsx` dan `apple-icon.tsx`. Bentuknya dari `src/lib/brand-logo.ts`.
 */
const VARIANTS = {
  "192": { size: 192, maskable: false },
  "512": { size: 512, maskable: false },
  maskable: { size: 512, maskable: true },
} as const;

type Variant = keyof typeof VARIANTS;

function isVariant(value: string): value is Variant {
  return value in VARIANTS;
}

export function generateStaticParams() {
  return Object.keys(VARIANTS).map((variant) => ({ variant }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ variant: string }> },
) {
  const { variant } = await params;
  if (!isVariant(variant)) return new Response("Not found", { status: 404 });

  const { size, maskable } = VARIANTS[variant];
  // Maskable memakai latar penuh dengan bunga di dalam safe zone; varian `any`
  // bersudut membulat seperti ikon aplikasi pada umumnya.
  const preset = maskable ? LOGO_PRESETS.maskable : LOGO_PRESETS.app;

  return new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element -- ImageResponse merender <img>, bukan halaman.
    <img src={logoSvgDataUri(preset)} width={size} height={size} alt="" />,
    {
      width: size,
      height: size,
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=604800, immutable",
      },
    },
  );
}
