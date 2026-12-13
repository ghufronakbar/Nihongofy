# Project Overview

Platform web multi-user untuk belajar dan latihan mock test JLPT menggunakan bank soal tahun-tahun sebelumnya.
Stack: Next.js (App Router) + Prisma + PostgreSQL (Supabase).

Rules terkait: `database.md` (schema, markup teks, aturan query).

## Mini Games

**Production aktif atas persetujuan user; UAT awal lulus (17 Oktober 2026).** Halaman publik
`/mini-games` menjadi katalog untuk beberapa game. Game pertama **Kotoba Clash** berada di
`/mini-games/kotoba-clash`: battle kuis JLPT teks untuk 2-20 pemain, host login, peserta boleh guest,
invitation link, dan WebSocket sendiri dengan target Vercel/Upstash/Supabase free tier.
Choukai ditunda. Lobby, runner, spectator, hasil, rematch dan cleanup sudah dibuat; pemeriksaan
repository/socket serta visual landing lulus lokal. Kedua flag default mati di kode; user
menyetujui aktivasi production sebelum UAT/budget lengkap. Migration fondasi terkonfirmasi applied
melalui pemeriksaan Supabase read-only. UAT awal user membuktikan satu match N5/5 soal, 2 pemain
dan late spectator, dengan hasil sesuai ledger. Reconnect >5 menit, rematch, 10/15/20 soal,
mobile/20 pemain dan budget masih tersisa. Bukti terbaru: [UAT production](verification/mini-games-kotoba-clash-uat.md).
Rujukan: [hub](module/mini-games.md), [game](module/kotoba-clash.md),
[plan](plan/mini-games-kotoba-clash.md), [UAT](verification/mini-games-kotoba-clash-uat.md), dan
[laporan fase A](verification/kotoba-clash-phase-a.md), dan [fondasi B](verification/kotoba-clash-phase-b.md).

**Implementasi 18 Oktober 2026:** [Kana Word Race](module/kana-word-race.md), latihan solo
atau game room 2-20 pemain, tebak kana 3-7 karakter dengan enam tebakan, timer, keyboard virtual/romaji dan
papan privat. Kamus turunan flashcard memuat 5.623 tebakan/94 target dalam release immutable.
Migration/seed, lifecycle akun, dan pengujian PostgreSQL/WebSocket/browser lokal tersedia.
Default-off; belum ada migration/deployment/aktivasi production untuk game ini.
[Plan](plan/mini-games-kana-word-race.md) dan [UAT](verification/kana-word-race-uat.md) mencatat
gate hosting, review konten manusia, perangkat dan budget yang masih terbuka.

**Implementasi 19 Oktober 2026:** [Onigiri Kitchen](module/onigiri-kitchen.md), game kafe
2.5D solo tanpa login dengan chef bergerak, tiga menu, pelanggan dan combo. Mode tanpa
batas waktu, quest dalam scene, upgrade, ekspansi teras, pelayan, layar penuh dan progres lokal. Artwork SVG orisinal; tidak menambah migration atau runtime server game.
Playable dan aktif pada preview lokal, default-off di kode; belum deployment production.
[Verifikasi](verification/onigiri-kitchen.md).

## Konsep Utama

- **Mock test**: mengerjakan satu paket penuh, dibagi per sesi (1/2/3) mengikuti sesi ujian JLPT asli.
- **Latihan per seksi**: mengerjakan satu seksi saja (mis. hanya dokkai). Di database ini adalah `Attempt` dengan `sectionScope` terisi.
- **Timer tidak disediakan sistem** — user memasang timer sendiri. Halaman detail paket menampilkan informasi waktu resmi per sesi JLPT sebagai acuan.
- Saat **mengerjakan** (exam dan Latihan Cepat): furigana dan comment TIDAK ditampilkan, termasuk furigana yang tercetak di soal asli. Furigana dibuang dari payload di server; data di database tetap lengkap. Saat **review/hasil**: furigana, kunci jawaban, explanation, dan comment ditampilkan.

## Routes

### Route group `(marketing)` - shell publik

| Route | Deskripsi |
|---|---|
| `/` | Home publik neo-brutalist dengan CTA kontekstual, kana/vocab/latihan cepat/mock JLPT aktif, conversation/speaking preview, dan featured article nyata. |
| `/kotoba` | Tebak Kotoba Minna no Nihongo Bab 1–50: pilih bab, tebak arti kata dari kana/kanji, lalu lihat rapor per bab. Tanpa login; `/kana/kotoba` dialihkan ke sini. |
| `/article` | Index artikel publik dengan featured story, pencarian, tag, kategori, dan terbit terbaru. |
| `/article/search` | Pencarian server-side berdasarkan query, kategori, multi-tag, sort, dan cursor pagination. |
| `/article/[slug]` | Detail artikel dengan body terstruktur, related article, save/favorite, dan share/copy fallback. |
| `/u/[username]` | Profil publik: identitas, statistik belajar, jejak belajar harian 12 bulan, streak, dan reputasi "Membantu". Akun private hanya menampilkan kartu identitas berlabel "Akun ini private". Lihat `docs/module/community.md`. |
| `/u/[username]/followers`, `/u/[username]/following` | Daftar follower dan akun yang diikuti, mengikuti aturan akses isi profil; tidak diindeks. |
| `/u/[username]/posts` | Semua postingan satu akun, mengikuti aturan akses isi profil; tidak diindeks. |
| `/community` | Feed global postingan dari akun public; dapat dibaca guest dan diindeks. |
| `/mini-games` | Katalog game publik; mengikuti flag hub. |
| `/mini-games/kotoba-clash` | Aturan, Buat Room untuk akun, dan form kode untuk akun/guest. |
| `/mini-games/kotoba-clash/room/[code]` | Join, lobby, runner, spectator dan rematch; membership terverifikasi, noindex. |
| `/mini-games/kotoba-clash/room/[code]/results/[matchId]` | Hasil/review match selesai dalam retensi; membership terverifikasi, noindex. |
| `/community/following` | Postingan sendiri dan akun yang diikuti, termasuk akun private yang menyetujui; tidak diindeks. |
| `/post/[id]` | Permalink postingan beserta like dan thread komentar. Postingan akun private hanya untuk pemilik dan follower yang disetujui. |

### Route group `(auth)` - layout auth

| Route | Deskripsi |
|---|---|
| `/login` | Login utama memakai email. Username tetap diterima untuk akun legacy. Mendukung query `next` yang divalidasi sebagai path internal. |
| `/register` | Registrasi publik dengan display name, email, password, dan konfirmasi password. Akun harus memverifikasi email sebelum session dibuat. |
| `/verify-email` | Status verifikasi dan resend dengan countdown cooldown dari Redis. |
| `/verify-email/[token]` | CTA konfirmasi token sekali pakai; GET tidak mengonsumsi token. |
| `/forget-password` | Request reset password dengan respons generik dan rate limit. |
| `/forget-password/[token]` | Form password baru untuk token reset yang masih aktif. |

`/first-time-setup` sudah dihapus. URL lama diarahkan permanen ke `/register` agar bookmark lama tidak menjadi dead end.

### Auth multi-user

- Email user baru dinormalisasi ke lowercase dan dijaga unique oleh database.
- `username` nullable dan hanya menjadi compatibility bridge untuk akun legacy.
- Password di-hash dengan bcrypt cost 12.
- Login/register memiliki rate limit identifier dan IP dengan bucket hash.
- Nilai `next` hanya menerima internal relative path untuk mencegah open redirect.
- Tabel aplikasi tidak dapat diakses langsung oleh role Supabase Data API; RLS aktif sebagai defense in depth.

### Route group `(dashboard)` — layout dashboard dengan sidebar

Mencakup juga `/exam` dan `/result` (awalnya direncanakan tanpa sidebar untuk mode fokus, tapi diubah supaya user tetap bisa navigasi lewat sidebar saat mengerjakan/review).

| Route | Deskripsi |
|---|---|
| `/dashboard` | Ringkasan singkat (attempt terakhir, statistik ringkas) dan CTA ke test package. |
| `/kana/hiragana` | Grid hiragana interaktif dengan pencarian, filter grup, romaji, variasi dakuten/handakuten, TTS fallback, dan review per akun. |
| `/kana/katakana` | Grid katakana dengan flow dan persistence review yang sama seperti hiragana. |
| `/vocab` | Daftar deck vocabulary terbit beserta jumlah kartu baru dan jatuh tempo milik user. |
| `/vocab/[deckSlug]` | Browse previous/next atau review SRS `Again`, `Hard`, `Good`, `Easy`; queue memakai due date, batas harian, dan preference scheduler milik user. |
| `/exercises` | Configurator latihan cepat berdasarkan level, section, mondai type, dan jumlah soal yang tersedia pada bank existing. |
| `/exercises/[sessionId]` | Runner satu soal per langkah dengan feedback langsung, persistence database, previous/next, restart, dan ringkasan. |
| `/analytics` | Rapor hasil belajar: tren dan kelemahan attempt `COMPLETED`, ditambah akurasi `PracticeSession.COMPLETED` pada panel terpisah tanpa proyeksi skor mock. |
| `/test-package` | Daftar paket tes, dikelompokkan per level: N1 [paket-paket N1], N2 [paket-paket N2], dst. |
| `/test-package/[id]` | Overview satu paket: berapa kali dikerjakan + hasilnya, informasi waktu resmi per sesi JLPT (acuan timer manual), tombol mulai **mock test** (full) atau **latihan per seksi** (pilih section, mis. choukai/dokkai saja). Menekan tombol = membuat `Attempt` baru lalu redirect ke `/exam/...`. |
| `/test-package/[id]/questions` | Mode baca: melihat semua soal paket secara langsung, furigana tampil, comment tampil. Bukan mode pengerjaan. |
| `/history` | Daftar semua attempt milik user lintas paket (bukan cuma satu paket seperti di `/test-package/[id]`), dengan link ke `/result/[attemptId]` & `/result/[attemptId]/detail` untuk yang `COMPLETED`. Entry point utama untuk lihat attempt lama. |
| `/profile` | Overview akun dengan statistik kana, vocabulary, latihan cepat, dan mock exam dari data user nyata. |
| `/profile/info` | Edit display name, normalized email, dan avatar R2; username legacy tampil read-only. |
| `/profile/security` | Ganti password, daftar perangkat aktif, revoke session, dan logout perangkat lain. |
| `/profile/follow-requests` | Setujui atau tolak permintaan follow masuk ke akun private. |
| `/flashcard/settings` | Pengaturan flashcard per user: ukuran teks kartu, furigana sisi belakang, batas harian, learning/relearning steps, urutan tampil, dan FSRS, masing-masing dengan reset ke nilai bawaan. |
| `/profile/auth` | Redirect kompatibilitas menuju `/profile/security`. |

### Pengerjaan

| Route | Deskripsi |
|---|---|
| `/exam/[attemptId]/[session]` | Halaman pengerjaan. Satu route untuk dua mode, dibedakan dari `Attempt.sectionScope`: **mock test** (`sectionScope = null`) → soal full paket, `[session]` mengikuti sesi paket (1/2/3); **latihan per seksi** (`sectionScope` terisi) → hanya soal section tersebut, `[session]` selalu `1`. |

Aturan halaman exam:

- Navigasi nomor soal memakai query param `?questionNumber=1` dikombinasikan dengan global state. Wajib ada fallback jika query param diubah manual/iseng (angka di luar range, bukan angka → fallback ke soal pertama yang belum dijawab atau soal 1).
- Jawaban dan flag disimpan di global state dahulu; commit ke DB (upsert `AttemptAnswer`) hanya saat submit per sesi.
- Furigana dan comment tidak dirender (furigana dibuang di server lewat `withoutFurigana`). Kunci jawaban dan explanation tidak boleh terkirim ke client (lihat `database.md`).
- Guard: attempt yang sudah `COMPLETED` tidak boleh dibuka di route ini → redirect ke `/result/[attemptId]`.

### Hasil

| Route | Deskripsi |
|---|---|
| `/result/[attemptId]` | Summary attempt: nilai, total benar, total salah, total tidak dijawab, total flag, dst. |
| `/result/[attemptId]/detail` | Review keseluruhan: soal + jawaban user + kunci jawaban + explanation, furigana tampil, comment tampil. Di halaman ini user bisa menambahkan comment baru per soal. |

## Catatan Teknis

- Semua route `(dashboard)` (termasuk `/exam` dan `/result`) memerlukan session; tanpa session redirect ke `/login?next=<path>`.
- Global state jawaban exam sebaiknya di-persist (mis. sessionStorage/localStorage) agar refresh halaman tidak menghilangkan jawaban yang belum disubmit.
- Submit sesi bersifat final untuk sesi tersebut — setelah submit, sesi tidak bisa dikerjakan ulang di attempt yang sama. Attempt menjadi `COMPLETED` setelah sesi terakhir disubmit.
- Konten kana memakai fixture terkurasi dengan stable key. Hanya aktivitas per-user yang disimpan di `KanaProgress`.
- Kosakata flashcard adalah katalog bawaan (`FlashcardVocab`) yang digenerate AI; deck bawaan dibentuk dari tag, sehingga satu kata bisa muncul di beberapa deck dengan satu kartu dan satu progres per user (`FlashcardCard`).
- Penjadwalan flashcard memakai FSRS-6 dengan antrean scheduler v3 Anki. Kartu milik satu deck (kata yang ada di dua deck adalah dua kartu), dan pengaturan penjadwalan serta batas harian disimpan per deck (`FlashcardDeckSubscription.config`); tampilan kartu per user (`FlashcardCollection`). Semua pengaturan selalu dibaca lewat Zod. Rincian: `docs/module/flashcard.md`.
- Profile overview dicache per user dan diinvalidasi saat progress kana, vocabulary, practice, atau mock exam berubah.
- Latihan cepat membuat assignment `PracticeAnswer` di awal session. Refresh melanjutkan soal pertama yang belum dijawab.
- Feedback practice hanya membuka kunci dan explanation soal yang sudah disubmit. Seluruh soal lain tetap tidak membawa answer key ke client.
- Analytics latihan cepat tampil sebagai akurasi terpisah dan tidak memakai proyeksi skor resmi/mock JLPT.
- Artikel published dicache global, sedangkan save/favorite/last-view tetap query per-session tanpa
  cache lintas user.
- Body artikel memakai JSON tervalidasi dan tidak pernah dirender sebagai HTML mentah.
- Metadata artikel mencakup canonical, Open Graph, Twitter card, generated cover, sitemap, dan robots.
- Seluruh metadata halaman dirakit lewat `pageMetadata()`/`privateMetadata()` di `src/lib/seo.ts`.
  Jangan menulis objek `openGraph` atau `alternates.canonical` langsung di halaman: merge metadata
  Next bersifat shallow (objek `openGraph` halaman menimpa milik root, termasuk gambarnya) sementara
  field yang tidak disetel justru diwarisi — canonical di root akan menempel ke semua halaman.
- Structured data schema.org dibangun di `src/lib/json-ld.ts` dan disuntikkan lewat komponen
  `JsonLd`. Root memasang `EducationalOrganization` + `WebSite`; halaman detail menambah
  `BlogPosting`, `Quiz`, `LearningResource`, atau `BreadcrumbList`.
- Gambar preview dihasilkan `next/og`, bukan file statis: kartu situs di root (`opengraph-image` +
  `twitter-image`), cover per artikel, kartu per paket ujian, dan ikon PNG manifest di
  `/app-icon/[variant]`. Segmen yang menulis metadata sendiri tidak mewarisi gambar dari induknya,
  jadi tiap segmen yang butuh kartu khusus wajib punya `opengraph-image.tsx` sendiri.
- `APP_URL` menentukan origin canonical, sitemap, robots, dan link email auth; nilainya harus URL
  absolut untuk environment aktif.
