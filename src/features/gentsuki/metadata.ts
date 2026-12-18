import { OG_SIZE } from "@/lib/seo";

export const GENTSUKI_PATH = "/gentsuki";
export const GENTSUKI_OG_ALT = "Belajar SIM gentsuki Jepang: kotoba, soal 〇×, dan mock test per bab";

/** Gambar share bersama semua halaman /gentsuki, dilayani `gentsuki/share-image/route.tsx`. */
export const GENTSUKI_OG_IMAGES = [
  { url: `${GENTSUKI_PATH}/share-image`, width: OG_SIZE.width, height: OG_SIZE.height, alt: GENTSUKI_OG_ALT },
];
