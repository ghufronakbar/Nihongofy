# Modul Kana

## Status Aktual

**Pengenalan, kartu belajar hiragana dan katakana (animasi goresan, hint bentuk, latihan menulis), self-review, dan Quiz 46 Kana tersedia.** Hiragana dan katakana berasal dari fixture terkurasi. Quiz berjalan seluruhnya di browser tanpa login atau penyimpanan database; progress kartu belajar untuk akun tetap memakai counter per kartu. Tebak Kotoba Minna no Nihongo pindah ke modul sendiri, [Kotoba](kotoba.md) (`/kotoba`), sejak 13 Desember 2026.

## Feature Flag

`AppConfig.kana` (default `true`). Saat `false`:

- `/kana/hiragana`, `/kana/katakana`, dan `/kana/quiz` mengembalikan 404 lewat guard `src/app/(public)/kana/layout.tsx`. `/kana/kotoba` kini redirect ke `/kotoba`, yang mengikuti flag `AppConfig.kotoba` sendiri.
- Menu Kana di header, kartu Kana di home, kartu Kana Lab di dashboard, quick action "Latih kana" dan statistik "Kana pernah benar" di profile tidak dirender.
- `/kana/*` keluar dari `sitemap.xml` dan daftar `allow` di `robots.txt`.
- Data `KanaProgress` tidak dihapus dan tampil kembali saat flag diaktifkan.
- `kana/actions.ts` tidak mengecek flag; hanya halaman yang tertutup.

## Route

- `/kana/hiragana`
- `/kana/katakana`
- `/kana/quiz` (opsional `?script=hiragana` atau `?script=katakana` untuk pilihan awal)
- `/kana/kotoba` → redirect permanen ke `/kotoba` (lihat [Kotoba](kotoba.md)).

Halaman quiz statis: query string dibaca di browser (`useSearchParams` di
`kana-quiz-from-url.tsx`); HTML awalnya form default (hiragana).

## Fitur Aktif

- Grid gojuon dengan 46 karakter dasar per script.
- Pencarian berdasarkan karakter, romaji, dan variasi bunyi.
- Filter kelompok bunyi.
- Flip card dan romaji di mode review. Di luar mode review, klik huruf membuka [kartu belajar](#kartu-belajar).
- Dakuten/handakuten ditampilkan sebagai variasi pada kartu terkait.
- Mode review dengan rating `AGAIN` dan `CORRECT`.
- Bunyi tiap huruf berupa [rekaman](#bunyi-kana), bukan suara browser.
- Quiz 46 kana dasar per script: nickname bebas 1–32 karakter, empat pilihan romaji unik, urutan kana dan pilihan diacak, dan pasangan bentuk mirip wajib masuk sebagai pengecoh.
- Jawaban dikunci saat dipilih; kunci dan pembahasan baru ditampilkan setelah seluruh soal selesai. Keyboard angka 1–4 tersedia.
- Waktu per jawaban dihitung sejak soal tampil, termasuk perpindahan tab/refresh, tanpa jeda transisi dan tanpa penalti nilai karena lambat.
- Hasil menampilkan peta 46 kana, nilai/akurasi, total/rata-rata durasi, kesalahan, jawaban benar paling lambat, dan rincian semua jawaban.
- Unduh PNG ringkasan atau laporan lengkap 46 jawaban. Web Share membagikan file ringkasan jika didukung, dengan fallback unduh.

## Kartu Belajar

Sejak 30 Desember 2026, klik huruf hiragana atau katakana di luar mode review membuka dialog kartu
belajar. Dialog beserta datanya baru diunduh saat kartu pertama dibuka (`next/dynamic`).

**Lihat goresan.** Huruf digambar goresan demi goresan sesuai urutan dan arah tulis, dengan nomor di
awal tiap goresan. "Putar ulang" mengulang semuanya, "Satu per satu" menampilkan satu goresan per klik.

**Mirip apa?** Satu frasa bahasa Indonesia per huruf (misalnya あ = **A**kar pohon), satu kalimat
penjelas, dan gambar garis yang menumpuk pada hurufnya. Bisa disembunyikan. Idenya dari PDF ilustrasi
milik pemilik project; gambarnya dibuat ulang, bukan disalin. Bunyi di frasa harus sama dengan bunyi
kananya, jadi kata dengan "e" pepet tidak dipakai untuk baris e.

Hint katakana yang sengaja berbeda dari PDF:

| Huruf | Di PDF | Dipakai | Alasan |
| --- | --- | --- | --- |
| セ | Setrikaan | Sepak bola | "e" pepet |
| テ | Lambang tempat pos | Tiang telepon | "e" pepet |
| ヤ | Yacht | Yak | yacht dibaca "yot" |
| ソ | pembalut Softeks | Dua sosis | nama merek |
| ツ | logo Twitter | Tsunami, sama dengan つ | merek dagang |
| ヒ | Umat Hindu berdoa | Hiu | menyangkut agama |

ヘ memakai hint へ karena bentuk dan bunyinya sama.

**Latihan menulis.** Pengguna menulis di kotak dengan jari, mouse, atau pen (termasuk Apple Pencil).

- Tiap goresan langsung dinilai: benar, terbalik arahnya, salah urutan, salah tempat, salah bentuk,
  atau terlalu pendek. Goresan salah memudar dan pengguna mengulang goresan itu saja.
- Dua kali salah di goresan yang sama memutar contohnya otomatis; tombol "Contoh" memutarnya kapan saja.
- Garis bantu bisa dimatikan. Tanpa garis bantu, posisi dinilai lebih longgar.
- Setelah pen terdeteksi, sentuhan jari diabaikan supaya telapak tangan tidak ikut mencoret. Pilihan ini
  bertahan saat pindah huruf dan bisa dibatalkan lewat "Pakai jari lagi".
- Penilaian memakai geometri sederhana di browser (`lib/stroke-matching.ts`), bukan AI, dan tidak
  mengirim coretan ke server. Hasil tidak disimpan dan tidak menambah `KanaProgress`.

Navigasi: tombol sebelumnya/berikutnya, atau panah kiri/kanan di keyboard. Escape menutup dialog.

### Data goresan dan lisensi

`data/strokes.ts` dibuat dari [KanjiVG](https://kanjivg.tagaini.net) (Ulrich Apel), lisensi
[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Atribusi dan tautannya tampil di
dialog dan **tidak boleh dihapus**; berkas turunannya juga berlisensi CC BY-SA 3.0. Jangan sunting
berkas itu dengan tangan, buat ulang dengan:

```bash
node scripts/kana-strokes.mjs
```

## Data dan Persistence

- Konten kana adalah fixture kode di `src/features/kana/data/kana.ts`, bukan tabel content database.
- Untuk user login, `KanaProgress` menyimpan `viewCount`, `correctCount`, `againCount`, dan timestamp.
- Untuk guest, UI tetap bisa dipakai tetapi data hanya hidup di state halaman dan hilang saat refresh.
- Data progress divalidasi terhadap daftar stable `kanaKey` yang dikenal aplikasi.
- Quiz memakai `sessionStorage` dengan key `nihongofy:kana-quiz:v1`, terpisah dari progress kartu belajar, termasuk untuk siswa yang sedang login. Tidak ada action atau query database untuk hasil quiz.
- Snapshot quiz divalidasi dengan Zod: jumlah/keunikan kana, script, pilihan, urutan jawaban, dan konsistensi timestamp. Refresh mempertahankan timer soal, jawaban, serta hasil; tutup tab mengakhiri penyimpanan sementara.
- Jika penyimpanan browser ditolak, quiz tetap berjalan di memori dan UI mengingatkan agar tidak refresh serta mengunduh hasil.
- Ekspor memakai Canvas browser tanpa dependency tambahan atau upload. Nickname dan jawaban tidak dimasukkan ke URL.

## Bunyi Kana

Sejak 30 Desember 2026, tombol suara, pembukaan kartu belajar, dan kartu balik di mode review memutar
rekaman `public/kana/audio/{romaji}.mp3` (45 berkas, sekitar 0,5 MB). Hiragana dan katakana memakai
berkas yang sama, dan を/ヲ memakai bunyi お. Bila berkas gagal diputar, `playKana` memakai suara browser.

Rekaman dirender sekali di ElevenLabs (model `eleven_v4`, suara "Wakana - Clear Japanese Educator",
`UYZ6hB5A6bfoq1gZzkXO`), lalu dipotong per bunyi:

```bash
node scripts/kana-audio.mjs rekaman.mp3 --lewati=21-25
```

- Naskah: `[speaking slowly and clearly, holding each sound, like a patient teacher]`, lalu `あー。[pause] いー。`
  dan seterusnya urut gojuon, `[long pause]` di akhir baris, tanpa を, ditutup `わー。[pause] んー。`
- `--lewati=21-25` khusus rekaman ini: baris な pertama salah di bunyi terakhir dan diulang oleh model.
- Skrip berhenti bila jumlah bunyi bukan 45. Rekaman mentah tidak disimpan di repo.

## Keterbatasan Aktual

- Bukan SRS: tidak ada due date, interval, random queue, atau jadwal review.
- Kartu belajar hanya untuk 46 hiragana dan 46 katakana dasar. Dakuten/handakuten hanya ditampilkan, tanpa animasi atau latihan menulis sendiri.
- Hasil latihan menulis tidak disimpan. Penilaiannya memeriksa urutan, arah, letak, dan bentuk kasar, bukan keindahan tulisan. Huruf yang hanya beda panjang garis (コ dan ユ) bisa sama-sama diterima.
- Tidak ada digraph yoon seperti `きゃ` atau kata contoh. Quiz hanya menguji 46 kana dasar, belum dakuten/handakuten.
- Quiz merupakan evaluasi mandiri: hasil browser/gambar tidak memiliki verifikasi server atau tautan laporan permanen.
- Rekaman hanya ada untuk 45 bunyi dasar. Bunyinya dicek dengan pengenal suara, belum dinilai penutur asli.
- Variasi dakuten/handakuten bukan kartu mandiri, sehingga progress dan audio tidak dapat dinilai per variasi.
- Update progress di UI bersifat optimistik dan hasil error action tidak ditampilkan kembali kepada user.
- Progress hanya counter agregat dan belum masuk ke modul Analytics/Progress utama.

## File Utama

- `src/features/kana/data/kana.ts`
- `src/features/kana/actions.ts`
- `src/features/kana/components/kana-page.tsx`
- `src/features/kana/components/kana-study-grid.tsx`
- `src/features/kana/components/kana-study-dialog.tsx` (kartu belajar)
- `src/features/kana/components/kana-stroke-player.tsx` (animasi goresan)
- `src/features/kana/kana.css` (gerak goresan, dimuat `src/app/(public)/kana/layout.tsx`)
- `src/features/kana/components/kana-writing-pad.tsx` (latihan menulis, input pen/jari)
- `src/features/kana/components/kana-canvas.tsx` (kotak gambar bersama)
- `src/features/kana/lib/stroke-matching.ts` (penilaian goresan, dites di `stroke-matching.test.ts`)
- `src/features/kana/data/strokes.ts` (hasil generate), `src/features/kana/data/hints.ts` (hiragana), dan `src/features/kana/data/hints-katakana.ts`
- `scripts/kana-strokes.mjs`
- `src/features/kana/quiz/engine.ts`
- `src/features/kana/quiz/use-kana-quiz.ts`
- `src/features/kana/quiz/kana-quiz.tsx`
- `src/features/kana/quiz/quiz-results.tsx`
- `src/features/kana/quiz/image-export.ts`
- `src/features/kana/lib/kana-audio.ts` (pemutar rekaman, dites di `kana-audio.test.ts`)
- `public/kana/audio/*.mp3` (hasil `scripts/kana-audio.mjs`)
- `src/features/study/lib/tts.ts` (cadangan bila rekaman gagal diputar)
