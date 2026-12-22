# Modul Public Shell dan Home

## Status Aktual

**Selesai.** Aplikasi memiliki layout publik, header responsif, footer, metadata, sitemap, robots, dan landing page yang membaca status session serta artikel featured nyata dari database.

## Route

- `/`
- `/gentsuki` dan turunannya (materi SIM gentsuki Jepang: kotoba dan soal per bab, mock test), lihat [Gentsuki](gentsuki.md)
- `/jlpt-meter` (tes perkiraan level JLPT), lihat [JLPT Meter](jlpt-meter.md)
- `/privacy` (Kebijakan Privasi) dan `/terms` (Syarat & Ketentuan) — lihat [Dokumen Hukum](#dokumen-hukum).
- Layout bersama untuk route group `(public)`, termasuk home, article, kana, flashcard, exercises, test-package, exam, result, conversation, dan speaking.

## Fitur Aktif

- Header desktop/mobile menuju Kana, Flashcard, Bunpou, Latihan Cepat, Mock JLPT, Artikel, Percakapan, dan Bicara, masing-masing hanya bila flag modulnya aktif.
- CTA berubah antara login/register dan dashboard/test package berdasarkan session.
- Landing page menampilkan kartu kana, flashcard, bunpou, latihan cepat, dan mock JLPT untuk modul yang aktif, serta section conversation dan speaking bila flag-nya aktif.
- Featured article berasal dari query artikel published, dengan empty state jika database kosong.
- Metadata Open Graph dasar tersedia.
- Footer menautkan Kebijakan Privasi dan Syarat & Ketentuan tanpa syarat flag.
- "JLPT Meter" di header (sebelum Mock JLPT), footer, dan strip ajakan di home selalu tampil tanpa flag.
- `/gentsuki` berdiri sendiri tanpa feature flag, query database, atau ketergantungan modul; menu
  "Gentsuki" di header dan "SIM Gentsuki" di footer selalu tampil. Sejak 18 Desember 2026 tidak ada lagi
  unduhan deck Anki (env `NEXT_PUBLIC_GENTSUKI_DECK_URL` dihapus); detail di [Gentsuki](gentsuki.md).

## Feature Flag

Public shell tidak punya flag sendiri, tetapi menjadi tempat utama flag modul diterapkan:

| Bagian | Perilaku saat flag modul `false` |
|---|---|
| Header dan footer | Menu modul tidak dirender |
| Home: hero | Tanpa `AppConfig.testPackage`, kicker, subjudul, dan CTA memakai copy tanpa mock test |
| Home: "Cara belajar" | Tidak dirender bila `AppConfig.testPackage=false` |
| Home: kartu modul | Kartu modul yang mati tidak dirender. Lima kartu tersusun 5/7, 12 (bunpou), 7/5; empat kartu 5/7/7/5; selebihnya dibagi rata di grid. Judul serta intro menyebut jumlah dan nama modul yang aktif. Section hilang bila kelimanya mati |
| Home: conversation/speaking | Section tidak dirender |
| Home: artikel | Section tidak dirender dan query artikel dilewati |
| Halaman 404 | Tombol "Cari paket JLPT" hilang tanpa `AppConfig.testPackage` |
| Sitemap dan robots | Path modul yang mati tidak dimasukkan |

Route milik modul yang mati mengembalikan 404 lewat `layout.tsx` guard di segmen masing-masing; `src/proxy.ts` tidak ikut memeriksa flag. Daftar lengkap key ada di [index](index.md#feature-flag).

## Data dan Persistence

- Session dibaca dari cookie JWT melalui `getSession()`.
- Featured article berasal dari PostgreSQL/Prisma dan global cache artikel.
- Preview kartu, alur belajar, conversation, dan speaking pada home adalah komposisi UI statis.
- Status modul dibaca lewat `getFeatures()` (`src/lib/app-config.ts`) di server lalu diteruskan ke header sebagai props bertipe `FeatureFlags`.

## Kondisi Mock atau Belum Jadi

- Section **conversation** dan **speaking** hanya dirender bila flag-nya aktif, dengan label "Versi awal"; copy provider mock tetap menyebut balasan belum dari AI.
- Preview hasil review dan contoh kartu pada hero tidak berasal dari attempt user.
- Copy landing yang menyebut vocabulary besar belum sebanding dengan database sekarang yang hanya berisi 32 kartu.

## Keterbatasan

- Tidak ada halaman publik khusus overview product selain home.
- Sitemap memuat home, `/gentsuki` (hub, 24 bab kotoba dan soal, mock test), `/privacy`, `/terms`, test package, latihan cepat, kana, flashcard, bunpou (katalog, tiap pola, dan tiap perbandingan), dan artikel untuk modul yang aktif. `robots.ts` meng-`allow` `/gentsuki`, `/privacy`, dan `/terms` tanpa syarat, selebihnya hanya path modul aktif; route akun, exam, result, conversation, dan speaking selalu di-`disallow`. Diskusi (`/discussion`, `/flashcard/discussion`, dan diskusi di halaman pola) diindeks sejak 2 Oktober 2026; halaman diskusi tanpa entri diberi `noindex`.
- `robots.txt` dan `sitemap.xml` di-prerender saat build, sehingga perubahan flag baru tercermin di keduanya setelah redeploy.
- Header publik tidak menyediakan shortcut langsung ke history/progress/analytics; aksesnya melalui dashboard.
- Routing tidak mewajibkan login untuk prefix belajar/exam/result. Proteksi akun dan ownership diterapkan secara selektif di page/action terkait; mode guest memang tersedia pada beberapa modul.
- Sidebar dashboard hanya tersedia pada `/dashboard`, `/history`, `/progress`, `/analytics`, dan `/profile`; modul belajar serta exam tetap memakai public shell.

## Dokumen Hukum

Kebijakan Privasi (`/privacy`) dan Syarat & Ketentuan (`/terms`) ditambahkan 2 Oktober 2026.

- **Statis, di repo.** Isi ditulis sebagai TSX per bagian di `src/features/legal/content/`
  (`privacy-policy.tsx`, `terms.tsx`), bukan tabel database, seed, atau CMS artikel. Setiap file
  mengekspor `VERSION`, `LAST_UPDATED`, dan `EFFECTIVE_DATE` yang tampil di kepala halaman.
  Riwayat perubahan cukup lewat git; naikkan `VERSION` setiap kali isinya berubah berarti.
- **Tanpa flag dan tanpa query.** Halaman memakai `export const dynamic = "force-static"` sehingga
  di-prerender saat build (○ di output build). Konsekuensinya `cookies()` di layout `(public)`
  kosong, jadi header di kedua halaman selalu tampil sebagai tamu (tombol Masuk, bukan Dashboard).
- **Fakta pengelola dan infrastruktur** (nama pengelola, email kontak, alamat, usia minimum,
  region Supabase, penyedia SMTP dan AI) dikumpulkan di `LEGAL_FACTS`
  (`src/features/legal/constants.ts`); tanggal berlaku ada di `EFFECTIVE_DATE` tiap file konten.
  Ubah `LEGAL_FACTS` bersamaan dengan infrastrukturnya (mis. ganti penyedia SMTP).
- **Guard placeholder.** Nilai yang belum diketahui ditulis berawalan `[[ISI:` dan dirender sebagai
  penanda merah. `assertLegalDocumentPublishable` (`src/features/legal/guard.ts`) dipanggil di
  module scope kedua halaman: saat `VERCEL_ENV=production` dan masih ada placeholder di
  `LEGAL_FACTS`, `EFFECTIVE_DATE`, `LAST_UPDATED`, atau `VERSION`, build gagal ("Failed to collect
  configuration for /terms"). Build lokal dan preview tetap jalan. `guard.test.ts` melarang
  placeholder literal di isi TSX (yang tidak terjangkau guard) dan gagal selama `LEGAL_FACTS`
  belum lengkap.
- **Akurat terhadap kode.** Setiap klaim kebijakan merujuk alur data yang ada (cookie, retensi,
  pemroses, anonimisasi). Saat menambah cookie, pemroses, atau aturan retensi baru, perbarui
  dokumen ini di commit yang sama.
- Ditautkan dari footer publik, `/profile/privacy`, form daftar, dan dekat tombol Google di login
  serta register (`LegalConsentNotice`, tautan dibuka di tab baru agar isian form tidak hilang).

## Mini Games

**Kode tersedia, default-off (17 Oktober 2026).** Header desktop/mobile mempunyai menu
**Mini Games** menuju `/mini-games`, katalog publik yang dapat menampung beberapa game.
Game pertama adalah **Kotoba Clash**, battle kuis JLPT teks dengan room undangan untuk 2-20 pemain.
Landing/katalog publik; host login dan peserta guest diperbolehkan.

Menu, route, metadata, sitemap dan robots mengikuti flag hub/game; room/hasil noindex dan
tidak masuk sitemap. Entry home, sidebar, dan shortcut dashboard juga mengikuti flag. Kontrak katalog/flag berada di
[Mini Games](mini-games.md), aturan di [Kotoba Clash](kotoba-clash.md), dan urutan pengerjaan di
[plan](../plan/mini-games-kotoba-clash.md). Katalog tidak menampilkan game lain yang belum dibuat.

## File Utama

- `src/app/(public)/page.tsx`
- `src/app/(public)/gentsuki/page.tsx`
- `src/app/(public)/layout.tsx`
- `src/components/marketing/public-header.tsx`
- `src/components/marketing/public-footer.tsx`
- `src/app/sitemap.ts`
- `src/app/robots.ts`
- `src/app/(public)/privacy/page.tsx`, `src/app/(public)/terms/page.tsx`
- `src/features/legal/` — konten, `LEGAL_FACTS`, `LegalDocumentView`, `LegalConsentNotice`
- `src/proxy.ts`
