import type { ReactNode } from "react";

/**
 * Konten berbeda untuk tamu dan user login di halaman publik yang dirender
 * statis. Server tidak membaca sesi, jadi keduanya dirender dan varian
 * `signed-in:` memilih yang tampil sebelum paint (lihat src/lib/session-hint.ts).
 * `display: contents` membuat pembungkusnya tidak ikut tata letak, sehingga
 * anak-anaknya tetap menjadi item flex/grid milik induknya.
 *
 * Hanya untuk tampilan. Jangan menaruh data pribadi di `member`: HTML-nya sama
 * untuk semua pengunjung.
 */
export function SignedInSwitch({ guest, member }: { guest: ReactNode; member: ReactNode }) {
  return (
    <>
      <span className="contents signed-in:hidden">{guest}</span>
      <span className="hidden signed-in:contents">{member}</span>
    </>
  );
}
