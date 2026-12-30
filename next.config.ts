import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Font Jepang untuk report PDF /progress dibaca lewat fs saat runtime, jadi
  // harus ikut dibundel ke function route-nya secara eksplisit.
  outputFileTracingIncludes: {
    "/api/progress/report": ["./assets/fonts/**/*"],
    // Shard kamus dibaca lewat fs hanya oleh Route Handler lookup, jadi cukup
    // dibundel ke route itu (dulu "/*" karena lookup-nya Server Action yang
    // berjalan di function setiap halaman). Hanya shard terkompresi yang sudah
    // dibangun yang dipaketkan, tidak pernah arsip sumbernya.
    "/api/dictionary/lookup": ["./assets/dictionary/**/*"],
  },
  // Buang file yang ikut ter-trace tetapi tidak pernah dimuat, supaya bundle
  // function kecil (Functions Storage Vercel Hobby dibatasi 10 GB). Diukur dari
  // build 9 Desember 2026: satu route ±130 MB, ±57 MB-nya runtime Prisma ini.
  // Daftar ini diverifikasi dengan build standalone; lihat bagian "Ukuran Bundle
  // Function" di docs/operations/engineering-baseline.md.
  outputFileTracingExcludes: {
    "/*": [
      // Prisma: client hasil generate memakai engineType "library" (engine native
      // `.prisma/client/*.node` + `runtime/library.js`), engineWasm/compilerWasm
      // undefined. Varian wasm, edge, dan react-native tidak pernah dimuat.
      // WAJIB ditinjau ulang bila pindah ke driver adapter, engineType "client",
      // atau Prisma 7 — mereka membutuhkan file wasm ini.
      "./node_modules/@prisma/client/runtime/query_engine_bg.*",
      "./node_modules/@prisma/client/runtime/query_compiler_bg.*",
      "./node_modules/@prisma/client/runtime/wasm-*",
      "./node_modules/@prisma/client/runtime/edge*",
      "./node_modules/@prisma/client/runtime/react-native*",
      // sharp hanya dipakai pengoptimal `/_next/image`. Di Vercel optimasi gambar
      // dijalankan layanan gambar Vercel, bukan function kita, dan kode kita tidak
      // mengimpor sharp. `@img/sharp-wasm32` tidak punya batasan platform, jadi
      // tanpa baris ini ikut terpasang dan terbundel juga di Vercel.
      "./node_modules/sharp/**/*",
      "./node_modules/@img/**/*",
    ],
  },
  async headers() {
    return [
      {
        // Halaman persetujuan agen: tidak boleh dibingkai situs lain (clickjacking
        // pada tombol Izinkan), dan alamatnya yang memuat parameter login tidak
        // boleh ikut terkirim sebagai referrer.
        source: "/oauth/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // Mode baca per mondai dan indeks diskusi per halaman dulu beralamat query
      // (`?mondai=<id>`, `?page=<n>`) yang di-rewrite ke route statis. Router
      // Next 16 menebak route dari pathname saja dan mem-prefetch URL tanpa
      // query sebagai templat, sehingga klik ke mondai/halaman yang belum
      // ter-prefetch menampilkan mondai pertama/halaman 1. Alamatnya kini path;
      // URL lama (bookmark, tautan bagikan) diarahkan permanen. Query aslinya
      // ikut terbawa ke tujuan (perilaku redirect Next) dan diabaikan halaman.
      {
        source: "/test-package/:id(\\d{1,9})/questions",
        has: [{ type: "query", key: "mondai", value: "(?<mondai>\\d{1,9})" }],
        destination: "/test-package/:id/questions/mondai/:mondai",
        permanent: true,
      },
      // `?page=1` tidak diarahkan: indeksnya sendiri adalah halaman 1.
      ...["/discussion", "/bunpou/discussion", "/flashcard/discussion"].map((source) => ({
        source,
        has: [{ type: "query" as const, key: "page", value: "(?<page>[2-9]|[1-9]\\d{1,3})" }],
        destination: `${source}/page/:page`,
        permanent: true,
      })),
      {
        source: "/first-time-setup",
        destination: "/register",
        permanent: true,
      },
      {
        // Tebak Kotoba pindah dari modul Kana ke menu sendiri (13 Desember 2026).
        // Query `?bab=` dan `?cakupan=` ikut terbawa, jadi tautan lama tetap
        // membuka bab yang sama.
        source: "/kana/kotoba",
        destination: "/kotoba",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
