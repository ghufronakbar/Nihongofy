import { renderGentsukiOgImage } from "@/components/seo/og-gentsuki-card";

/**
 * Gambar share semua halaman /gentsuki, dirender sekali saat build.
 *
 * Bukan `opengraph-image.tsx`: file metadata di dalam route group mendapat
 * akhiran hash di URL-nya (mis. `/gentsuki/opengraph-image-ll6kil`), sehingga
 * halaman turunan tidak bisa merujuknya. Route handler ini punya URL tetap
 * (`GENTSUKI_OG_IMAGES` di `src/features/gentsuki/metadata.ts`).
 */
export const dynamic = "force-static";

export function GET() {
  return renderGentsukiOgImage();
}
