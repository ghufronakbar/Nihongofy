import { PublicFooter } from "@/components/marketing/public-footer";
import { PublicHeader } from "@/components/marketing/public-header";
import { FEATURES } from "@/constants";

// Layout ini TIDAK membaca sesi/cookie. Membacanya membuat setiap halaman publik
// dirender ulang per request (Vercel Function + query DB), termasuk kunjungan
// crawler — itu yang menghabiskan kuota Fluid Active CPU (team di-pause
// 8 Desember 2026). Status login di header ditangani di browser, lihat
// src/lib/session-hint.ts. Halaman yang memang butuh sesi membacanya sendiri dan
// tetap dinamis.
//
// Batas atas umur cache halaman publik yang bisa dirender statis. Halaman boleh
// menyetel nilai lebih kecil; perubahan konten sebaiknya memanggil
// revalidatePath/revalidateTag supaya tidak menunggu selama ini.
export const revalidate = 86400;

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-[100dvh] flex-1 flex-col">
      <a href="#main-content" className="skip-link">
        Lewati ke konten
      </a>
      <PublicHeader features={FEATURES} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
