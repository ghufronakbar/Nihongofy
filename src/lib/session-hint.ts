// Penanda login untuk TAMPILAN saja, bukan otorisasi.
//
// Halaman publik dirender statis (ISR) supaya kunjungan tamu dan crawler
// dilayani CDN tanpa memanggil Vercel Function. Akibatnya server tidak boleh
// membaca cookie sesi saat merender halaman itu, jadi header tidak tahu apakah
// pengunjung sedang login. Cookie `signed_in=1` (bukan HttpOnly, tanpa isi
// rahasia) memberi tahu browser hal itu: skrip inline di <head> memasang
// `data-auth="in"` pada <html> sebelum paint, lalu varian Tailwind `signed-in:`
// menampilkan tombol yang sesuai tanpa kedipan.
//
// Cookie ini bisa basi (sesi kedaluwarsa atau dicabut dari perangkat lain).
// Akibatnya hanya tombol "Dashboard" yang tampil keliru; route terlindungi tetap
// memeriksa sesi asli, dan Proxy menghapus penanda basi saat mengalihkan ke
// /login serta memasangnya kembali untuk sesi lama yang belum punya penanda.
//
// Modul ini sengaja tanpa import supaya aman dipakai di server, Proxy, dan client.

export const SESSION_HINT_COOKIE_NAME = "signed_in";
export const SESSION_HINT_ATTRIBUTE = "data-auth";

/** Sama dengan SESSION_DURATION_SECONDS di src/constants (tidak diimpor: modul itu memvalidasi env). */
export const SESSION_HINT_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export const SESSION_HINT_COOKIE_OPTIONS = {
  httpOnly: false,
  secure: true,
  sameSite: "lax",
  path: "/",
} as const;

export function hasSessionHint(cookieHeader: string) {
  return cookieHeader.split(/;\s*/).includes(`${SESSION_HINT_COOKIE_NAME}=1`);
}

/** Dijalankan sinkron di <head> sebelum paint; harus mandiri (tanpa closure ke modul ini). */
export const SESSION_HINT_SCRIPT = `(function(){try{if(document.cookie.split(/;\\s*/).indexOf("${SESSION_HINT_COOKIE_NAME}=1")>-1)document.documentElement.setAttribute("${SESSION_HINT_ATTRIBUTE}","in")}catch(e){}})()`;

/**
 * Navigasi client tidak merender ulang root layout, jadi setelah login/logout
 * atribut di <html> disinkronkan ulang dari cookie.
 */
export function syncSessionHint() {
  const root = document.documentElement;
  if (hasSessionHint(document.cookie)) root.setAttribute(SESSION_HINT_ATTRIBUTE, "in");
  else root.removeAttribute(SESSION_HINT_ATTRIBUTE);
}
