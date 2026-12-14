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
  async rewrites() {
    return {
      // Sebelum filesystem: `/test-package/[id]/questions` sendiri adalah page,
      // jadi rewrite `afterFiles` tidak akan pernah dicoba.
      beforeFiles: [
        {
          // Mode baca per mondai tetap beralamat `?mondai=<id>`, tetapi dilayani
          // halaman statis per mondai (query string membuat page dinamis).
          source: "/test-package/:id(\\d{1,9})/questions",
          has: [{ type: "query", key: "mondai", value: "(?<mondai>\\d{1,9})" }],
          destination: "/test-package/:id/questions/mondai/:mondai",
        },
        // Indeks diskusi: `?page=<n>` dilayani halaman statis per nomor halaman.
        // Nomor tidak valid (0, huruf) tidak cocok dan jatuh ke halaman pertama.
        ...["/discussion", "/bunpou/discussion", "/flashcard/discussion"].map((source) => ({
          source,
          has: [{ type: "query" as const, key: "page", value: "(?<page>[1-9]\\d{0,3})" }],
          destination: `${source}/page/:page`,
        })),
      ],
    };
  },
  async redirects() {
    return [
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
