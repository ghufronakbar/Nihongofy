# Pipeline Transkrip dan Pembahasan CHOUKAI

Dokumen ini mendefinisikan target pipeline. Schema, kontrak fixture, importer, dan ekstraktor OCR
sudah tersedia; panggilan OCR nyata dan generator pembahasan tetap harus diuji pada satu paket N5
sebelum dipakai massal.

## Status audio

- Seluruh paket N5-N1 memiliki `Question.questionAudio` per soal (selesai 2026-12-29).
- Transkrip dan pembahasan juga lengkap di semua paket (N5 2024-07 selesai 2026-12-30). Paket itu tidak punya naskah
  choukai cetak; transkripnya disusun dari audio dan belum didengar manusia (lihat
  `docs/pipeline/n5-2024-07/review-queue.md`).
- N2 2013-12 sudah memiliki `Question.questionAudio` per soal (manifest
  `docs/pipeline/n2-question-audio-timestamps.json`). Pada 統合理解 3番, 質問1 dan 質問2 sama-sama
  memakai klip 3番 utuh (cerita + kedua 質問) karena keduanya berbagi satu cerita.
  Transkripnya disalin dari PDF 听力原文 lalu dicek silang dengan audio; OCR lama di
  `docs/pipeline/n2-2013-12/ocr/` tidak dipakai karena ada kalimat 聴解 yang tidak sesuai PDF
  maupun audio.
- N2 2014-07 memakai alur yang sama. File audio sumbernya langsung dibuka dengan 「1番」 sehingga
  klip pertama mulai 00:00. Kunci 即時応答 di fixture/DB sebelumnya salah 11 dari 12 dan sudah
  dikoreksi ke kunci resmi PDF sebelum pembahasan dibuat; paket N2 lain yang di-seed dari sumber
  yang sama perlu dicek kuncinya sebelum pembahasan.
- N2 2014-12: kunci cocok, tetapi teks soal/pilihan 問題2 1番 di fixture ternyata tersalin dari soal
  lain. Sebelum generate pembahasan, cocokkan juga teks pertanyaan dan pilihan 問題1/2 dengan
  audio, karena PDF 听力原文 tidak memuat pilihan yang tercetak di lembar soal.
- N2 2015-07: kunci cocok, tetapi isi 13 soal salah. Soal bisa bergeser posisi (即時応答 11/12番 masuk ke
  1/2番), tersalin dari soal lain (即時応答 11番, 統合理解 1/2番), atau tertukar (概要理解 4/5番) sementara
  kuncinya tetap cocok per posisi. Jadi cocokkan teks soal tiap nomor dengan audio, bukan hanya
  kuncinya; pilihan 統合理解 1/2番 diucapkan di audio sehingga bisa diisi dari transkrip.
- N2 2015-12: teks soal fixture rusak seperti hasil OCR (pilihan terpotong, typo) meskipun kuncinya cocok.
  File audio bisa dibuka ekor instruksi 「では始めます」 atau ditutup pengumuman 「これで聴解試験を終わります」;
  klip pertama/terakhir harus dipotong di hening sebelum chime, bukan otomatis 00:00/SOURCE_END.
- N2 2016-07: kunci dan teks soal cocok, sehingga fixture hanya mendapat audio, transkrip, dan
  pembahasan. File 問題2 dan 問題4 dibuka ekor 「では始めます」 (klip 1 mulai di hening sesudahnya). Pada
  統合理解 jeda jawab sesudah pilihan 1番 hanya ±3 detik, jadi batas 2番 tetap dicari dari chime, bukan
  dari panjang jeda. Pilihan 概要理解, 即時応答, dan 統合理解 1/2番 dibiarkan kosong di fixture karena
  lembar soal asli memang tidak mencetaknya; transkrip memuatnya.
- N2 2016-12: fixture membawa 3 kunci choukai yang salah (問題1 1番/4番, 問題2 1番) padahal kunci
  non-choukai cocok semua; selalu bandingkan kunci per soal dengan tabel resmi sebelum menulis pembahasan.
  Pilihan 概要理解/即時応答 di fixture terisi tetapi ada yang salah ketik/terpotong (「…の重」, 「デパ」), jadi
  cocokkan dengan audio. Kelima file dibuka chime + 「1番」 sehingga klip 1 mulai 00:00, dan ekor tiap file hanya
  pertanyaan/pilihan terakhir (SOURCE_END).
- N2 2017-07: isi soal fixture bisa tertukar dengan paket lain (概要理解 1-3 berisi soal 2017-12) walaupun
  urutan kuncinya cocok dengan tabel resmi; cocokkan juga teks pertanyaan/pilihan dengan audio, bukan hanya
  kunci. Posisi ★ 並べ替え di fixture juga perlu dibandingkan dengan booklet. PDF transkrip punya lapisan teks
  (bisa `pdftotext`), dan booklet memuat 听力原文 kedua untuk cek silang. File 問題3 dibuka ekor instruksi
  dan 問題4 dibuka 「では始めます」 (bukan chime), sehingga klip 1 mulai di hening sebelum chime.
- N2 2017-12: bandingkan juga 問題8 dan 問題14 dengan booklet; posisi ★/kotak kosong, tabel jadwal, dan pilihan bisa
  berbeda dari cetakan walaupun fixture konsisten dengan dirinya sendiri. PDF transkrip hanya hasil scan, jadi
  dibaca dari gambar dan `sourcePages` diisi manual. File 問題3 dibuka ekor 「始めます」 dan 問題4 dibuka
  「では始めます」, sehingga klip 1 mulai di hening sebelum chime; 統合理解 3番 memuat instruksinya.
- N2 2018-07: kunci cetak pun bisa salah (即時応答 10番 はともかく); bila isi audio bertentangan dengan kunci, cek
  urutan pilihan di audio lalu minta keputusan user, jangan diubah sendiri. PDF transkrip tidak memuat teks
  Jepang 問題4 (hanya terjemahan), jadi teksnya dari 听力原文 booklet + audio. Monolog tanpa label pembicara diberi
  label 男/女 dari tinggi nada suara. Pembahasan 並べ替え lama perlu dicek: urutannya bisa tidak cocok dengan ★.
- N2 2018-12: transcript.pdf berupa naskah kelompok belajar (bukan 日语轻松考) dengan beberapa salah tulis dan satu
  kunci keliru (即時応答 4番), jadi 听力原文 booklet dipakai sebagai dasar. Cek `questionContextRef` semua soal: yang
  kosong membuat soal tampil tanpa audio dan menghentikan `segment:question-audio`. Pilihan bergambar tidak
  perlu `answerText`; teks tambahan mudah salah dan membocorkan jawaban. File 問題5 ditutup
  「これで聴解試験を終わります」, sehingga klip terakhir dipotong sebelum kalimat itu. Kunci non-choukai yang cocok
  semua tidak menjamin teksnya benar: bandingkan juga 問題1-13 dengan booklet, lalu sesuaikan pembahasan yang
  mengutip teks lama.
- N2 2019-07: tidak ada transcript.pdf; sumbernya `booklet.pdf` (metadata `sourcePages` per soal, halaman tercetak
  bolak-balik: 6, 5, 4, 3, 2, 30). Naskah booklet punya salah tulis sendiri (スピート, わはしは, 自習 untuk 実習), jadi
  yang diikuti adalah audio. Tiap file audio langsung dibuka chime dan 「1番」 tanpa ekor instruksi, dan tidak ada
  kalimat penutup. Label 女1/女2 di 統合理解 2番 dibetulkan dari alur dialog karena naskah memberi label sama dua kali.
- N2 2019-12: id konteks di fixture `ctx-choukai-task-based/main-point/outline/quick-response/integrated`, bukan
  `ctx-choukai-1..5`. File 問題3 dibuka salinan 問題2 1番 (00:00-02:01), jadi klip 概要理解 1番 mulai 02:00. Konteks
  統合理解 sempat berisi naskah audio di `storyText`, yang tampil sebagai bacaan saat ujian; konteks choukai tidak boleh
  punya `storyText`. Pembahasan lama 20 soal ternyata teks satu baris hasil impor (pertanyaan + pilihan), diganti
  dengan `--overwrite` setelah isinya dipastikan sudah ada di transkrip.
- N2 2023-12 (format baru, 30 soal): tiap file audio dibuka 「問題N」, instruksi, dan contoh (例), lalu
  「では、始めます」 langsung disusul 「1番」 tanpa chime, jadi klip 1 dimulai di hening sesudah 「始めます」.
  Skrip PDF berasal dari grup belajar (banyak typo dan atribusi pembicara yang digabung), sehingga
  setiap baris dicocokkan dengan audio; atribusi pembicara yang meragukan dicek dengan nada suara.
- N1 2016-12 (paket N1 pertama, 37 soal, 即時応答 14 soal; manifest `docs/pipeline/n1-question-audio-timestamps.json`):
  file audio dibuka 「問題N」, instruksi, dan 「では始めます」, jadi klip pertama tidak mulai 00:00. Whisper bisa merapikan
  bentuk lisan (送っといて ditulis 送っておいて), jadi sebelum mengubah naskah cetak karena audio, dengar ulang dengan
  prompt yang meminta keluaran hiragana. ぐ sengau (嗅ぐ) terdengar sebagai む, bukan alasan mengganti kata.
- N1 2023-12 (format baru, 30 soal, 統合理解 1番 + 2番 dengan dua pertanyaan): 「では始めます」 disusul chime lalu 「1番」, jadi
  klip pertama dimulai di hening sesudah chime itu. Naskah PDF-nya berbeda dari audio di 10 soal (mis. 消費期限 di naskah,
  賞味期限 di audio; 支えた di naskah, 支える di audio); transkrip mengikuti audio. PDF 聴解 di booklet milik N2, bukan N1.
- N1 2017-07 s/d 2024-12 (10 paket, 2026-12-29). Jebakan yang ditemukan:
  - Whisper sering mengulang kalimat terakhir atau menulis 「ご視聴ありがとうございました」 di hening ekor, sehingga rasio
    pembanding rendah walaupun isinya cocok. Cek kalimat penutup tiap klip, bukan hanya rasionya.
  - Bunyi sesudah ucapan terakhir bisa berupa pembuka 質問2, bukan penutup ujian (2017-12 統合理解 3番 sempat terpotong).
  - 2021-07 統合理解 2番 dan 2023-07 統合理解 tidak menyebut 「N番」 di audionya; klip dimulai dari chime.
  - 2023-07 問題5 dimulai di tengah chime dan 2017-07 問題5 habis 0,2 detik sesudah ucapan terakhir, bawaan file sumber.
  - 2024-07 ポイント理解 6番 tidak ada di naskah PDF, jadi transkripnya disusun dari audio saja.
  - 2024-12 teredam dan berderau: `silencedetect` -35 dB tidak menemukan hening. Whisper baru mengenalinya sesudah tepi
    hening dipotong di salinan kerja, dan batas klip dibuktikan dari jarak ke ucapan terdekat.
  - 2019-07 punya dua tabel kunci cetak yang berbeda (即時応答 3番); cocokkan dengan isi audio lalu minta keputusan user.
- N1 2022-07: lapisan teks PDF naskah rusak (encoding font), jadi naskah dibaca dari gambar. Musik penutup mulai 0,8 detik
  sesudah 質問2, sehingga klip 統合理解 2番 berakhir tepat sesudah kata terakhir (alat potong hanya menerima detik bulat).
- Selama transisi, `questionAudio` adalah sumber utama; `storyAudio` hanya fallback bila soal
  belum memiliki klip individual.
- Audio context lama tidak dihapus sampai seluruh soal dalam paket lolos pemeriksaan durasi,
  metadata objek R2, dan SHA-256 readback dari CDN publik.

## Sumber lokal

Simpan dokumen sumber di folder yang sudah diabaikan Git:

```text
data/sources/choukai-transcripts/
├── N5/
│   └── n5-2018-07/
│       └── transcript.pdf
├── N4/
├── N3/
├── N2/
└── N1/
```

PDF lebih disukai untuk dokumen banyak halaman karena urutan halaman terjaga. PNG diterima untuk
halaman tunggal atau potongan yang lebih jelas daripada PDF. PDF dirender dengan sisi terpanjang
maksimal 3000 px sebelum dikirim ke model. Batas piksel dipakai alih-alih DPI tetap agar page box
PDF yang tidak normal tidak menghasilkan gambar sangat besar tanpa tambahan detail. File sumber
asli tidak diunggah ke R2 dan tidak masuk Git.

Nama folder mengikuti nama fixture tanpa `.json`. Contoh menjalankan ekstraksi:

```bash
npm run choukai:transcript:extract -- --file n5-2018-07.json --dry-run
npm run choukai:transcript:extract -- --file n5-2018-07.json --limit 1
npm run choukai:transcript:extract -- --file n5-2018-07.json
```

Default model adalah `ag/gemini-3.8-flash`, default reasoning effort `high`, dan setiap request
memuat maksimal empat halaman dengan satu halaman overlap. `--limit 1` cocok untuk pilot biaya dan
format respons sebelum seluruh dokumen diproses.

## Urutan kerja

1. Script ekstraksi membaca PDF/PNG dan menghitung SHA-256 sumber.
2. Setiap halaman dikirim ke gateway memakai `ag/gemini-3.8-flash` dengan reasoning effort
   `high`.
3. Model hanya menyalin teks Jepang dan mengelompokkannya berdasarkan paket, `mondaiType`, dan
   nomor soal. Hasil ditulis ke `data/generated/choukai-transcripts/`, bukan fixture atau
   database. Folder staging ini diabaikan Git.
4. Jalankan audit audio per-mondai dengan `gemini/gemini-3.8-flash`. Hasil STT disimpan terpisah
   di `audio-audit.json` dan tidak otomatis menggantikan OCR PDF.
5. Manusia membandingkan kedua sumber, lalu mengaudit teks, urutan soal, label pembicara,
   pertanyaan yang diucapkan, dan pilihan audio. PDF resmi tetap menjadi sumber utama; STT dipakai
   untuk menemukan salah baca atau mengisi bagian yang memang tidak tersedia di PDF.
6. Hanya entri yang sudah ditandai reviewed yang boleh diterapkan ke fixture lokal.
7. Importer transkrip melakukan upsert in-place ke database dengan pasangan
   `nama paket -> mondaiType -> order soal`; ID soal, attempt, practice, report, media, dan kunci
   jawaban tidak berubah.
8. Generator pembahasan khusus membaca transkrip reviewed lalu mengirim tipe mondai, instruksi,
   teks soal/pilihan, kunci resmi, serta seluruh gambar soal/context/pilihan ke model. Audio tidak
   dikirim secara default; `--include-audio` hanya dipakai sebagai eskalasi bila transkrip, gambar,
   dan kunci masih menyisakan konflik.
9. Hasil generator ditulis ke staging pembahasan, diaudit manusia, baru diterapkan ke fixture dan
   diimpor melalui jalur `seed:question-explanation` yang sudah ada.

Contoh audit audio:

```bash
npm run choukai:transcript:audio-audit -- --file n5-2018-07.json --limit 1
npm run choukai:transcript:audio-audit -- --file n5-2018-07.json
```

## Audit staging dan penerapan

Hasil OCR ditulis ke:

```text
data/generated/choukai-transcripts/<package-slug>/extraction.json
```

Sebelum diterapkan, audit dan perbaiki `merged.entries`, lalu pastikan `merged.conflicts`,
`merged.missing`, dan `merged.unassigned` semuanya kosong. Setelah selesai, ubah metadata review:

```json
{
  "review": {
    "status": "APPROVED",
    "reviewedAt": "2026-10-12T12:00:00+07:00"
  }
}
```

Kemudian jalankan berurutan:

```bash
npm run choukai:transcript:apply -- --file n5-2018-07.json --check
npm run choukai:transcript:apply -- --file n5-2018-07.json
npm run seed:question-transcript:check -- --file n5-2018-07.json
npm run seed:question-transcript -- --file n5-2018-07.json
```

`apply` hanya mengubah fixture lokal. `seed:question-transcript` baru melakukan upsert ke database.
Keduanya tidak mengubah ID soal, attempt, practice, report, media, kunci, atau pembahasan.

## Pembahasan CHOUKAI

Generator pembahasan memakai model `ag/gemini-3.8-flash`, reasoning effort `high`, dan menulis ke:

```text
data/generated/choukai-explanations/<package-slug>/explanations.json
```

Pilot lintas mondai dapat dijalankan tanpa menulis fixture/database:

```bash
npm run choukai:explanation:generate -- --file n5-2018-07.json --per-mondai 2 --dry-run
npm run choukai:explanation:generate -- --file n5-2018-07.json --per-mondai 2
```

Bila pilot parsial sudah sempat di-approve lalu paket yang sama akan dilanjutkan, buka kembali
staging secara eksplisit. Entry lama dipertahankan dan hanya scope yang belum ada atau dipilih untuk
overwrite yang diproses, sedangkan status review kembali menjadi `PENDING`:

```bash
npm run choukai:explanation:generate -- --file n5-2018-07.json --reopen
```

Setiap gambar diunduh lebih dahulu dan dikirim sebagai data URL. Jika satu gambar gagal diunduh,
soal tersebut gagal secara eksplisit dan model tidak dipanggil tanpa konteks gambar. Transkrip
reviewed menjadi sumber utama. Audio per soal hanya dikirim untuk kasus yang dieskalasikan:

```bash
npm run choukai:explanation:generate -- --file n5-2018-07.json \
  --question CHOUKAI_TASK_BASED#1 --include-audio --overwrite
```

Setelah seluruh entry target diaudit, ubah `review.status` menjadi `APPROVED` dan isi
`review.reviewedAt`. Lalu validasi dan terapkan hanya ke fixture lokal:

```bash
npm run choukai:explanation:apply -- --file n5-2018-07.json --check
npm run choukai:explanation:apply -- --file n5-2018-07.json
npm run seed:question-explanation:check -- --file n5-2018-07.json
```

Jangan jalankan `seed:question-explanation` tanpa `--check` sampai hasil staging dan perubahan
fixture sudah disetujui. Apply memverifikasi hash input agar perubahan transkrip, gambar, pilihan,
atau kunci setelah generate tidak dapat diterapkan diam-diam.

## Batas keamanan data

- Transkrip tidak disimpan di `questionText` atau `QuestionContext.storyText` karena kedua field
  tersebut dapat tampil kepada peserta.
- Transkrip memakai relasi 1:1 `QuestionAudioTranscript`, dengan teks dan metadata audit seperti
  model, versi prompt, waktu generate, dan waktu review.
- Query ujian aktif, Latihan Cepat, result summary, dan diskusi tidak boleh memilih relasi
  transkrip. Mode baca dan review attempt milik user yang sudah `COMPLETED` boleh memilih teksnya
  tanpa metadata audit.
- Tombol show/hide pada mode baca dan review hanya fitur belajar. Pada permukaan yang belum boleh
  membuka transkrip, datanya sama sekali tidak boleh masuk payload Server Component atau Server
  Action.

## Guard wajib

- Jumlah hasil OCR harus sama dengan jumlah soal target atau proses berhenti.
- `mondaiType` dan nomor soal harus unik serta ada di fixture.
- Hasil OCR tidak boleh langsung mengubah fixture/database.
- Generator pembahasan harus gagal secara eksplisit bila transkrip reviewed belum ada atau gambar
  yang diwajibkan tidak berhasil dikirim. Dalam mode eskalasi audio, kegagalan audio juga harus
  menghentikan soal; tidak boleh diam-diam berargumen hanya dari kunci jawaban.
- Semua script harus resumable, idempotent, memiliki mode check/dry-run, dan menulis file secara
  atomik.

## Urutan implementasi

1. [Selesai] Finalkan kontrak fixture dan schema relasi transkrip.
2. [Selesai] Buat migration dan importer transkrip yang aman.
3. Terapkan migration dan verifikasi tabel baru kosong serta tidak dapat diakses role Data API.
4. [Selesai] Buat ekstraktor PDF/PNG ke staging dan jalur apply reviewed ke fixture.
5. Uji panggilan OCR nyata pada satu batch paket N5.
6. Audit hasil pilot, terapkan ke fixture, lalu sinkronkan ke database.
7. [Ditunda sampai diperlukan] Uji audio multimodal gateway pada satu soal eskalasi tanpa menulis
   pembahasan ke fixture.
8. Buat generator pembahasan CHOUKAI transcript-first dan jalankan pilot kecil sebelum dipakai per
   level.
