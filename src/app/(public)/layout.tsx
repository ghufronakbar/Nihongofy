import { PublicFooter } from "@/components/marketing/public-footer";
import { PublicHeader } from "@/components/marketing/public-header";
import { getFeatures } from "@/lib/app-config";

// Layout ini TIDAK membaca sesi/cookie. Membacanya membuat setiap halaman publik
// dirender ulang per request (Vercel Function + query DB), termasuk kunjungan
// crawler — itu yang menghabiskan kuota Fluid Active CPU (team di-pause
// 8 Desember 2026). Status login di header ditangani di browser, lihat
// src/lib/session-hint.ts. Halaman yang memang butuh sesi membacanya sendiri dan
// tetap dinamis.
//
// Batas atas umur cache halaman publik yang bisa dirender statis (7 hari). Next
// memakai nilai TERKECIL dari layout, halaman, dan setiap `unstable_cache` yang
// dibaca, jadi halaman boleh menyetel nilai lebih kecil tetapi tidak lebih besar.
// Perubahan konten wajib memanggil revalidatePath/updateTag supaya tidak menunggu
// selama ini; flag modul diubah lewat /admin/ops, yang membatalkan semuanya.
export const revalidate = 604800;

export default async function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const featureFlags = await getFeatures();
  return (
    <div className="flex min-h-[100dvh] flex-1 flex-col">
      <a href="#main-content" className="skip-link">
        Lewati ke konten
      </a>
      <PublicHeader features={featureFlags} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
