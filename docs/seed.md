# Seed dan Import Data

## Artikel publik

Fixture artikel berada di `src/features/article/data/article-seed.json` dan diimpor dengan:

```bash
npm run seed:articles
```

- Seed melakukan upsert artikel dan tag berdasarkan stable slug.
- Relasi tag artikel dibangun ulang agar sesuai fixture terbaru tanpa menduplikasi row.
- `bodyText` dibuat otomatis dari blok body untuk search server-side.
- Seed aman dijalankan ulang dan tidak mereset `viewCount`, `favoriteCount`, atau interaction user.
- Baseline Fase 5 berisi 6 artikel terbit dan 16 tag terkurasi.

## Katalog flashcard

Kontrak lengkapnya ada di [`seed-flashcard.md`](seed-flashcard.md). Ringkasnya: daftar kata dari
`.apkg` diekstrak ke `src/flashcard-data/vocab/<level>.json`, isi kartunya digenerate AI, lalu
diimpor dengan:

```bash
npm run seed:flashcard
```

- Idempoten by `key` kata; hanya kata yang sudah digenerate yang diterbitkan.
- Kata yang hilang dari fixture diberi `retiredAt`, tidak dihapus, karena kartu user merujuknya.
- `npm run seed:flashcard:check` memvalidasi tanpa menulis ke database.

## Import bank soal dari scraping

Dokumen ini adalah kontrak data untuk tool/AI eksternal yang melakukan scraping soal JLPT
asli, supaya hasilnya bisa langsung diimpor ke database lewat script seed di bawah.

Kalau kamu (AI/tool lain) yang membaca dokumen ini: tugasmu adalah menulis file JSON baru di
folder `src/test-package-data/` (satu file = satu paket tes) yang valid sesuai schema di
dokumen ini, lalu jalankan script importnya. Jangan mengubah script seed kecuali memang
diminta.

## Satu File = Satu Paket Tes

Setiap paket tes JLPT ditulis sebagai **satu file JSON terpisah** di folder
`src/test-package-data/`, bukan digabung jadi satu file besar — mengingat isi satu paket
(puluhan soal, semua text/markup/gambar/audio) bisa sangat panjang.

- Lokasi: `src/test-package-data/<nama-file>.json`
- Konvensi nama file: `<level-lowercase>-<tahun>-<bulan 2 digit>.json`, mis.
  `n2-2019-12.json` untuk paket JLPT N2 bulan Desember 2019. Nama file bebas asal deskriptif
  dan tidak bentrok — yang jadi kunci deduplikasi sebenarnya adalah field `name` di **dalam**
  isi JSON-nya (lihat di bawah), bukan nama filenya.
- Root tiap file **langsung berupa satu object `SeedTestPackage`** (lihat schema di bawah) —
  TIDAK dibungkus array/`testPackages`.
- File kosong (0 byte) otomatis di-skip dengan aman (tidak error) — jadi boleh nyicil, bikin
  file placeholder kosong dulu lalu isi belakangan.
- Script import otomatis scan **semua** file `*.json` di folder ini setiap kali dijalankan.

## Cara Import

```bash
npm run seed:test-package:check
npm run seed:test-package
```

- Script memakai `DATABASE_URL` dari environment atau file `.env` lokal.
- `seed:test-package:check` memvalidasi seluruh fixture tanpa membuka transaksi write.
- Seluruh file harus valid sebelum import dimulai. Satu package diimpor dalam satu transaksi:
  bila context, item, question, atau choice gagal dibuat, seluruh package di-rollback.
- Package existing hanya di-skip jika struktur dan jumlah datanya sesuai fixture. Package parsial
  dilaporkan sebagai error, bukan di-skip diam-diam.
- Untuk memvalidasi atau mengimpor satu file saja, tambahkan `-- --file <nama.json>`.
- Untuk mengganti package existing, gunakan
  `npm run seed:test-package -- --file <nama.json> --replace-existing`. Replacement ditolak jika
  package sudah memiliki attempt, dan delete+create berada dalam transaksi yang sama.
- Seed demo untuk testing internal dapat dijalankan dengan
  `npm run seed:demo-test-package`.
- Import bersifat **idempotent per `TestPackage.name`** (field `name` di dalam JSON, bukan nama
  file): package lengkap dengan struktur yang sama di-skip, sedangkan package parsial diblokir.
  Fixture yang isinya berubah tetapi strukturnya tetap sama dapat diperbarui secara eksplisit
  dengan `--replace-existing` setelah dipastikan belum memiliki attempt.
- Validasi mencakup field wajib, enum, relasi `mondaiType`/`section`/`session`, duplikasi order,
  pilihan jawaban, context kosong, context duplikat, dan `questionContextRef`. Error validasi
  menghentikan proses sebelum database diubah.
- Ringkasan `{ packagesSeeded, packagesReplaced, packagesSkipped, packagesBlocked,
  questionsSeeded, errors }` dan log (`CREATE`/`REPLACE`/`SKIP`/`ERROR`/`DONE`) tercetak di
  terminal dengan prefix `[seed:test-package]`. Script keluar dengan status gagal jika ada
  error validasi, package parsial, atau kegagalan transaksi.

## Struktur Isi Tiap File

### `SeedTestPackage`

```ts
type SeedTestPackage = {
  name: string; // WAJIB unik — kunci deteksi duplikat. Pakai nama deskriptif,
                // mis. "JLPT N3 - Desember 2023" (bukan generik seperti "Paket 1")
  jlptLevel: "N5" | "N4" | "N3" | "N2" | "N1";
  questionContexts?: SeedQuestionContext[]; // bacaan/audio yang dipakai >1 soal
  testPackageItems: SeedTestPackageItem[];  // blok-blok mondai (問題)
};
```

### `SeedQuestionContext`

Bacaan panjang, gambar brosur, atau audio yang dipakai bersama oleh beberapa soal (mis. dokkai
文章, choukai 統合理解). Kalau konten cuma dipakai 1 soal, JANGAN buat context — taruh langsung
di `questionImage`/`questionAudio` milik `SeedQuestion`.

**Transisi audio CHOUKAI**: target akhirnya adalah satu `questionAudio` per soal agar Latihan
Cepat dapat memutar konteks yang tepat. Paket N5 dan N4 yang sudah diproses memakai bentuk ini.
Paket pada level lain masih boleh memakai satu `SeedQuestionContext.storyAudio` per mondai sampai
audio sumbernya dipotong, diunggah ke R2, dan setiap klip diverifikasi. Selama transisi:

- isi `questionAudio` bila klip individual sudah tersedia;
- pertahankan `storyAudio` sebagai fallback/sumber lama sampai seluruh soal paket terverifikasi;
- aplikasi memprioritaskan `questionAudio` dan hanya menampilkan `storyAudio` bila audio per soal
  belum tersedia;
- jangan menganggap satu level selesai hanya karena sebagian paketnya sudah memiliki klip;
- `questionImage` tetap per soal seperti biasa, misalnya visual-matching pada 課題理解.

```ts
type SeedQuestionContext = {
  id: string; // local reference id, BEBAS tapi harus unik dalam satu testPackage
              // (mis. "ctx-1"). Ini BUKAN id database — cuma dipakai untuk
              // menghubungkan context ke soal lewat `questionContextRef`.
  storyText?: string | null;  // markup ringan, lihat bagian "Markup Teks" di bawah
  storyImage?: string | null; // URL gambar (isi setelah upload; kosongkan/null kalau belum ada)
  storyAudio?: string | null; // URL audio
};
```

### `SeedTestPackageItem`

Satu blok mondai (問題), mis. "問題1 漢字読み". **Satu `testPackageItem` = satu `mondaiType`.**
Tidak boleh ada 2 item dengan `mondaiType` sama dalam 1 paket (constraint database).

```ts
type SeedTestPackageItem = {
  mondaiType: MondaiType;   // lihat daftar nilai di bawah
  section: JlptSection;     // "MOJI_GOI" | "BUNPOU" | "DOKKAI" | "CHOUKAI"
  session: number;          // 1 | 2 | 3 — lihat "Aturan Penomoran Sesi" di bawah, WAJIB benar
  order: number;            // urutan mondai di dalam sesi (問題1, 問題2, ... dalam sesi yang sama)
  instruction?: string | null; // instruksi resmi mondai, mis. "＿＿の言葉の読み方として..."
  questions: SeedQuestion[];
};
```

### `SeedQuestion`

```ts
type SeedQuestion = {
  order: number; // nomor soal di dalam mondai ini, mulai dari 1
  questionText: string; // HANYA stem soal (lihat database.md) — boleh string kosong
                         // kalau soal murni audio (mis. 即時応答)
  questionImage?: string | null;
  questionAudio?: string | null;
  questionAnswer: number; // codeAnswer (1-4) pilihan yang BENAR — bukan index/id pilihan
  audioTranscript?: SeedQuestionAudioTranscript | null; // CHOUKAI saja; wajib sudah diaudit
  explanation?: SeedQuestionExplanation | string | null; // pembahasan soal, lihat di bawah
  questionContextRef?: string | null; // isi dengan `id` dari questionContexts kalau soal ini
                                       // pakai bacaan/audio bersama; null/kosongkan kalau tidak
  questionChoices: SeedQuestionChoice[]; // WAJIB tepat 4 pilihan
};
```

### `SeedQuestionAudioTranscript`

Transkrip hanya boleh ditambahkan ke fixture setelah hasil OCR diaudit. `reviewedAt` wajib dan
transkrip AI wajib mencantumkan model serta versi prompt.

```ts
type SeedQuestionAudioTranscript = {
  text: string; // bahasa Jepang verbatim; bukan terjemahan atau rangkuman
  meta: {
    source?: "AI" | "HUMAN" | "IMPORTED"; // default AI
    aiModel?: string | null; // wajib untuk source AI
    promptVersion?: string | null; // wajib untuk source AI
    generatedAt: string; // ISO-8601
    reviewedAt: string; // ISO-8601; waktu audit manusia selesai
  };
};
```

Impor dilakukan terpisah supaya tidak mengubah struktur atau ID soal:

```bash
npm run seed:question-transcript:check -- --file n5-2018-07.json
npm run seed:question-transcript -- --file n5-2018-07.json
```

### `SeedQuestionChoice`

```ts
type SeedQuestionChoice = {
  codeAnswer: number; // 1-4, harus unik dalam satu soal (4 pilihan = codeAnswer 1,2,3,4)
  answerText: string; // boleh string kosong kalau pilihan murni audio
  answerImage?: string | null;
};
```

### `SeedQuestionExplanation`

Pembahasan soal. Disimpan di database sebagai relasi 1:1 (`QuestionExplanation`) dengan alasan
tiap pilihan sebagai baris tersendiri, bukan sebagai blok JSON.

```ts
type SeedQuestionExplanation = {
  summary: string;              // WAJIB. Inti: kenapa kunci jawaban benar
  detail?: string | null;       // pembahasan menyeluruh
  translation?: string | null;  // terjemahan kalimat kunci ke bahasa Indonesia
  keyPoints?: string[];         // kosakata/pola grammar yang diuji
  choices?: {                   // bila diisi, WAJIB tepat 4 item (codeAnswer 1-4, unik)
    codeAnswer: number;
    reason: string;             // kenapa pilihan ini benar/salah
  }[];
  answerKeyDoubt?: boolean;         // true bila kunci fixture dinilai keliru
  answerKeyDoubtNote?: string | null;
  meta?: {
    source?: "AI" | "HUMAN" | "IMPORTED"; // default AI
    aiModel?: string | null;
    promptVersion?: string | null;
    generatedAt?: string | null;          // ISO-8601
    reviewedAt?: string | null;           // ISO-8601, diisi saat kunci sudah diverifikasi ulang
  };
};
```

Bentuk lama `explanation` berupa satu string masih diterima dan dipetakan ke `summary` dengan
`source: "IMPORTED"` — fixture lama tidak perlu ditulis ulang. Seluruh kolom teks di sini memakai
markup ringan yang sama dengan kolom soal (lihat "Markup Teks").

Isi pembahasan **tidak** diimpor oleh `npm run seed:test-package`. Lihat "Generate dan Import
Pembahasan" di bawah.

## Daftar Nilai Enum

### `jlptLevel`

`N5` · `N4` · `N3` · `N2` · `N1`

### `section`

`MOJI_GOI` · `BUNPOU` · `DOKKAI` · `CHOUKAI`

### `mondaiType`

| Nilai | Nama Jepang | Section |
|---|---|---|
| `MOJI_GOI_READ_KANJI` | 漢字読み | MOJI_GOI |
| `MOJI_GOI_WRITE_KANJI` | 表記 | MOJI_GOI |
| `MOJI_GOI_WORD_FORMATION` | 語形成 | MOJI_GOI |
| `MOJI_GOI_CONTEXT` | 文脈規定 | MOJI_GOI |
| `MOJI_GOI_SYNONYM` | 言い換え類義 | MOJI_GOI |
| `MOJI_GOI_WORD_USAGE` | 用法 | MOJI_GOI |
| `BUNPOU_GRAMMAR` | 文法形式の判断 | BUNPOU |
| `BUNPOU_SENTENCE_COMPOSITION` | 文の組み立て (jawaban = posisi ★, lihat "Markup Teks") | BUNPOU |
| `BUNPOU_TEXT_GRAMMAR` | 文章の文法 | BUNPOU |
| `DOKKAI_SHORT_TEXT` | 内容理解（短文） | DOKKAI |
| `DOKKAI_MEDIUM_TEXT` | 内容理解（中文） | DOKKAI |
| `DOKKAI_LONG_TEXT` | 内容理解（長文） | DOKKAI |
| `DOKKAI_INTEGRATED` | 統合理解 | DOKKAI |
| `DOKKAI_MAIN_IDEA` | 主張理解 | DOKKAI |
| `DOKKAI_INFORMATION_RETRIEVAL` | 情報検索 | DOKKAI |
| `CHOUKAI_TASK_BASED` | 課題理解 | CHOUKAI |
| `CHOUKAI_MAIN_POINT` | ポイント理解 | CHOUKAI |
| `CHOUKAI_OUTLINE` | 概要理解 | CHOUKAI |
| `CHOUKAI_EXPRESSION` | 発話表現 (biasanya ada gambar) | CHOUKAI |
| `CHOUKAI_QUICK_RESPONSE` | 即時応答 (audio-only, `questionText`/`answerText` boleh kosong) | CHOUKAI |
| `CHOUKAI_INTEGRATED` | 統合理解 | CHOUKAI |

`section` pada `SeedTestPackageItem` HARUS konsisten dengan `mondaiType`-nya (lihat kolom
Section di tabel atas).

## Aturan Penomoran Sesi (`session`)

Mengikuti struktur ujian JLPT asli — jumlah sesi beda per level:

- **N1, N2** (2 sesi): sesi 1 = `MOJI_GOI` + `BUNPOU` + `DOKKAI` (digabung), sesi 2 = `CHOUKAI`.
- **N3, N4, N5** (3 sesi): sesi 1 = `MOJI_GOI` saja, sesi 2 = `BUNPOU` + `DOKKAI` (digabung),
  sesi 3 = `CHOUKAI`.

Jadi untuk N3/N4/N5, item dengan `section: "MOJI_GOI"` selalu `session: 1`; item dengan
`section: "BUNPOU"` atau `"DOKKAI"` selalu `session: 2`; item dengan `section: "CHOUKAI"`
selalu `session: 3`. Untuk N1/N2, `MOJI_GOI`/`BUNPOU`/`DOKKAI` semua `session: 1`, dan
`CHOUKAI` adalah `session: 2`.

## Markup Teks (berlaku di `questionText`, `answerText`, `storyText`, `instruction`, `explanation`)

JANGAN pernah menulis HTML mentah. Pakai markup ringan ini saja:

| Markup | Arti | Contoh |
|---|---|---|
| `{漢字\|かんじ}` | Furigana | `{学校\|がっこう}` |
| `__teks__` | Underline (下線部, kata yang ditanya) | `__{学校\|がっこう}__に行きます` |
| `[_]` | Slot kosong (khusus `BUNPOU_SENTENCE_COMPOSITION`) | selalu literal, tidak pernah ada isi |
| `[★]` | Slot bintang (khusus `BUNPOU_SENTENCE_COMPOSITION`) | selalu literal, tidak pernah ada isi |

Markup boleh bersarang: `__{勉強|べんきょう}する__` valid (underline yang isinya ada furigana).

Untuk `BUNPOU_SENTENCE_COMPOSITION` (文の組み立て): `questionAnswer` diisi dengan `codeAnswer`
pilihan yang jatuh di posisi `[★]` sesuai urutan kalimat yang benar — bukan skema khusus, tetap
pakai field `questionAnswer` biasa.

Untuk `MOJI_GOI_READ_KANJI`: tetap sertakan furigana lengkap di dalam `__..._` sesuai data asli
(frontend yang akan menyembunyikannya saat render, supaya jawaban tidak bocor) — jangan
dihilangkan dari data.

## Validasi & Hal yang Sering Salah

- `questionAnswer` merujuk ke `codeAnswer` (1-4), **bukan** posisi array atau id.
- Setiap `SeedQuestion.questionChoices` harus tepat 4 item dengan `codeAnswer` 1,2,3,4 (unik).
  Berlaku juga untuk `CHOUKAI_EXPRESSION` dan `CHOUKAI_QUICK_RESPONSE` yang aslinya 3 pilihan:
  slot ke-4 dikosongkan di data dan disembunyikan saat disajikan (`src/lib/question-choices.ts`).
- Satu `testPackageItem` = satu `mondaiType`; jangan buat 2 item dengan `mondaiType` sama
  dalam satu paket (bikin item baru dengan `order` beda kalau mondai yang sama muncul lagi
  — ini seharusnya jarang terjadi di JLPT asli).
- `order` soal dalam satu mondai tidak boleh dobel (mis. dua soal `order: 1` di item yang sama).
- `questionContextRef` harus cocok dengan salah satu `id` di `questionContexts` milik
  **paket yang sama** — tidak bisa merujuk context dari paket lain.
- `questionText`/`answerText` boleh string kosong `""` (bukan `null`) untuk soal/pilihan
  audio-only (mis. `CHOUKAI_QUICK_RESPONSE`).
- Field gambar/audio (`questionImage`, `questionAudio`, `storyImage`, `storyAudio`,
  `answerImage`) isi `null` kalau belum ada asetnya — jangan taruh placeholder string kosong.
- Field opsional (`instruction`, `explanation`, `questionContextRef`, gambar/audio) boleh
  dihilangkan dari JSON sepenuhnya atau diisi `null` — dua-duanya valid.
- Cek ejaan key top-level `questionContexts` (bukan `qustionContexts` atau typo lain) —
  kalau key-nya salah ketik, script cuma menganggap array itu kosong (tidak error saat
  parse JSON, karena key yang tidak dikenal memang diabaikan begitu saja), tapi SEMUA
  `questionContextRef` di paket itu akan gagal dengan pesan "tidak ditemukan di
  questionContexts" — kejadian nyata pas import salah satu paket.
- Kalau question stem menyebut `その〜`, angka bertanda (①②...), atau `下線部`, pastikan frasa
  yang sama muncul dengan underline `__..._` di `storyText` — tanpa itu soal tetap bisa
  dikerjakan tapi kehilangan petunjuk visual yang ada di ujian asli.

## Contoh Lengkap

Isi file `src/test-package-data/n5-2024-07.json` (root langsung `SeedTestPackage`, tanpa
pembungkus `testPackages`):

```json
{
  "name": "JLPT N5 - Contoh Paket",
  "jlptLevel": "N5",
  "questionContexts": [
    {
      "id": "ctx-1",
      "storyText": "わたしは まいにち 7じに おきます。あさごはんを たべてから、がっこうに いきます。"
    }
  ],
  "testPackageItems": [
    {
      "mondaiType": "MOJI_GOI_READ_KANJI",
      "section": "MOJI_GOI",
      "session": 1,
      "order": 1,
      "instruction": "＿＿の言葉の読み方として最もよいものを、1・2・3・4から一つえらびなさい。",
      "questions": [
        {
          "order": 1,
          "questionText": "明日、__{学校|がっこう}__に 行きます。",
          "questionAnswer": 1,
          "explanation": {
            "summary": "Yang ditanyakan cara baca __{学校|がっこう}__ (sekolah), yaitu がっこう.",
            "detail": "Kalimat 明日、__{学校|がっこう}__に 行きます。 berarti \"Besok saya pergi ke sekolah.\" Bacaan {学校|がっこう} memakai sokuon っ.",
            "translation": "Besok saya pergi ke sekolah.",
            "keyPoints": ["bacaan {学校|がっこう}", "sokuon っ"],
            "choices": [
              { "codeAnswer": 1, "reason": "Bacaan yang tepat untuk {学校|がっこう}." },
              { "codeAnswer": 2, "reason": "Kehilangan sokuon っ, bukan bacaan yang benar." },
              { "codeAnswer": 3, "reason": "Vokal panjang こう hilang." },
              { "codeAnswer": 4, "reason": "Bacaan がいこう dipakai untuk {外交|がいこう} (diplomasi)." }
            ]
          },
          "questionChoices": [
            { "codeAnswer": 1, "answerText": "がっこう" },
            { "codeAnswer": 2, "answerText": "がこう" },
            { "codeAnswer": 3, "answerText": "がっこ" },
            { "codeAnswer": 4, "answerText": "がいこう" }
          ]
        }
      ]
    },
    {
      "mondaiType": "DOKKAI_SHORT_TEXT",
      "section": "DOKKAI",
      "session": 2,
      "order": 1,
      "instruction": "つぎの文章を読んで、質問に答えてください。",
      "questions": [
        {
          "order": 1,
          "questionText": "「わたし」は 何時に おきますか。",
          "questionAnswer": 1,
          "questionContextRef": "ctx-1",
          "questionChoices": [
            { "codeAnswer": 1, "answerText": "7じ" },
            { "codeAnswer": 2, "answerText": "8じ" },
            { "codeAnswer": 3, "answerText": "8じはん" },
            { "codeAnswer": 4, "answerText": "15ふん" }
          ]
        }
      ]
    }
  ]
}
```

Contoh paket CHOUKAI selama transisi (audio context dipertahankan sebagai fallback):

```json
{
  "id": "ctx-choukai-task-based",
  "storyAudio": "https://assets.nihongofy.id/.../choukai-mondai1.mp3"
}
```

```json
{
  "mondaiType": "CHOUKAI_TASK_BASED",
  "section": "CHOUKAI",
  "session": 2,
  "order": 1,
  "instruction": "問題1 では、まず質問を聞いてください。それから話を聞いて、問題用紙の1から4の中から、最もよいものを一つ選んでください。",
  "questions": [
    {
      "order": 1,
      "questionText": "女の人は壊れたパソコンをどうしますか?",
      "questionAudio": "https://assets.nihongofy.id/.../question-01.mp3",
      "questionAnswer": 2,
      "questionContextRef": "ctx-choukai-task-based",
      "questionChoices": [
        { "codeAnswer": 1, "answerText": "アパートの指定場所に出す。" },
        { "codeAnswer": 2, "answerText": "メーカーに送る。" },
        { "codeAnswer": 3, "answerText": "買った店に持っていく。" },
        { "codeAnswer": 4, "answerText": "市の回収箱に入れる。" }
      ]
    }
  ]
}
```

## Note

Untuk soal yang ada image maupun audio, tetap tuliskan keynya, namun untuk valuenya isi dengan `"TODO: url audio xxx"` agar memudahkan.

## Generate dan Import Pembahasan

Pembahasan soal punya jalur sendiri, terpisah dari import struktur soal.

```bash
npm run gen:explanation -- --file n5-2018-07.json --limit 5   # tulis pembahasan ke file JSON
npm run seed:question-explanation:check                        # validasi tanpa menulis database
npm run seed:question-explanation                              # impor pembahasan ke database
```

**Kenapa terpisah dari `seed:test-package`.** Script paket hanya membandingkan *struktur*
(jumlah item, section, session, order, jumlah soal). Fixture yang isinya berubah tetapi
strukturnya tetap sama akan di-`SKIP`, jadi pembahasan yang baru ditulis tidak akan pernah masuk
dari sana. Satu-satunya jalur di script itu adalah `--replace-existing`, yang menghapus lalu
membuat ulang seluruh paket sehingga `Question.id` berubah dan comment/attempt/practice milik
user ikut terhapus. `seed:question-explanation` hanya menyentuh tabel pembahasan, dicocokkan
lewat (nama paket → `mondaiType` → `order` soal), sehingga aman dijalankan pada paket yang sudah
dikerjakan user dan idempotent bila dijalankan ulang.

### Generator (`prisma/generate-question-explanation.mjs`)

- Tidak menyentuh database sama sekali: ia hanya membaca dan menulis file di
  `src/test-package-data/`.
- Satu soal = satu permintaan ke model, lengkap dengan konteks bacaan bila soal memakainya.
- Soal yang sudah punya `explanation` dilewati kecuali dipakai `--overwrite`, jadi proses boleh
  dihentikan kapan saja dan dilanjutkan lagi. File ditulis setiap satu mondai selesai.
- Soal `CHOUKAI` tetap dilewati secara bawaan sampai pipeline transkrip khusus selesai. Jangan
  menaruh transkrip audio di `storyText`: field itu adalah konteks bacaan yang dapat dirender ke
  peserta. Rencana penyimpanan dan generator khusus dijelaskan di
  [`pipeline/choukai-transcript-explanation.md`](pipeline/choukai-transcript-explanation.md).
- Keluaran model divalidasi sebelum ditulis (label lengkap, markup furigana/underline seimbang,
  tanpa HTML/markdown, tepat satu pilihan ditandai benar). Keluaran yang melanggar diminta ulang
  sekali, lalu dilaporkan sebagai gagal tanpa merusak file.
- Model wajib menandai `KUNCI_MERAGUKAN` bila menilai kunci jawaban fixture keliru, alih-alih
  mengarang pembenaran. Soal bertanda ini dicetak di log dan tersimpan sebagai `answerKeyDoubt`.

Flag yang tersedia: `--file`, `--level`, `--mondai`, `--limit`, `--concurrency`, `--overwrite`,
`--only-doubts`, `--only-images`, `--include-choukai`,
`--reasoning-effort minimal|low|medium|high`, dan `--dry-run` (mencetak prompt tanpa memanggil
model). `--only-doubts` menyasar ulang soal bertanda `answerKeyDoubt` setelah datanya diperbaiki,
dan `--only-images` menyasar soal bergambar.

`--reasoning-effort low` sangat menentukan pada model reasoning: pada uji coba,
satu soal turun dari 119-213 detik (5.000-6.500 token reasoning) menjadi 19-37 detik. Tanpa itu,
permintaan untuk soal panjang kerap diputus gateway dengan HTTP 524. Flag ini hanya dikirim bila
diisi, karena model non-reasoning menolak permintaan yang memuat parameter tak dikenal.

Environment yang dibutuhkan (lihat `.env.example`): `EXPLANATION_BASE_URL`,
`EXPLANATION_API_KEY`, `EXPLANATION_MODEL`, dan `EXPLANATION_VISION_MODEL` (opsional). Semuanya
hanya dibaca script offline ini dan tidak pernah dipakai aplikasi saat runtime.

### Soal bergambar

Sebagian soal menaruh isinya di gambar: 文脈規定 yang menanyakan jumlah benda, 内容理解 yang
keempat pilihannya berupa gambar, atau 情報検索 yang bacaannya berupa brosur. Prompt teks biasa
tidak dapat membacanya, dan tanpa penanganan khusus model akan menulis pembahasan yang
menyimpulkan dari kunci jawaban — persis kesalahan yang paling sulit terdeteksi karena
kalimatnya terdengar meyakinkan.

Karena itu gambar kini ikut dikirim sebagai pesan multimodal bila `EXPLANATION_VISION_MODEL`
diisi. Bila kosong, soal bergambar **dilewati** dan dilaporkan, bukan dijelaskan tanpa melihat
gambarnya. Prompt juga selalu memberi tahu model bahwa gambar itu ada, supaya ia tidak
menyimpulkan "tidak ada gambar" padahal gambarnya hanya tidak terkirim.

Catatan: soal 内容理解 yang keempat pilihannya berupa gambar memang menyimpan `answerText`
kosong dan meletakkan keempat opsinya di dalam satu `questionImage`. Itu format naskah asli,
bukan data yang hilang, dan `fixture:lint` tidak menandainya selama `questionImage` ada.

## Memeriksa dan Memperbaiki Data Soal

```bash
npm run fixture:lint                                   # cacat data, deterministik, tanpa model
npm run explanation:doubts -- --level N5                # kunci yang ditandai meragukan generator
npm run fixture:repair -- --level N5 --reasoning-effort low
```

`fixture:lint` hanya melaporkan cacat yang pasti: stem hilang, pilihan kembar, slot 文の組み立て
tidak utuh, markup rusak, aset yang masih placeholder. Penilaian yang butuh pertimbangan ada di
`explanation:doubts`, yang membaca penanda `answerKeyDoubt` hasil generator pembahasan.

`fixture:repair` mengerjakan keduanya dalam tiga tahap:

1. **Deterministik** — pembersihan sisa OCR (baris pemisah halaman `--- PAGE 9 ---` /
   `===== PAGE 10 =====` beserta header naskah ujian yang mengikutinya) dan normalisasi penanda
   slot 文の組み立て (deretan `＿`, `★` telanjang, dan artefak `[_] [_] [★] [_]` yang terlempar ke
   ujung kalimat). Tidak memanggil model. Sisa OCR kerap jatuh di tengah kalimat, jadi kedua sisi
   disambung langsung bila kalimatnya belum selesai dan jeda paragraf dipertahankan bila sudah.
2. **Perbaikan dengan model** — hanya bagian yang cacat yang diubah; data asli dan kunci resmi
   dipertahankan. Stem yang hilang ditulis ulang agar kunci yang ada tetap benar, dan soal yang
   bergantung pada gambar yang tidak tersedia diubah menjadi dapat dijawab dari teks.
3. **Verifikasi independen** — model mengerjakan soal hasil perbaikan tanpa diberi kunci.
   Perbaikan hanya ditulis bila jawabannya cocok.

Soal yang cacatnya hanya berupa penanda ragu diperiksa apa adanya lebih dulu. Bila verifikasi
setuju dengan kunci resmi, datanya tidak disentuh dan penanda ragunya dicabut (`meta.reviewedAt`
diisi) — tuduhan yang salah tidak akan terus muncul di daftar.

Pembahasan pada soal yang datanya diperbaiki ikut dihapus, karena ditulis di atas data yang
rusak. Jalankan `npm run gen:explanation` lagi setelah perbaikan selesai.

Flag: `--file`, `--level`, `--limit`, `--dry-run`, `--deterministic-only`, `--reasoning-effort`,
dan `--keep-explanation`.

## Menyinkronkan Perbaikan Isi Soal ke Database

```bash
npm run seed:question-content:check   # validasi fixture tanpa menulis
npm run seed:question-content         # sinkronkan teks soal, pilihan, dan kunci
```

`seed:test-package` bersifat create-only: paket yang strukturnya sudah cocok di-SKIP, sehingga
perbaikan teks soal atau kunci jawaban tidak pernah mendarat di database. `--replace-existing`
bukan jalan keluar — ia menghapus lalu membuat ulang paket sehingga `Question.id` berubah dan
comment/attempt/practice milik user ikut hilang, dan tetap ditolak bila paket sudah punya attempt.

Script ini hanya melakukan UPDATE pada baris yang sudah ada: `questionText`, `questionImage`,
`questionAudio`, `questionAnswer`, teks/gambar pilihan, `instruction`, isi `QuestionContext`,
serta tautan soal ke bacaan (`questionContextRef`). Pasangan context dicari lewat soal yang
merujuknya, sehingga tidak bergantung pada id database. Struktur paket tidak
pernah disentuh — bila jumlah item, soal, atau pilihan tidak cocok, paket itu dilaporkan sebagai
error alih-alih diperbaiki diam-diam.

Bila kunci jawaban berubah, `AttemptAnswer.isCorrect` dan `PracticeAnswer.isCorrect` milik
jawaban lama ikut dihitung ulang terhadap kunci baru, supaya riwayat dan analitik tidak memakai
penilaian berdasarkan kunci yang sudah tidak berlaku. Jumlahnya dilaporkan di ringkasan.

Urutan setelah `fixture:repair`:

```bash
npm run seed:question-content                       # isi soal yang diperbaiki
npm run gen:explanation -- --level N3                # pembahasan untuk soal yang dihapus pembahasannya
npm run seed:question-explanation -- --level N3      # pembahasan ke database
```

## Menghapus Paket

```bash
npm run test-package:delete -- --file n3-2020-12.json            # dry-run, hanya melaporkan
npm run test-package:delete -- --file n3-2020-12.json --confirm  # benar-benar menghapus
```

Menghapus file JSON saja tidak mengeluarkan paketnya dari database — seluruh script seed hanya
membuat atau memperbarui, tidak pernah menghapus. Tanpa perintah ini, paket yang sudah
ditinggalkan tetap tampil di aplikasi.

Penghapusan permanen dan merambat ke mondai, soal, pilihan, bacaan, komentar, attempt, serta
jawaban latihan milik paket itu. Tanpa `--confirm` script hanya melaporkan isi paket. Paket yang
sudah punya attempt ditolak kecuali ditambah `--force`.

## Referensi Lain

- `prisma/seed-test-package.mjs` — script import struktur soal dari fixture JSON ke database.
- `prisma/test-package-fixture.mjs` — kontrak fixture (schema zod + loader) yang dipakai bersama
  oleh seluruh script di atas.
- `prisma/seed-question-explanation.mjs` — import pembahasan saja, aman untuk paket yang sudah
  dipakai user.
- `prisma/seed-question-content.mjs` — sinkronisasi isi soal di tempat, tanpa menghapus baris.
- `prisma/delete-test-package.mjs` — menghapus satu paket beserta seluruh isinya.
- `prisma/generate-question-explanation.mjs` + `prisma/explanation-prompt.mjs` — generator
  pembahasan dan prompt-nya.
- `prisma/fixture-checks.mjs` — definisi cacat data, dipakai bersama lint dan repair.
- `prisma/lint-test-package-data.mjs`, `prisma/report-explanation-doubts.mjs`,
  `prisma/repair-test-package-data.mjs` + `prisma/repair-prompt.mjs` — pemeriksaan dan perbaikan
  data soal.
- `src/test-package-data/types.ts` — source of truth TypeScript untuk kontrak JSON di atas.
- `docs/database.md` — aturan schema & markup lengkap (dokumen ini adalah ringkasannya,
  dikhususkan untuk konteks import).
- `prisma/seed-demo-test-package.mjs` — contoh seed sederhana (hardcoded, bukan dari
  JSON) untuk kebutuhan testing internal, bukan untuk data produksi.
