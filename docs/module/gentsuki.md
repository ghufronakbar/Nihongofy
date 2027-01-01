# Modul Gentsuki (SIM 原付 Jepang)

## Status Aktual

**Selesai di kode, 18 Desember 2026; migration sudah di production, menunggu deploy dan uji manual.** `/gentsuki` berubah dari
halaman unduh deck Anki menjadi tempat belajar langsung di web: kotoba dan latihan soal 〇× per bab,
plus 13 mock test. Tidak ada lagi unduhan deck. Menu "Gentsuki" ada di header (setelah Mock JLPT) dan
"SIM Gentsuki" di footer.

## Route

| Route | Isi | Render |
|---|---|---|
| `/gentsuki` | Hub: 24 kartu bab, 13 kartu mock test, catatan materi mandiri, tombol bagikan | Statis |
| `/gentsuki/bab/[1-24]` | Kotoba bab: kata, cara baca, romaji, arti, jenis, gambar, penjelasan, contoh, sumber halaman buku | Statis (`generateStaticParams`, `dynamicParams = false`) |
| `/gentsuki/bab/[1-24]/flashcard` | Flashcard kotoba bab: depan kata Jepang atau arti, belakang cara baca, arti, gambar, penjelasan, contoh; tandai hafal/belum, acak, ulangi yang belum hafal. Tidak disimpan ke server | Statis, `noindex, follow`, tidak masuk sitemap (isinya sama dengan halaman kotoba) |
| `/gentsuki/bab/[1-24]/soal` | Latihan 〇×: satu soal per layar, kunci + kata kunci + penjelasan + dasar peraturan langsung dibuka; acak, mulai ulang, ulangi yang salah | Halaman statis, interaksi di browser |
| `/gentsuki/mock-test` | Daftar 13 tes | Statis |
| `/gentsuki/mock-test/[1-13]` | Simulasi ujian | Halaman statis, interaksi di browser |

Tanpa feature flag dan tanpa login. Halaman tetap statis untuk semua pengunjung; progres user dimuat
dari browser (lihat [Progres User](#progres-user)). Semua route kecuali flashcard masuk sitemap;
`robots.ts` mengizinkan prefix `/gentsuki`. Header bab punya tiga tab: Kotoba, Flashcard, Latihan soal
(di layar < `sm` labelnya dipendekkan supaya muat).

## Shortcut Keyboard

Hook bersama `components/use-keyboard-shortcuts.tsx` (listener `keydown` di `window`). Shortcut diabaikan
saat mengetik di input teks/textarea/select/contentEditable, di dalam dialog (termasuk lightbox gambar),
saat tombol diulang (ditahan), dan bila Ctrl/Alt/Cmd ditekan. Spasi/Enter dibiarkan bila fokus ada di
tombol atau tautan supaya tidak klik dua kali. Petunjuk `<kbd>` hanya tampil dari `md` ke atas.

| Halaman | V | X | ← / → | Lainnya |
|---|---|---|---|---|
| Mock test | Benar | Salah | Soal sebelumnya / berikutnya | Lanjut otomatis ±0,3 detik setelah menjawab (bisa dimatikan lewat checkbox "Lanjut otomatis setelah menjawab"). Soal ilustrasi: V/X mengisi pernyataan yang disorot kuning, fokus pindah ke pernyataan berikutnya, dan baru pindah soal setelah ketiganya terjawab (`illustrationStep` di `mock-test.ts`) |
| Latihan soal per bab | Benar | Salah | Sebelumnya / berikutnya | **Tanpa** lanjut otomatis supaya pembahasan sempat dibaca. V/X hanya berlaku bila soal belum dijawab; → dan Enter baru pindah setelah soal dijawab |
| Flashcard | Hafal (lalu kartu berikutnya) | Belum hafal (lalu kartu berikutnya) | Kartu sebelumnya / berikutnya | Spasi atau Enter membalik kartu |

Saat pindah soal, isi soal dipasang ulang (`key` per soal) sehingga "Lihat terjemahan" selalu tertutup
lagi.

## Progres User

Ditambahkan 18 Desember 2026 (migration `20261218090000_gentsuki_progress`, sudah diterapkan ke
production 18 Desember 2026).

- **Tamu** tetap bisa belajar penuh; tidak ada request ke server. Halaman menampilkan ajakan "Masuk"
  dengan `?next=` kembali ke halaman itu.
- **User login** (penanda `signed_in`, `useSignedInHint`) memuat progres lewat Server Action di
  `src/features/gentsuki/actions.ts`; otorisasi tetap memakai sesi asli. Penanda basi dihapus dan
  halaman kembali ke mode tamu. Pola ini sama dengan riwayat attempt di `/test-package/[id]`.
- **Latihan bab** (`GentsukiSoalProgress`, satu baris per user dan soal): setiap jawaban direkam;
  benar/salah ditentukan dari kunci di server (`server/answer-keys.ts`, hasil parse di-memo per instance),
  bukan dari klien. Halaman soal menampilkan "Dikuasai X/N" (jawaban terakhir benar) dan tombol
  **Latih yang belum dikuasai** (belum dijawab atau terakhir salah, urut buku).
- **Mock test** (`GentsukiMockAttempt`, satu baris per tes selesai): saat selesai (manual atau waktu
  habis) browser mengirim jawaban, `clientKey` (UUID saat mulai), dan lama pengerjaan. Server menilai
  ulang dengan `scoreMockTest`, menolak kunci soal di luar tes, membatasi 30/jam dan 120/hari per user
  (`GENTSUKI_MOCK_SAVE_RATE_LIMITS`), lalu `createMany` + `skipDuplicates` sehingga kiriman ulang tidak
  dobel. Tamu yang login setelah selesai tes lalu kembali ke tab yang sama ikut tersimpan. Halaman tes
  menampilkan 10 hasil terakhir, skor terbaik, dan jumlah percobaan.
- **Hub dan daftar mock test** memuat satu ringkasan (`getGentsukiOverviewAction`): bar "Dikuasai" per bab
  dan skor terbaik/terakhir per tes. Angka per bab dari database dibatasi ke jumlah soal bab saat ini.
- **Dashboard dan `/profile`** menampilkan panel "Progres ujian SIM" (`GentsukiProgressPanel`, data dari
  `server/summary.ts`): soal dikuasai dari total, bab dikuasai penuh dan sudah dilatih, mock test lulus dari
  total percobaan, skor terbaik, dan tombol ke bab pertama yang belum dikuasai. Panel selalu tampil
  untuk user login (tanpa flag). Profil publik `/u/[username]` tidak memuat data Gentsuki.
- Data ikut ekspor akun (`/api/account/export`) dan dihapus saat akun dihapus (`anonymizeAccount`);
  kebijakan privasi v1.9 menyebutkannya.
- `soalId` adalah id note Anki. Menyunting soal di Anki mempertahankan id sehingga progres tetap; deck
  yang dibuat ulang dari nol menghasilkan id baru dan progres lama tidak lagi terhitung.

## Mock Test

| Nomor tes | Sumber | Format |
|---|---|---|
| 1–3 | Buku (Anki) | 46 soal tunggal dan 2 skenario |
| 4–7 | JMPSA Genchalle 1–4 | 46 soal tunggal dan 2 skenario |
| 8–11 | 原付免許の練習問題 1–4 | 50 soal tunggal |
| 12–13 | MENKYOBLOG 1–2 | 50 soal tunggal |

Setiap tes berlangsung 30 menit dengan nilai maksimum 50 dan ambang lulus 45.
Soal tunggal bernilai 1 poin, termasuk soal rambu. Setiap skenario bernilai 2 poin bila ketiga
pernyataannya dijawab benar. Urutan soal diacak setiap mulai. Skenario selalu di akhir,
dengan urutan pernyataan (1)–(3) tetap. Logika ada di `src/features/gentsuki/mock-test.ts`.

- Timer dihitung dari `startedAt`, otomatis selesai saat habis. Tes yang berjalan (urutan, jawaban, waktu
  mulai, `clientKey`, status tersimpan) ada di `sessionStorage` per tes (`nihongofy:gentsuki-mock:<n>`)
  supaya aman saat refresh. Hanya hasil akhir user login yang dikirim ke server.
- Kunci dan pembahasan baru ditampilkan setelah selesai, tetapi **ikut terkirim ke browser** di props
  halaman. Ini disengaja: latihan mandiri di halaman statis, bukan mode ujian bank soal JLPT yang
  dijaga aturan data-leak (`docs/project-rules.md` §6). Skor yang disimpan tetap dihitung server.
- Rencana lanjutan dari pemilik: mock test acak dari 825 soal orisinal per bab.

## Data

### Paket tambahan JA-ID

- `scripts/gentsuki/import-mock-tests.py` membaca `Semua-Soal-JA-ID.zip` dan menghasilkan
  `src/features/gentsuki/data/simulasi-tambahan.json` serta 56 gambar di `public/gentsuki/media/`.
  Gambar dengan isi sama memakai satu file. Ketiga pernyataan dalam tiap skenario memakai gambar pertama.
- 508 pernyataan dari 10 paket memuat 320 teks Jepang berbeda. Soal yang berulang di paket lain tetap
  dipertahankan untuk menjaga susunan, gambar dan pembahasan masing-masing sumber. Terjemahan dan
  catatan disertakan. Jawaban peserta, skor PDF dan gambar halaman soal tidak masuk ke aplikasi.
- Kunci mengikuti sumber. Perhatikan catatan pada tes 13 nomor 28 tentang perbedaan kunci formulir dan
  [panduan Kepolisian Yamanashi](https://www.pref.yamanashi.jp/police/p_menkyo/shosin.html).
- Pemetaan nomor tes di `PACKS` menentukan URL dan riwayat pengguna. ID butir terdiri dari awalan
  `90`, nomor tes dua digit, nomor soal dua digit dan angka subsoal (0 untuk soal tunggal).
  Pertahankan identitas ini saat memperbarui paket. Impor Anki terpisah dari impor JA-ID.

Untuk memperbarui paket tambahan dari root repo, jalankan perintah berikut.

```bash
python3 -I scripts/gentsuki/import-mock-tests.py "<path>/Semua-Soal-JA-ID.zip"
npm run test -- src/features/gentsuki
```

### Paket Anki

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

### Memperbarui materi Anki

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
  `metadata.ts`, `progress.ts` (skema input dan perhitungan progres), `actions.ts`,
  `server/answer-keys.ts`, `components/`, `data/`
- `scripts/gentsuki/import-apkg.py`, `scripts/gentsuki/upload-media.mjs`
- `src/components/seo/og-gentsuki-card.tsx` dilayani `src/app/(public)/gentsuki/share-image/route.tsx`
  (URL tetap `/gentsuki/share-image` untuk semua halaman; file `opengraph-image.tsx` di route group
  mendapat akhiran hash sehingga tidak bisa dirujuk halaman turunan), `src/components/marketing/gentsuki-share-actions.tsx`

## Keterbatasan

- Progres tamu tidak digabung ke akun saat login (kecuali hasil mock test yang selesai di tab yang sama).
- Progres kotoba (kata yang sudah dihafal di flashcard) belum dicatat; tanda hafal/belum hanya ada di
  browser selama halaman terbuka. Yang tersimpan hanya latihan soal dan mock test.
- Belum ada pencarian/filter kotoba dan filter soal per bintang/kategori.
- Deck lama `gentsuki/SIM_Gentsuki_Jepang_Lengkap_Vision.apkg` masih ada di R2 tetapi tidak lagi ditautkan.
