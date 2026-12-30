# Modul Paket Tes dan Bank Soal

## Status Aktual

**Fungsional, tetapi isi database development belum selengkap fixture repository.** Listing, detail, mode baca, riwayat per paket, guest start, dan pembuatan attempt sudah aktif.

## Feature Flag

`AppConfig.testPackage` (default `true`) mengendalikan seluruh alur Mock JLPT: modul ini, [Exam runner](exam.md), dan [Result](result.md). Saat `false`:

- `/test-package/*`, `/exam/*`, dan `/result/*` mengembalikan 404 lewat guard `layout.tsx` di masing-masing segmen.
- Menu Mock JLPT di header dan footer, tombol "Cari paket JLPT" di halaman 404, serta entri sitemap/robots tidak dirender.
- Home: kartu Mock JLPT dan section "Cara belajar" tidak dirender; kicker hero, subjudul, dan CTA penutup memakai copy tanpa mock test; tombol "Pilih mock test" hilang untuk user login.
- Dashboard: kartu "Total Selesai", "Attempt Terakhir", kartu Mock Test Penuh, dan tombol ke paket ujian tidak dirender.
- Profile: statistik "Latihan seksi selesai" dan "Mock JLPT" tidak dirender.
- History dan Progress tetap tampil (flag masing-masing), tetapi tombol hasil/lanjutkan ujian dan link ke paket tes disembunyikan.
- Analytics menyembunyikan tren skor, analisis per level, badge mock, dan pilihan scope; halaman hanya menampilkan latihan cepat.
- Data `Attempt` tidak dihapus. Server Action test package, exam, dan result tidak mengecek flag.

## Route

- `/test-package`
- `/test-package/[id]`
- `/test-package/[id]/questions`

## Fitur Aktif

- Listing paket dikelompokkan per level.
- Detail menampilkan section yang tersedia, durasi resmi per session sebagai referensi, dan history attempt user.
- User dapat memilih full mock atau latihan satu section.
- Guest dapat mulai tanpa membuat row `Attempt`.
- Mode baca menampilkan seluruh soal, kunci, explanation bila ada, furigana, audio/image, serta
  transkrip CHOUKAI yang dapat ditampilkan/disembunyikan per soal. Copy question dan comment user
  login tetap tersedia.
- Mode baca dirender statis per mondai (ISR, `revalidate = 604800`) dan tidak membaca sesi.
  `/test-package/[id]/questions` menampilkan mondai pertama; mondai lain beralamat
  `/test-package/[id]/questions/mondai/[mondaiId]` (`readingModeHref` di `reading-mode.ts`). Id
  mondai yang tidak ada di paket dialihkan ke halaman dasar. Canonical kedua route menunjuk
  `/test-package/[id]/questions`. URL lama `?mondai=<id>` diarahkan permanen oleh `redirects` di
  `next.config.ts`.
- Jangan kembali ke alamat berbasis query yang di-rewrite: router Next 16 menebak route dari
  pathname saja (optimistic routing) dan mem-prefetch URL tanpa query sebagai templat, sehingga
  klik ke mondai yang belum ter-prefetch menampilkan mondai pertama (bug 14 Desember 2026).
- Header paket dan Daftar Mondai ada di `questions/layout.tsx` (`ReadingModeShell`) supaya tidak
  ikut dipasang ulang saat pindah mondai (posisi scroll sidebar tetap); mondai aktif dibaca dari
  URL oleh `ReadingModeNavList` (`useParams`). Halaman merender `ReadingModeMondai`; keduanya di
  `components/reading-mode-view.tsx`, data paket lewat `getTestPackageReadingData` (tanpa sesi,
  tanpa catatan). Tautan mondai memakai `prefetch={true}` karena prefetch bawaan tidak mengambil
  apa pun untuk route ini (router sudah mengenal polanya dan memperlakukannya seperti route
  dinamis); prefetch penuh dilayani dari cache prerender `.rsc` di CDN. Di layar lebar semua mondai
  di-prefetch penuh saat browser senggang (`ReadingModePrefetch`), jadi perpindahan biasanya
  instan. Bila belum ter-prefetch, `ReadingModeNavigation` langsung
  memindahkan sorotan ke mondai tujuan dan `ReadingModeContent` meredupkan isi lama dengan label
  "Memuat mondai…" sampai halaman baru tiba; tautan juga memberi tanda pending
  (`NavLinkPendingHint`, `useLinkStatus`).
- Sengaja tanpa `loading.tsx` di route mode baca: batas Suspense-nya membuat `redirect()` (id
  mondai tidak valid) dan `notFound()` terkirim dengan status 200.
- Catatan Belajar milik viewer pada mondai yang tampil diminta dari browser lewat
  `getQuestionNotesViewerAction` (`QuestionNotesViewerProvider`), hanya bila ada penanda login.
  Jumlah "Diskusi (n)" di HTML diperbarui `revalidateDiscussionPages`, yang membatalkan halaman
  mondai soal itu dan halaman paketnya setiap jumlah entri publik berubah (lihat
  [question-comment.md](question-comment.md)).
- Isi soal di mode baca tidak pernah kedaluwarsa sendiri. Edit lewat admin membatalkannya otomatis;
  setelah seed atau sinkronisasi dari terminal, hapus cache paketnya di `/admin/ops` ("Satu paket
  soal"). Tag `test-package-question-bank` merender ulang mode baca semua paket (±850 halaman), jadi
  hanya untuk perubahan yang menyentuh banyak paket.
- Query content global dicache, sedangkan attempt/comment user dibaca terpisah agar tidak bocor lintas akun.
- Cache mode baca (`CACHE_KEYS.testPackageQuestions`) berisi kunci, pembahasan, dan teks transkrip,
  dan hanya dipakai halaman mode baca. Exam, latihan, dan result tidak memakainya;
  `unstable_cache` lain tidak boleh menyimpan soal ber-kunci (dijaga
  `src/lib/answer-key-guard.test.ts`).

## Struktur Data

- `TestPackage` -> `TestPackageItem` per mondai -> `Question` -> `QuestionChoice`.
- `QuestionContext` menyimpan stimulus bersama seperti bacaan, image, atau audio.
- Kunci memakai `codeAnswer` 1-4, bukan ID choice.
- Konten diisi melalui JSON fixture, lewat `npm run seed:test-package` atau layar import di
  `/admin/test-package/import`. Keduanya memakai kontrak dan jalur tulis yang sama.

## Data Aktual

- Repository: 50 fixture valid dan 5.028 soal lintas N1-N5.
- Database development: 31 paket dan 3.159 soal, hanya N2, N3, N4.
- Hanya 20 soal database yang memiliki explanation.
- Database menyimpan 147 context audio, 83 question image, 1 context image, dan tidak memiliki question-level audio.

## Keterbatasan dan Isu Aktual

- Label jumlah pada detail memakai `testPackageItems.length` tetapi ditampilkan sebagai "SESI UJIAN"; angka tersebut sebenarnya jumlah blok mondai, bukan jumlah session unik. Daftar admin memisahkan keduanya.
- Tombol lanjut pada history per paket selalu menuju session 1; halaman History global memiliki resolver resume yang lebih akurat.
- Copy "pembahasan lengkap" belum sesuai dengan database karena hanya 20 dari 3.159 soal memiliki explanation.
- Mode baca bersifat publik dan sengaja membuka kunci/explanation karena bukan mode pengerjaan.
- Belum ada indikator kualitas/kelengkapan per paket, misalnya persentase explanation atau media yang tersedia.
- Tidak ada pencarian/filter tahun, bulan, atau level selain grouping visual.
- Cache content tidak otomatis berubah hanya karena fixture file berubah; database harus di-seed dan cache harus direvalidasi/restart sesuai deployment.

## File Utama

- `src/features/test-package/actions.ts`
- `src/features/test-package/components/start-attempt-actions.tsx`
- `src/app/(public)/test-package/page.tsx`
- `src/app/(public)/test-package/[id]/page.tsx`
- `src/app/(public)/test-package/[id]/questions/page.tsx`
- `src/test-package-data/`
