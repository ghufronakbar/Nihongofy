# Modul JLPT Meter

## Status Aktual

**Selesai (22 Desember 2026).** Share ke Instagram dari HP belum diuji manual. Tes singkat untuk
memperkirakan level JLPT dari N5 sampai N1. Berjalan di browser tanpa login. User login mendapat
riwayat hasil.

## Route dan Entry Point

- `/jlpt-meter`: halaman statis, termasuk `opengraph-image`.
- Menu "JLPT Meter" di header (sebelum Mock JLPT), footer, strip ajakan di home, dan panel di
  `/dashboard`.

Tidak memakai feature flag: modul ini statis dan tidak bergantung pada modul lain. Tombol "Lanjut ke
..." di hasil mengikuti flag Flashcard, Bunpou, dan Mock JLPT.

## Aturan Tes

- 30 soal: per level 6 soal (1 cara baca, 2 kosakata dalam kalimat, 2 tata bahasa, 1 bacaan pendek).
- Urutannya acak dan level soal tidak ditampilkan selama tes; user hanya melihat progres seperti
  "4/30". Level tiap soal baru terlihat di "Cek jawabanmu" setelah selesai.
- Satu level lulus dengan minimal 4 benar. Hasilnya level tertinggi yang lulus **berurutan dari N5**:
  lulus N5, N4, dan N2 tetapi gagal N3 berarti N4. Gagal di N5 ditampilkan sebagai "Menuju N5".
- Tidak ada tombol lewati. Peluang lulus satu level dengan menebak semua soalnya ±4%.
- Jawaban sebelumnya bisa diubah sampai soal terakhir dijawab.
- Tanpa timer. Pilihan jawaban juga diacak; soal yang belum pernah muncul di perangkat itu
  didahulukan (`localStorage`). Tanpa furigana, karena bisa membocorkan jawaban soal cara baca.
- Choukai tidak diuji; ini ditulis di halaman.

## Soal

- 165 soal di `src/features/jlpt-meter/data/n5.ts` sampai `n1.ts`: 33 per level. Ditulis sendiri, **bukan**
  dari bank soal. `data.test.ts` memeriksa jumlah, struktur, dan kemiripan dengan `src/test-package-data`.
- Id soal (`n3-g08`) tersimpan di riwayat. Jangan memakai ulang id untuk soal lain.
- Kunci jawaban ikut terkirim ke browser. Ini diterima: hasilnya hanya perkiraan untuk diri sendiri,
  dan tamu tidak perlu memanggil server.

## Gambar dan Share

- `image-export.ts` menggambar dua PNG dengan canvas: sertifikat 1600×1131 dan Story 1080×1920.
  Nama terisi dari akun, bisa diubah, boleh memakai huruf apa pun (Jepang, Arab, emoji), maksimal 32
  karakter, dan tidak dikirim ke server.
- QR di gambar adalah pola tetap untuk `https://nihongofy.id/jlpt-meter` (`qr.ts`); buat ulang bila
  alamatnya berubah.
- Tombol Bagikan membuka menu share perangkat (`navigator.share`). Web tidak bisa membuka Instagram
  Story langsung atau menempelkan stiker link. Tanpa dukungan share, gambarnya diunduh.
- Gambar mencantumkan bahwa ini perkiraan, bukan sertifikat resmi, dan tidak terkait penyelenggara JLPT.

## Penyimpanan

- Tes berjalan: `sessionStorage`, aman saat halaman dimuat ulang, hilang saat tab ditutup.
- User login: `JlptMeterAttempt`, satu baris per tes selesai. Browser mengirim jawaban, server menghitung
  ulang level dan skornya, menolak susunan jawaban yang tidak mungkin, dan mengabaikan kiriman ganda
  (`clientKey`). Batas simpan `JLPT_METER_SAVE_RATE_LIMITS`.
- Tamu yang masuk di tab yang sama lalu membuka hasilnya lagi: hasil terakhir ikut tersimpan.
- Ikut ekspor akun dan dihapus saat akun dihapus.

## Urutan Deploy

Migration `20261222090000_jlpt_meter` sudah di production (22 Desember 2026). Di lingkungan baru,
terapkan sebelum deploy: `/dashboard` dan ekspor akun membaca
tabel ini, jadi keduanya gagal bila kodenya lebih dulu naik.
