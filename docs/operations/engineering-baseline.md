# Engineering Baseline

## Gate Wajib

Setelah setiap perubahan, jalankan:

```bash
npm run verify
```

Perintah tersebut menjalankan lint tanpa toleransi warning, TypeScript strict check, lalu production
build. Untuk diagnosis, masing-masing gate dapat dijalankan dengan `npm run lint`,
`npm run typecheck`, dan `npm run build`.

Perubahan belum siap diserahkan bila salah satu gate gagal. Pengecualian harus ditulis sebagai
release blocker dengan owner dan alasan, bukan dilewati diam-diam.

GitHub Actions menjalankan gate yang sama dan `prisma validate` pada pull request serta push ke
`main` melalui `.github/workflows/quality.yml`. Placeholder environment di workflow hanya dipakai
untuk validasi/build dan tidak memiliki akses ke layanan production.

## Ukuran Bundle Function

Vercel Hobby membatasi **Functions Storage** 10 GB. Angka itu adalah total bundle function dari
semua deployment yang masih disimpan (deployment production disimpan 30 hari). Per 14 Desember
2026 tercatat 2,41 GB setelah 7 deploy, kira-kira 345 MB per deploy. Melewati batas bisa memblokir
deploy baru. Menghapus deployment lama menghentikan pertambahan, tetapi angka hari yang sudah
lewat tidak turun.

Hasil pemangkasan 14 Desember 2026, diukur dari `.next/server/**/*.nft.json` setelah `npm run build`:

| Bundle | Sebelum | Sesudah |
| --- | --- | --- |
| Halaman/route (median; ±57 MB runtime Prisma, 27 MB sharp lokal, 16,5 MB kamus) | ±128 MB | 29,9 MB |
| Terbesar sesudahnya (`/api/progress/report`, membawa font PDF) | tidak diukur terpisah | 45,5 MB |
| `/api/dictionary/lookup` (satu-satunya pembawa shard kamus) | — | 42,7 MB |
| Proxy (`middleware.js.nft.json`) | 80,7 MB | 1,9 MB |

Aturan yang menjaga angka ini:

- `outputFileTracingExcludes["/*"]` di `next.config.ts` membuang varian wasm/edge/react-native
  runtime Prisma (client memakai engine `library`) serta `sharp`/`@img` (optimasi `/_next/image` di
  Vercel dijalankan layanan gambar Vercel). Tinjau ulang daftar Prisma bila pindah ke driver
  adapter, `engineType = "client"`, atau Prisma 7.
- Exclude itu **tidak berlaku untuk trace proxy** (Turbopack, sudah dicoba dengan key `/proxy`,
  `/middleware`, `**`). Proxy hanya boleh mengimpor modul ringan: `@/lib/session` (tanpa Prisma),
  bukan `@/lib/auth`.
- File server besar yang dibaca lewat `fs` di-include hanya ke route yang membacanya, jangan dengan
  key `"/*"`. Bila datanya dipakai dari banyak halaman, layani lewat satu Route Handler (contoh:
  kamus) karena Server Action ikut dibundel ke function setiap halaman pemanggilnya.
- Setelah mengubah dependency server, cek ulang trace hasil build: tidak boleh ada
  `@prisma/client/runtime/query_*`, `sharp`, atau `assets/dictionary` di luar route lookup.
  Sebelum mengubah daftar exclude, jalankan build `output: "standalone"` sementara (tanpa commit)
  dan uji route yang memakai database. Build standalone hanya berisi file hasil trace, jadi file
  yang ternyata dibutuhkan akan gagal di sana. `next start` biasa memakai `node_modules` lengkap
  dan tidak bisa menangkap masalah ini.
- Kumpulkan perubahan sebelum push. Setiap deploy menambah satu salinan bundle ke Functions
  Storage, mengosongkan cache ISR yang tidak dibuat saat build, dan mengganti nama chunk JS/CSS.

## Menjaga Fluid Active CPU dan ISR Writes

Vercel Hobby memberi 4 jam Active CPU dan 200 ribu ISR write per 30 hari. Pengukuran 17 Desember
2026 (12 jam, 88 detik CPU): `/bunpou/[key]` 41%, `/login` + `/register` + `/report` 13%, gambar OG
paket soal ±2 detik per permintaan. Aturan yang menjaganya tetap turun:

- **Umur ISR = nilai terkecil** dari `revalidate` di layout, di halaman, dan di setiap
  `unstable_cache` yang dibaca halaman itu. Menaikkan satu saja tidak berpengaruh. Cek kolom
  Revalidate di tabel route `npm run build`, atau `x-nextjs-cache`/`Cache-Control` lewat
  `next start`. Halaman publik tanpa nilai sendiri memakai 7 hari; kesegaran datang dari `updateTag`/`revalidatePath`,
  bukan dari umur pendek.
- **Batalkan sesempit mungkin.** Setelah seed satu paket, hapus cache paket itu di `/admin/ops`, bukan
  tag `test-package-question-bank` atau `bunpou-catalog`: keduanya merender ulang mode baca semua
  paket (±850 halaman, ±200 ms CPU per halaman). Pengukuran 30 Desember 2026 (12 jam, ±1 menit CPU):
  mode baca ±36 detik, saat umurnya masih 1 jam dan setiap pengunjung layar lebar mem-prefetch semua
  mondai paket.
- **Tautan ke route dinamis yang ada di banyak halaman memakai `prefetch={false}`.** Prefetch
  bawaan `<Link>` menjalankan Function setiap kali tautannya terlihat. Untuk `/login`, `/register`,
  dan `/report` dijaga `src/components/marketing/auth-link-prefetch.test.ts`.
- **`opengraph-image.tsx` di route `[param]` wajib mengekspor `generateStaticParams`** (boleh
  `[]`). Tanpa itu gambarnya dirender ulang setiap permintaan, dan `public, max-age=0` membuat CDN
  tidak menyimpannya.
- **Setiap deployment memulai cache ISR dari nol**, jadi push adalah biaya. `ignoreCommand` di
  `vercel.json` (`scripts/vercel-ignore-build.sh`) melewati build bila yang berubah sejak deployment
  terakhir hanya `docs/`, `plan/`, `.claude/`, dan Markdown di root. Commit kosong tetap di-build.
  Build yang dilewati tampil sebagai *Canceled* di dashboard; untuk memaksa build, pakai Redeploy
  dan hilangkan centang "Use project's Ignore Build Step".

## Handoff Perubahan

Setiap fase/perubahan harus menyertakan:

1. Ringkasan perilaku yang berubah dan route/action yang terdampak.
2. Catatan migration dengan format di [migrations.md](./migrations.md), termasuk pernyataan eksplisit
   bila tidak ada perubahan schema/data.
3. Daftar skenario manual yang harus dijalankan user, diambil dari
   [manual-test-checklist.md](../verification/manual-test-checklist.md).
4. Hasil `npm run verify` dan validation/seed tambahan yang relevan.
5. Known issue, severity, owner, dan release decision.

## Structured Logging dan Error Monitoring

Server menulis satu object JSON per event melalui `src/lib/server-logger.ts`. Error yang tidak
tertangani pada render, Route Handler, Server Action, dan Proxy ditangkap oleh hook Next.js di
`src/instrumentation.ts`. Error yang sengaja ditangani harus memanggil `reportServerError` sebelum
memberi response generik; `/api/ping` menjadi contoh boundary tersebut.

Kontrak minimum event:

```json
{
  "timestamp": "2026-09-02T00:00:00.000Z",
  "level": "error",
  "service": "jlpt-exam",
  "event": "next.request.unhandled_error",
  "incidentId": "optional-correlation-id",
  "error": { "name": "Error", "message": "safe message" }
}
```

Aturan logging:

- Gunakan nama event stabil dengan format domain dan kejadian, misalnya `exam.submit.failed`.
- Log metadata operasional minimum; jangan log seluruh request, form input, Prisma row, atau response.
- Redaction terpusat menutup cookie, authorization, token, password, secret, URL database, API key,
  email/username, user ID, IP, answer payload, selected/correct answer, answer key, dan explanation.
- Query string dibuang dari path error global. Header request tidak disalin ke event.
- Stack hanya dicetak di non-production. Client menerima pesan generik dan `incidentId` bila perlu.
- Jangan memakai `console.*` langsung pada runtime server untuk error aplikasi. Seed/CLI boleh tetap
  memakai output terminal karena bukan request runtime dan tidak menerima data user.

Hook ini menyediakan error capture terpusat tanpa vendor lock-in. Environment production wajib
mengirim stdout/stderr JSON ke log drain yang memiliki retention dan alert untuk event level `error`.
Alert minimum: setiap `P0` segera, lonjakan error per route, dan kegagalan health/database berulang.

## Baseline Phase 0

| Pemeriksaan | Hasil implementasi 2 September 2026 |
|---|---|
| `npm run lint` | Lulus, 0 error dan 0 warning |
| `npm run typecheck` | Lulus |
| `npm run build` | Lulus setelah instrumentation ditambahkan |
| Perubahan schema | Tidak ada |
| Automated test framework | Tidak ditambahkan sesuai keputusan roadmap |
