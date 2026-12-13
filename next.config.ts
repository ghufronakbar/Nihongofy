import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Font Jepang untuk report PDF /progress dibaca lewat fs saat runtime, jadi
  // harus ikut dibundel ke function route-nya secara eksplisit.
  outputFileTracingIncludes: {
    "/api/progress/report": ["./assets/fonts/**/*"],
    // Server Actions can run on every page containing a DictionaryScope.
    // Only compressed, prebuilt shards are packaged, never the source archive.
    "/*": ["./assets/dictionary/**/*"],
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
