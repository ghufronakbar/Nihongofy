# Modul Gentsuki (SIM 原付 Jepang)

## Status Aktual

**Selesai di kode, 18 Desember 2026; menunggu deploy dan uji manual.** `/gentsuki` berubah dari
halaman unduh deck Anki menjadi tempat belajar langsung di web: kotoba dan latihan soal 〇× per bab,
plus 3 mock test. Tidak ada lagi unduhan deck. Menu "Gentsuki" ada di header (setelah Mock JLPT) dan
"SIM Gentsuki" di footer.

## Route

| Route | Isi | Render |
|---|---|---|
| `/gentsuki` | Hub: 24 kartu bab, 3 kartu mock test, catatan materi mandiri, tombol bagikan | Statis |
| `/gentsuki/bab/[1-24]` | Kotoba bab: kata, cara baca, romaji, arti, jenis, gambar, penjelasan, contoh, sumber halaman buku | Statis (`generateStaticParams`, `dynamicParams = false`) |
| `/gentsuki/bab/[1-24]/soal` | Latihan 〇×: satu soal per layar, kunci + kata kunci + penjelasan + dasar peraturan langsung dibuka; acak, mulai ulang, ulangi yang salah | Halaman statis, interaksi di browser |
| `/gentsuki/mock-test` | Daftar 3 tes | Statis |
| `/gentsuki/mock-test/[1-3]` | Simulasi ujian | Halaman statis, interaksi di browser |

Tanpa feature flag, tanpa login, tanpa query database, dan tanpa Server Action. Semua route masuk
sitemap; `robots.ts` mengizinkan prefix `/gentsuki`.

## Mock Test

- Isi: 3 tes simulasi buku (第1回–第3回模擬テスト), masing-masing 48 soal: 46 soal teks (1 poin) dan
  2 soal ilustrasi berisi 3 pernyataan (2 poin hanya bila ketiganya benar). Total 50 poin, lulus ≥ 45,
  waktu 30 menit. Logika di `src/features/gentsuki/mock-test.ts`, diuji `mock-test.test.ts`.
- **Diacak setiap mulai**: urutan 46 soal teks diacak; dua soal ilustrasi tetap di akhir seperti ujian
  aslinya (urutan keduanya ikut diacak), pernyataan (1)–(3) tetap urut.
- Timer dihitung dari `startedAt`, otomatis selesai saat habis. Progres (urutan, jawaban, waktu mulai)
  disimpan di `sessionStorage` per tes (`nihongofy:gentsuki-mock:<n>`) supaya aman saat refresh;
  tidak ada yang dikirim ke server.
- Kunci dan pembahasan baru ditampilkan setelah selesai, tetapi **ikut terkirim ke browser** di props
  halaman. Ini disengaja: latihan mandiri tanpa penilaian server, bukan mode ujian bank soal JLPT yang
  dijaga aturan data-leak (`docs/project-rules.md` §6).
- Rencana lanjutan dari pemilik: mock test acak dari 825 soal orisinal per bab.

## Data

- Sumber: paket Anki `Gentsuki_Menkyo_Bab01-24_Lengkap.apkg` (Drive: folder "00 - Paket Lengkap
  Bab 01-24"; salinan lokal pemilik di `Documents/asahi shinbun/sim-gentsuki/outputs/anki-per-bab-20261122/Paket_Lengkap/`).
  Isi versi 17-12-2026: 1.209 kotoba, 825 soal bab (orisinal), 156 butir simulasi buku, 418 gambar.
- `src/features/gentsuki/data/bab-01.json` … `bab-24.json` dan `simulasi.json`, hasil
  `scripts/gentsuki/import-apkg.py`. Jangan diedit tangan; ubah paket Anki lalu impor ulang.
- HTML kartu diubah ke markup internal: `<ruby>` → `{漢字|かんじ}` (dirender `JapaneseText`),
  penjelasan/dasar peraturan dipecah ke blok `text`/`translation`/`label`/`note`/`meta`/`image`.
  Tag yang tidak dikenal menggagalkan impor. Bentuk data dijaga zod (`schemas.ts`) saat build dan oleh
  `data.test.ts`.
- Gambar di R2 `gentsuki/media/<nama>-<sha256 10 hex>.<ext>` (`https://assets.nihongofy.id/gentsuki/media/…`),
  `Cache-Control: immutable`. Nama ber-hash isi, jadi gambar pengganti otomatis mendapat URL baru.
  Ditampilkan dengan `<img>` biasa (bukan Vercel Image Optimization) dan lightbox.
- Pemilik berencana mengganti sebagian gambar (terutama potongan scan buku untuk soal simulasi);
  saat ini dipakai apa adanya.

### Memperbarui materi

```bash
npm run gentsuki:import -- "<path>/Gentsuki_Menkyo_Bab01-24_Lengkap.apkg" /tmp/gentsuki-media
npm run gentsuki:upload-media -- /tmp/gentsuki-media
npx vitest run src/features/gentsuki
```

Butuh CLI `zstd` (format `.apkg` Anki 23.10+) dan env R2 di `.env`. Upload melewati object yang
sudah ada dan tidak menghapus apa pun. Commit JSON hasil impor, lalu deploy.

## File Utama

- `src/app/(public)/gentsuki/**`
- `src/features/gentsuki/` — `schemas.ts`, `content.ts` (loader server-only), `mock-test.ts`,
  `metadata.ts`, `components/`, `data/`
- `scripts/gentsuki/import-apkg.py`, `scripts/gentsuki/upload-media.mjs`
- `src/components/seo/og-gentsuki-card.tsx` dilayani `src/app/(public)/gentsuki/share-image/route.tsx`
  (URL tetap `/gentsuki/share-image` untuk semua halaman; file `opengraph-image.tsx` di route group
  mendapat akhiran hash sehingga tidak bisa dirujuk halaman turunan), `src/components/marketing/gentsuki-share-actions.tsx`

## Keterbatasan

- Progres latihan per bab tidak disimpan (hilang saat pindah halaman); mock test hanya per tab.
- Belum ada pencarian/filter kotoba dan filter soal per bintang/kategori.
- Deck lama `gentsuki/SIM_Gentsuki_Jepang_Lengkap_Vision.apkg` masih ada di R2 tetapi tidak lagi ditautkan.
