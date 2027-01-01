# Dokumentasi Modul

Folder ini mendokumentasikan kondisi aplikasi berdasarkan kode, fixture, dan database development yang diperiksa mulai **2 September 2026 (WIB)** dan diperbarui sesuai hasil verifikasi berikutnya. Status di sini menjelaskan implementasi aktual, bukan hanya rencana di `docs/plan.md`.

## Ringkasan Status

| Modul | Status aktual | Catatan singkat |
|---|---|---|
| [Public shell dan home](public-shell.md) | Selesai | Landing page, header/footer, dan CTA aktif; menu, kartu, dan section mengikuti feature flag modul. |
| [Gentsuki](gentsuki.md) | Selesai di kode, migration sudah di production, menunggu deploy | Materi SIM gentsuki Jepang tanpa flag dan bisa dipakai tanpa login: kotoba dan latihan soal 〇× per bab (24 bab, 1.209 kata, 825 soal) dan 13 mock test acak 30 menit. Materi Anki memakai gambar R2, sedangkan paket JMPSA, Gentsuki dan MENKYOBLOG memakai gambar lokal. User login menyimpan progres soal per bab dan riwayat mock test, terlihat juga di dashboard dan /profile. 18 Desember 2026. |
| [JLPT Meter](jlpt-meter.md) | Selesai; share dari HP menunggu uji manual | Tes perkiraan level N5-N1 di `/jlpt-meter`, 30 soal acak, berjalan di browser tanpa login. 165 soal orisinal, bukan dari bank soal. Sertifikat dan gambar Story bisa diunduh atau dibagikan; user login punya riwayat hasil. 22 Desember 2026. |
| [Mini Games](mini-games.md) | Production aktif; UAT lanjutan | Katalog `/mini-games`, registry, landing, menu, metadata dan flag terintegrasi; visual desktop/mobile lulus lokal. User mengaktifkan production sebelum gate lengkap. |
| [Kotoba Clash](kotoba-clash.md) | Production aktif; UAT awal lulus | N5/5 soal, 2 pemain dan late spectator lulus UAT awal user; ledger cocok. Rematch/reconnect >5 menit, 10/15/20 soal, 20 pemain dan budget tersisa. [Plan](../plan/mini-games-kotoba-clash.md), [UAT](../verification/mini-games-kotoba-clash-uat.md), [bukti C-E](../verification/kotoba-clash-phase-c-e.md). |
| [Kana Word Race](kana-word-race.md) | Implementasi v1; default-off | Room 2-20 pemain, 3-7 kana, enam tebakan, papan privat, keyboard/romaji, kamus immutable dan lifecycle akun. Migration dan [verifikasi lokal](../verification/kana-word-race-uat.md) tersedia; UAT/deployment production terbuka. [Plan](../plan/mini-games-kana-word-race.md), 18 Oktober 2026. |
| [Onigiri Kitchen](onigiri-kitchen.md) | Playable lokal; default-off | Game kafe 2.5D solo tanpa login dan tanpa batas waktu, quest dalam scene, upgrade, teras, pelayan, layar penuh dan progres perangkat. Artwork SVG orisinal; [verifikasi](../verification/onigiri-kitchen.md), 19 Oktober 2026. |
| [Authentication](auth.md) | Selesai | Login, register, verifikasi email, reset password, Redis session registry, revoke perangkat, rate limit, dan Turnstile aktif. |
| [Dashboard](dashboard.md) | Selesai sederhana | Menampilkan attempt selesai dan attempt terakhir; kartu modul lain masih berupa shortcut statis. |
| [Kana](kana.md) | Selesai dengan scope terbatas | Fixture kana terkurasi dan progress akun aktif; audio memakai Web Speech API, bukan rekaman. Quiz 46 Kana berjalan di browser tanpa login. |
| [Kotoba](kotoba.md) | Selesai dengan scope terbatas | Tebak Kotoba Minna no Nihongo Bab 1–50 (2.309 kata) di menu sendiri `/kotoba` dengan flag `AppConfig.kotoba`; berjalan di browser tanpa login. Dipisah dari Kana 13 Desember 2026, `/kana/kotoba` dialihkan permanen. |
| [Flashcard](flashcard.md) | Kode selesai, katalog belum terisi | Dirombak 1 Oktober 2026: katalog kosakata JLPT bawaan (6.697 kata N5-N1) dengan deck per level/topik/kategori, FSRS-6 dan antrean v3 Anki, pengaturan per user, dan mode coba guest. Menunggu migration, generate isi kartu AI, dan seed. |
| [Bunpou](bunpou.md) | Fase A selesai di kode, belum live | Katalog pola kalimat bawaan di `/bunpou` (90 pola N5, 138 pola N4) dengan halaman detail dan perbandingan pola mirip. Migration dan seed sudah jalan; menunggu uji manual. Tautan ke soal JLPT asli (Fase B) dan SRS (Fase C) belum dikerjakan. Kontrak data di [seed-bunpou.md](../seed-bunpou.md). |
| [Latihan cepat](practice.md) | Fungsional dengan gap guest | Session akun persisten dan feedback langsung aktif; guest hanya state sementara. |
| [Paket tes](test-package.md) | Fungsional, kini dikelola dari admin | 48 fixture dan 48 paket di database mencakup kelima level; import, editor soal, dan penghapusan tersedia di `/admin/test-package`. |
| [Exam runner](exam.md) | Fungsional dengan hardening tersisa | State sesi dan submit aktif; belum ada timer, marker submit per sesi, dan validasi kelengkapan payload. |
| [Result](result.md) | Selesai dengan skor aproksimasi | Summary dan review aktif, guest dapat summary sementara; skor 180 bukan scaled score resmi JLPT. |
| [History](history.md) | Selesai | Riwayat dan resume attempt akun aktif; belum mencakup latihan cepat. |
| [Analytics](analytics.md) | Selesai untuk exam/practice | Filter, tren, breakdown mondai, dan practice summary aktif; data development saat audit masih empty state. |
| [Progress dan export](progress.md) | Selesai | Tabel per attempt serta export XLSX/PDF aktif; belum ada grafik dan data development masih empty state. |
| [Profile](profile.md) | Selesai dengan gap account lifecycle | Edit akun, avatar, password, overview, dan SRS settings aktif. |
| [Article](article.md) | Selesai, kini punya CMS admin | Listing, search, detail, SEO, save/favorite, dan view aktif; CRUD serta workflow draft/published/archived ada di `/admin/article`. Belum ada halaman koleksi tersimpan. |
| [MCP Artikel](article-mcp.md) | Selesai, belum deploy | Agen AI menulis, menerbitkan, dan mengarsipkan artikel lewat `/api/mcp` dengan login akun admin. |
| [Question comments](question-comment.md) | Selesai, kini termasuk diskusi publik | Catatan pribadi, berbagi ke diskusi, balasan satu tingkat, permalink `/discussion/[commentId]`, dan moderasi admin aktif; laporan dari user kini ada lewat [modul report](report.md), sedangkan notifikasi dan rate limit posting belum ada. |
| [Kamus seleksi JMdict](dictionary.md) | Implementasi tahap 1–3; default-off | Indeks English penuh, popup/drawer, deinflection dan gate reveal tersedia. [UAT](../verification/dictionary-popup-uat.md) perangkat nyata serta budget hosting belum selesai. |
| [Japanese content rendering](japanese-content-rendering.md) | Fungsional dengan gap format | Furigana, underline, slot, tabel, dan multi-passage aktif; newline dan Markdown fixture belum selalu dirender dengan benar. |
| [Shared study utilities](study.md) | Selesai sederhana | Saat ini hanya menyediakan TTS browser bersama untuk kana dan flashcard. |
| [Conversation dan speaking](conversation-speaking.md) | Versi awal fungsional | Teks dan suara berjalan end-to-end dengan session tersimpan dan provider mock/OpenAI; quota belum ditegakkan, moderation dan retention belum ada. Rancangan: [conversation-speaking-design.md](conversation-speaking-design.md); aset karakter: [conversation-persona-assets.md](conversation-persona-assets.md). |
| [Content data dan seeding](content-data.md) | Infrastruktur aktif, sebagian punya UI | Import tervalidasi tersedia lewat CLI maupun `/admin`; bank soal dan artikel berbagi jalur kode antara keduanya. Pembahasan dan katalog flashcard masih CLI saja. |
| [Komunitas](community.md) | Tahap 1–3 selesai di kode, menunggu uji manual | Profil publik `/u/[username]` dengan statistik, heatmap, streak, reputasi "Membantu", toggle public/private, follow dengan persetujuan untuk akun private, serta postingan dengan like/komentar dan feed `/community` aktif (migration diterapkan 3 Oktober 2026). Notifikasi dan blokir (tahap 4) belum. Rancangan lengkap dikunci 3 Oktober 2026: profil publik `/u/[username]` dengan akun public/private, follow dengan persetujuan untuk akun private, postingan dengan like/komentar/balasan dan feed `/community`, reputasi "Membantu" pengganti like profile, notifikasi di tahap terakhir. Checklist di `docs/plan.md` Fase 8.15. |
| [Report](report.md) | Selesai untuk scope v1, kini termasuk kartu flashcard | Form publik (guest boleh, dengan Turnstile), tombol Laporkan pada soal/pembahasan/artikel/diskusi/kartu flashcard, antrean admin, dan balasan email opsional. Target kartu flashcard menunggu `migrate deploy`. |
| [Admin dashboard](admin.md) | Selesai | Role statis `USER`/`ADMIN`, guard, overview, bank soal, pembahasan, CMS artikel, moderasi diskusi, pengelolaan user, observability conversation, feature flag read-only, invalidasi cache, dan audit log aktif. Editor deck flashcard dihapus bersama perombakan modulnya. |

## Feature Flag

Setiap modul dapat dimatikan lewat kolom boolean di tabel `AppConfig` (tepat satu baris, `id = 1`;
sejak Desember 2026, menggantikan env `FEATURES_*`). Ubah lewat `/admin/ops`, tanpa redeploy. Tanpa baris dipakai default di `src/lib/app-config.ts`: `true`, kecuali Mini
Games/Kotoba Clash/Kana Word Race/Onigiri Kitchen dan Kamus seleksi yang default `false`.

Kode membaca flag lewat `await getFeatures()`, yang menyimpan hasilnya di memori instance selama
60 detik. Jadi perubahan berlaku paling lambat 1 menit di halaman dinamis, Server Action, dan
route handler. Halaman statis (ISR) memakai flag saat terakhir dirender. `/admin/ops` membatalkan
semuanya ±1 menit setelah flag diubah; bila barisnya diubah langsung di database, halaman publik
bisa tertinggal sampai 7 hari (halaman diskusi 1 jam, `robots.txt` 24 jam) atau sampai redeploy.

| Key | Modul | Route yang menjadi 404 |
|---|---|---|
| `AppConfig.miniGames` | [Mini Games](mini-games.md) | `/mini-games/*`; default false, menu/CTA/sitemap hilang |
| `AppConfig.kotobaClash` | [Kotoba Clash](kotoba-clash.md) | `/mini-games/kotoba-clash/*` dan endpoint socket; action ditolak, ikut mati bila hub mati |
| `AppConfig.dictionary` | [Kamus seleksi](dictionary.md) | Tidak ada route yang dimatikan; UI kamus hilang dan Server Action menolak lookup. Default false; modul belajar tetap mengikuti flag existing |
| `AppConfig.kana` | [Kana](kana.md#feature-flag) | `/kana/*` |
| `AppConfig.flashcard` | [Flashcard](flashcard.md#feature-flag) | `/flashcard/*`; laporan kartu baru ditolak, laporan lama tetap di `/admin/report` |
| `AppConfig.bunpou` | [Bunpou](bunpou.md#feature-flag) | `/bunpou/*` |
| `AppConfig.bunpouDiscussion` | [Question comments](question-comment.md#feature-flag) | `/bunpou/discussion/*`; Catatanku dan Diskusi di halaman pola tidak dirender. Ikut mati bila `AppConfig.bunpou` mati |
| `AppConfig.practice` | [Latihan cepat](practice.md#feature-flag) | `/exercises/*` |
| `AppConfig.testPackage` | [Paket tes](test-package.md#feature-flag), [Exam](exam.md#feature-flag), [Result](result.md#feature-flag) | `/test-package/*`, `/exam/*`, `/result/*` |
| `AppConfig.history` | [History](history.md#feature-flag) | `/history` |
| `AppConfig.progress` | [Progress](progress.md#feature-flag) | `/progress` |
| `AppConfig.analytics` | [Analytics](analytics.md#feature-flag) | `/analytics` |
| `AppConfig.article` | [Article](article.md#feature-flag) | `/article/*` |
| `AppConfig.questionComment` | [Question comments](question-comment.md#feature-flag) | Tidak ada route; section catatan dan action-nya dinonaktifkan |
| `AppConfig.questionDiscussion` | [Question comments](question-comment.md#feature-flag) | `/discussion/*`; tombol diskusi, bagikan, dan balas tidak dirender |
| `AppConfig.report` | [Report](report.md#feature-flag) | `/report`; seluruh tombol "Laporkan" tidak dirender. `/admin/report` tetap hidup |
| `AppConfig.conversation` | [Conversation](conversation-speaking.md#feature-flag) | `/conversation/*`, `/api/conversation/*` |
| `AppConfig.speaking` | [Speaking](conversation-speaking.md#feature-flag) | `/speaking/*` |
| `AppConfig.publicProfile` | [Komunitas](community.md#feature-flag) | `/u/*`; section "Profil publik" di `/profile/privacy`, field bio/target level, banner dashboard, dan tautan nama di diskusi tidak dirender |
| `AppConfig.community` | [Komunitas](community.md#feature-flag) | `/community/*`, `/post/*`, `/u/*/posts`; menu Komunitas, bagian Postingan di profil, dan action postingan/like/komentar postingan tidak dirender atau ditolak. Ikut mati bila `AppConfig.publicProfile` mati |
| `AppConfig.follow` | [Komunitas](community.md#feature-flag) | `/u/*/followers`, `/u/*/following`, `/profile/follow-requests`; tombol follow dan badge permintaan tidak dirender. Ikut mati bila `AppConfig.publicProfile` mati |
| `AppConfig.kanaWordRace` | [Kana Word Race](kana-word-race.md) | `/mini-games/kana-word-race/*`; default false, mewajibkan `AppConfig.miniGames`; action/socket ikut dijaga |
| `AppConfig.onigiriKitchen` | [Onigiri Kitchen](onigiri-kitchen.md) | `/mini-games/onigiri-kitchen`; default false, mewajibkan `AppConfig.miniGames`; katalog dan metadata publik ikut flag |

Aturan umum:

- Route dijaga oleh `layout.tsx` di segmen modul yang memanggil `notFound()`; conversation dan
  speaking memakai guard di tiap page. `src/proxy.ts` tidak memeriksa flag.
- Menu, CTA, kartu shortcut, statistik, section analytics, sitemap, dan robots tidak dirender
  untuk modul yang mati — bukan sekadar disembunyikan dengan CSS. Rincian per halaman ada di
  [Public shell](public-shell.md#feature-flag), [Dashboard](dashboard.md#feature-flag), dan
  [Profile](profile.md#feature-flag).
- Flag tidak saling mewajibkan; halaman yang menautkan modul lain menyembunyikan link tersebut.
  Dua ketergantungan: `AppConfig.speaking` ikut mati bila conversation mati, dan
  `AppConfig.questionDiscussion` ikut mati bila question comment mati. `AppConfig.report` berdiri
  sendiri, dan mematikannya tidak ikut mematikan antrean admin-nya — lihat
  [Report](report.md#feature-flag).
- Data milik modul yang mati tidak dihapus.
- Conversation, question comment, report, dan Kotoba Clash memeriksa flag di sisi server action/API;
  action laporan juga memeriksa `AppConfig.flashcard` untuk laporan kartu. Server Action modul lain
  belum dijaga, sehingga tab lama yang masih terbuka tetap dapat memanggilnya.
- Auth, dashboard, profile, dan shared utilities tidak punya flag. Admin juga tidak: aksesnya
  ditentukan role, dan mematikannya lewat flag akan mengunci operator dari alat pemulihannya.

## Snapshot Data Development

Snapshot ini bersifat lokal dan dapat berubah setelah seed/import berikutnya.

| Data | Kondisi saat audit |
|---|---|
| Fixture paket tes | 48 file valid, 4.825 soal: N1 13, N2 14, N3 8, N4 8, N5 5. |
| Database paket tes | 48 paket, 4.825 soal: N1 13, N2 14, N3 8, N4 8, N5 5. |
| Pembahasan soal | 3.408 dari 4.825 soal database memiliki `explanation`. |
| Media bank soal | 227 context audio, 1 context image, 144 question image, 68 answer image, dan 0 question audio; seluruh 440 URL memakai CDN R2. |
| Flashcard | Dirombak 1 Oktober 2026. Fixture daftar kata berisi 6.697 kata, isi kartunya belum digenerate; database masih memakai tabel lama sampai migration `20261001120000_flashcard_vocab_catalog` diterapkan. |
| Artikel | 6 artikel published, 16 tag, 1 featured, dan 2 interaction row. |
| Aktivitas user | 1 user; belum ada attempt, practice session, flashcard review, atau question comment. Hanya ada 2 kana progress dan 2 article interaction, sehingga banyak halaman masih berada pada empty state saat audit. |

## Definisi Status

- **Selesai**: alur utama tersedia dan memakai data nyata/tersimpan sesuai scope sekarang.
- **Fungsional dengan gap**: alur utama bisa dipakai, tetapi masih ada keterbatasan produk, data, atau hardening yang perlu ditutup.
- **Preview saja**: hanya representasi UI/marketing; belum ada implementasi fitur end-to-end.
- **Fixture**: data statis yang disengaja sebagai content source, bukan state palsu untuk mensimulasikan hasil user.
- **Rancangan**: aturan dan tahapan terdokumentasi; belum berarti route, flag, schema atau fitur tersedia.

## Catatan Verifikasi

- Test suite: 197 unit test pada 11 file (`npm run test`, vitest, 1 Oktober 2026), mayoritas flashcard — scheduler, antrean, pipeline seed (normalisasi Anki, validator isi kartu AI), pengaturan, dan statistik. Exam dan result belum punya test.
- `npm run build` lulus.
- `npm run lint` lulus dengan `--max-warnings=0` (diverifikasi ulang 26 September 2026; error `no-explicit-any` pada guest exam yang tercatat saat audit awal sudah tidak ada).
- `npm run seed:test-package:check` lulus untuk seluruh 50 fixture.
- Audit mengandalkan pembacaan kode, validasi fixture, lint, build, dan query read-only ke database development.
- Checklist manual end-to-end dan audit kebocoran answer key masih tercatat belum selesai di `docs/plan.md`.
