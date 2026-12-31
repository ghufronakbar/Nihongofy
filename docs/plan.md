# Development Plan — JLPT Exam Platform

Rujukan: `project-overview.md` (routes & flow), `project-rules.md` (arsitektur/konvensi), `database.md` (schema & aturan data).

Checklist ini dikerjakan berurutan per fase (fase belakang bergantung pada fase depan). Centang `[x]` saat selesai & terverifikasi (bukan sekadar ditulis).

Rencana fitur tambahan **16 Oktober 2026**: [Mini Games dan Kotoba Clash](plan/mini-games-kotoba-clash.md).
Dokumen [hub](module/mini-games.md), [aturan game](module/kotoba-clash.md), dan
[UAT](verification/mini-games-kotoba-clash-uat.md) tersedia. Pembaruan 17 Oktober: production
diaktifkan user dan UAT awal lulus; cakupan UAT lengkap/budget masih terbuka pada dokumen tersebut.

Game kedua **18 Oktober 2026**: [Kana Word Race](plan/mini-games-kana-word-race.md) telah
diimplementasikan, default-off. Room 2-20 pemain, 3-7 kana, enam tebakan, papan privat,
keyboard/romaji, kamus immutable dan lifecycle akun sudah tersedia. Migration dan tes lokal
tersedia; production belum berubah. [Modul](module/kana-word-race.md) menyimpan aturan final,
[UAT](verification/kana-word-race-uat.md) memisahkan bukti lokal dan gate production.

Kamus seleksi **18 Oktober 2026**: [rencana](plan/dictionary-popup.md) telah diimplementasikan
dengan JMdict English penuh, popup/drawer dan gate reveal di tahap 1–3, default-off.
[Modul](module/dictionary.md), [UAT/evidence](verification/dictionary-popup-uat.md), dan
[runbook update](operations/dictionary.md) memisahkan hasil lokal dari gate aktivasi publik.

> Catatan 26 Agustus 2026: bagian auth awal di bawah adalah catatan implementasi historis. Model one-time setup telah dihentikan. Status dan rencana aktif ada di `plan/redesign-and-feature.md` serta `plan/phase-1-foundation.md`.

## Fase 0 — Setup & Konfigurasi Dasar

- [x] Init Next.js (App Router) — `create-next-app`
- [x] Setup Tailwind v4 + shadcn/ui (`components.json`, komponen dasar sudah ter-generate di `src/components/ui`)
- [x] Prisma schema awal lengkap (`User`, `TestPackage`, `TestPackageItem`, `QuestionContext`, `Question`, `QuestionChoice`, `QuestionComment`, `Attempt`, `AttemptAnswer`)
- [x] Migration awal dijalankan (`prisma/migrations/20260714151325`, `20260714154804`)
- [x] Install dependency inti: `bcryptjs`, `@types/bcryptjs`, `jose`, `zod`, `react-hook-form`, `@hookform/resolvers`
- [x] Tambah `SESSION_SECRET` ke `.env` (dan `.env.example`)
- [x] Kredensial Cloudinary sudah ada di `.env` (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`)
- [x] `src/constants/index.ts` — validasi env vars pakai `zod` (fail fast jika ada yang hilang), export constants
- [x] `src/constants/cache-key.ts` — daftar cache key/tag terpusat untuk `unstable_cache`/`revalidateTag`
- [x] `src/lib/prisma.ts` — Prisma Client singleton (guard hot-reload dev)

## Fase 1 - Autentikasi & Session (historis, telah digantikan)

- [x] `src/lib/auth.ts` — `createSession()`, `getSession()` (cached per request), `destroySession()` (JWT `jose` HS256, cookie `session` httpOnly+secure+sameSite=lax, expiry 7 hari)
- [x] `src/proxy.ts` — guard semua route kecuali `/`, `/first-time-setup`, `/login`; redirect ke `/login` jika tidak ada session. **Catatan breaking change:** di versi Next.js ini `middleware.ts` dideprecate → jadi `proxy.ts` (fungsi `proxy`), lihat `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md`
- [x] `src/features/auth/schemas.ts` — zod schema `RegisterSchema` (+ confirm password) & `LoginSchema`
- [x] Server action `registerAction` (first-time-setup): guard `count(User) === 0`, hash bcrypt cost 12, buat session
- [x] Server action `loginAction`: `bcrypt.compare`, pesan error generik ("Username atau password salah."), buat session
- [x] Server action `logoutAction`: `destroySession()`
- [x] `npm run build` sukses, `src/proxy.ts` terdeteksi sebagai "ƒ Proxy (Middleware)"

## Fase 2 - Route Group `(auth)` (historis, telah digantikan)

- [x] Layout `(auth)` — `src/app/(auth)/layout.tsx`, container center tanpa sidebar
- [x] `/` — redirect logic: `count(User) === 0` → `/first-time-setup`; ada user tanpa session → `/login`; ada session → `/dashboard`
- [x] `/first-time-setup` — form registrasi (`RegisterForm`, react-hook-form + zodResolver), guard tertutup jika `count(User) > 0`
- [x] `/login` — form login (`LoginForm`), redirect ke `/dashboard` jika sudah ada session
- [x] **Bug ditemukan & diperbaiki**: Next.js men-static-kan `/` dan `/first-time-setup` karena tidak ada Request-time API yang terdeteksi di jalur eksekusi build — guard `count(User)` jadi ter-cache basi (celah keamanan: form registrasi tetap tampil ke publik setelah user pertama ada). Fix: `export const dynamic = "force-dynamic"` di kedua halaman. Diverifikasi via `npm run build` (kolom route berubah dari `○` ke `ƒ`).
- [x] shadcn versi ini tidak punya `Form` wrapper klasik (registry `form.json` kosong) — dipakai komponen `Field`/`FieldLabel`/`FieldError`/`FieldGroup` (`src/components/ui/field.tsx`) dikombinasikan manual dengan `react-hook-form`'s `register()` + `zodResolver`, bukan `useActionState`
- [x] Verifikasi: `npm run build` sukses, halaman ter-render dengan field form yang benar (dicek via curl), tidak ada error di log dev server. Testing interaktif submit form diserahkan ke user (manual di browser)

## Fase 3 — Route Group `(dashboard)` — Shell

- [x] Layout `(dashboard)` — `src/app/(dashboard)/layout.tsx`, pakai `SidebarProvider`/`SidebarInset`/`AppSidebar` (`components/ui/sidebar.tsx`), nav: Dashboard/Test Package/Analytics + tombol Keluar (`logoutAction`)
- [x] Guard session di layout (selain proxy): `getSession()` + cek user masih ada di DB, redirect `/login` jika tidak valid
- [x] `/dashboard` — `src/features/dashboard/actions.ts` (`getDashboardSummary`, di-cache per user via `unstable_cache` + `CACHE_TAGS.dashboardSummary`), tampilkan total attempt selesai + attempt terakhir + CTA ke `/test-package`
- [x] Verifikasi: `npm run build` sukses (`/dashboard` = `ƒ` dynamic), guard tanpa cookie redirect ke `/login` (dicek via curl), user konfirmasi `/dashboard` render `200` tanpa error di log dev server

## Fase 4 — Test Package

- [x] Server action `get`: `getTestPackages` (list, grouped di layer page pakai `JLPT_LEVEL_ORDER`), `getTestPackageDetail` (paket + testPackageItems + riwayat attempt user), `getTestPackageQuestions` (dump lengkap untuk mode baca) — `src/features/test-package/actions.ts`
- [x] `/test-package` — daftar paket dikelompokkan per level (N1 → N5, urutan eksplisit karena Postgres enum order beda dari yang diinginkan)
- [x] Komponen shared render markup teks Jepang: `src/lib/japanese-markup.ts` (parser rekursif, dukung nesting furigana-dalam-underline) + `src/components/japanese-text.tsx` (`<JapaneseText>`; prop `hideFuriganaInUnderline` dihapus 6 Oktober 2026, furigana mode kerja kini dibuang di server)
- [x] `/test-package/[id]` — overview paket, waktu resmi JLPT per sesi (`src/constants/jlpt.ts`, sumber [jlpt.jp](https://www.jlpt.jp/e/guideline/testsections.html)), riwayat attempt + link hasil, tombol mulai mock test / latihan per seksi (`StartAttemptActions`)
- [x] Server action `mutate`: `createAttemptAction` (mock test `sectionScope=null` atau per-section) → redirect ke `/exam/[attemptId]/1`
- [x] `/test-package/[id]/questions` — mode baca: furigana, kunci jawaban (choice benar di-highlight), explanation, dan comment semua tampil (bukan mode pengerjaan jadi tidak kena guard data-leak `/exam`); grouping `QuestionContext` supaya bacaan bersama tidak diulang render per soal
- [x] Verifikasi: `npm run build` sukses (semua route baru `ƒ` dynamic), `npm run lint` bersih untuk kode baru (2 error lint yang ada murni di file boilerplate shadcn, tidak terkait Fase 4)

## Fase 5 — Exam Flow

- [x] `src/features/exam/schemas.ts` — `ExamAnswerSchema` + `SubmitExamSessionSchema` (per soal: `questionId`, `selectedAnswer` 1–4|null, `flagged`)
- [x] Exam context (`src/features/exam/components/exam-provider.tsx`) — state jawaban+flag per soal (keyed by `questionId`), persist ke `sessionStorage` (key `exam-state-{attemptId}-{session}`), hidrasi via `useLayoutEffect` sebelum paint
- [x] Server action `get` (`getExamQuestions`): exclude `questionAnswer` & `explanation` total (tidak di-select sama sekali, bukan cuma disembunyikan di UI), exclude `questionComments`, filter by `sectionScope` (latihan per seksi = gabungkan semua `TestPackageItem` section itu lintas `session` asli, jadi virtual "sesi 1" tunggal — sesuai `project-overview.md`), urutan `session → order → Question.order`
- [x] `/exam/[attemptId]/[session]` — halaman pengerjaan; navigasi via `?questionNumber=` + fallback (soal pertama yang belum dijawab, atau soal 1) kalau query param invalid/di luar range; furigana disembunyikan penuh (mode kerja) + aturan khusus `MOJI_GOI_READ_KANJI` (furigana dalam underline selalu disembunyikan)
- [x] Guard: attempt `COMPLETED` → redirect ke `/result/[attemptId]`; kepemilikan attempt divalidasi (`attempt.userId === session.userId`) di get & submit action
- [x] Server action submit sesi (`submitExamSessionAction`) — upsert `AttemptAnswer`, `isCorrect` dihitung ulang server-side dari kunci jawaban asli (tidak percaya client), `Attempt.status = COMPLETED` + `finishedAt` kalau sesi terakhir (section-scoped selalu langsung final di sesi 1), redirect ke sesi berikutnya atau `/result/[attemptId]`
- [x] **Breaking change lain ketemu**: `revalidateTag(tag)` 1-argumen sudah deprecated di versi ini — sekarang butuh `revalidateTag(tag, profile)`, atau pakai `updateTag(tag)` (khusus Server Action, cocok untuk read-your-own-writes) — dipakai untuk invalidasi cache dashboard setelah attempt selesai. Lihat `node_modules/next/dist/docs/.../updateTag.md`
- [x] Verifikasi: `npm run build` sukses (`/exam/[attemptId]/[session]` = `ƒ`), `npm run lint` bersih (1 error `react-hooks/set-state-in-effect` di-suppress sengaja untuk hidrasi `sessionStorage` — pola yang secara struktural butuh effect, bukan bug), guard tanpa cookie redirect ke `/login`

## Fase 5.1 — Demo Seed Script (untuk bantu testing Fase 5–7)

Bukan bagian dari bank soal produksi (itu tetap di Fase 8) — ini cuma jalan pintas dev-only supaya ada data `Attempt`-able saat testing Exam Flow, Result, dan Analytics, tanpa nunggu tooling import asli selesai.

- [x] `prisma/seed-demo-test-package.mjs` — script CLI melalui `npm run seed:demo-test-package`
- [x] Idempotent: cek `TestPackage` dengan `name` unik penanda `"DEMO - Seed Testing"` via `findFirst` — kalau sudah ada, skip seeding; kalau belum, baru seed
- [x] Seed: 1 `TestPackage` (N5), 4 `TestPackageItem` lintas section (`MOJI_GOI_READ_KANJI`, `MOJI_GOI_CONTEXT` di sesi 1; `BUNPOU_GRAMMAR`, `DOKKAI_SHORT_TEXT` di sesi 2 — CHOUKAI di-skip, butuh asset audio), tiap item 2 `Question` + 4 `QuestionChoice`, `questionAnswer` terisi benar
- [x] 2 soal pertama pakai markup furigana `{漢字|かんじ}` dalam underline `__teks__` (menguji aturan sembunyi-furigana `MOJI_GOI_READ_KANJI`)
- [x] 1 `QuestionContext` (bacaan) dipakai bersama oleh 2 soal `DOKKAI_SHORT_TEXT`
- [x] Log terminal ringkas menampilkan status `seeded` atau `skipped` beserta `testPackageId`
- [x] Seed tidak lagi diekspos sebagai endpoint aplikasi dan tidak perlu pengecualian auth di `src/proxy.ts`
- [x] Verifikasi: script bersifat idempotent; isi data sesuai rencana (8 soal, 4 mondai, furigana/underline & context bacaan bersama)

## Fase 6 — Hasil & Review

- [x] Server action `get` summary (`getAttemptSummary`, di-cache per attempt via `CACHE_TAGS.attemptSummary`): skor %, total benar/salah/tidak dijawab/flag, durasi. Guard: attempt bukan milik user → `notFound()`; belum `COMPLETED` → redirect balik ke `/test-package/[id]`
- [x] `/result/[attemptId]` — tampilkan summary + link ke review lengkap
- [x] Server action `get` detail (`getAttemptDetail`, tidak di-cache karena termasuk comment yang harus read-your-own-writes): kunci jawaban, explanation, comment, plus jawaban user & `isCorrect` per soal (join `attemptAnswers` di-filter by `attemptId`)
- [x] `/result/[attemptId]/detail` — soal + jawaban user (badge benar/salah/tidak dijawab, pilihan user & kunci di-highlight beda warna) + explanation + comment, furigana tampil (termasuk aturan `MOJI_GOI_READ_KANJI`)
- [x] Server action `mutate`: `addQuestionCommentAction` — tambah `QuestionComment`, invalidasi cache `testPackageQuestions` (mode baca) via `updateTag` supaya comment baru ikut muncul di sana juga; halaman detail sendiri langsung fresh (`router.refresh()`) karena tidak di-cache
- [x] Verifikasi: `npm run build` sukses (`/result/[attemptId]`, `/result/[attemptId]/detail` = `ƒ`), `npm run lint` bersih (1 warning unused import dibersihkan)

## Fase 7 — Analytics

- [x] Server action `getAnalytics` (di-cache per user via `CACHE_TAGS.analytics`): tren skor per attempt, kelemahan per `mondaiType` & per `section` — agregasi manual di JS (bukan Prisma `groupBy`, karena `mondaiType`/`section` dua relasi jauh dari `AttemptAnswer`), filter `Attempt.status = COMPLETED` (otomatis exclude `ABANDONED` & `IN_PROGRESS`)
- [x] Cache analytics diinvalidasi (`updateTag`) bareng dashboard summary saat attempt selesai di `submitExamSessionAction`
- [x] `/analytics` — chart pakai `recharts` (dibungkus `components/ui/chart.tsx`): line chart tren skor, bar chart horizontal kelemahan per mondai & per section. **Cek dulu skill dataviz** sebelum nulis chart — ternyata tema project ini monokrom murni (`--chart-1..5` semua abu-abu, cuma `--destructive` berwarna), jadi dipakai satu hue netral untuk magnitude (bukan palet kategorikal baru → validator palet tidak perlu dijalankan), dan `--destructive` dipakai spesifik sebagai status-flag bar di bawah 60% akurasi (bukan identitas seri)
- [x] Verifikasi: `npm run build` sukses (`/analytics` = `ƒ`), `npm run lint` bersih, guard tanpa cookie redirect ke `/login`

## Fase 7.1 — Sidebar untuk Exam/Result + Halaman History

Perubahan dari feedback user setelah testing: `/exam` dan `/result` awalnya sengaja tanpa sidebar (mode fokus), tapi user ingin tetap ada sidebar di situ. Juga belum ada entry point untuk lihat attempt lama selain lewat halaman per-paket — perlu halaman `/history` lintas paket.

- [x] Pindahkan `/exam/[attemptId]/[session]` ke dalam route group `(dashboard)` supaya dapat sidebar & guard dari layout situ — hapus `src/app/exam/layout.tsx` (guard terpisah jadi redundan)
- [x] Pindahkan `/result/[attemptId]` & `/result/[attemptId]/detail` ke dalam route group `(dashboard)` — ganti `src/app/result/layout.tsx` jadi nested layout ringan (cuma wrapper max-width, sidebar & guard sudah dari parent)
- [x] Hilangkan padding dobel di `ExamRunner` (parent layout `(dashboard)` sekarang sudah kasih `p-4`)
- [x] `src/features/history/actions.ts` — `getAttemptHistory()`: semua attempt milik user lintas paket, terbaru dulu
- [x] `/history` — daftar semua attempt (nama paket, level, mode mock/seksi, status, tanggal), tombol "Lihat Hasil"/"Review" ke `/result/[attemptId]` & `/result/[attemptId]/detail` untuk yang `COMPLETED`
- [x] Tambah menu "History" di `AppSidebar`
- [x] Update `docs/project-overview.md` — route table: `/exam` & `/result` dicatat sebagai bagian dari group `(dashboard)`, tambah baris `/history`
- [x] Verifikasi: `npm run build` sukses (semua route lama tetap resolve ke URL yang sama, `/history` baru muncul), `npm run lint` bersih

## Fase 8 — Bank Soal (Data)

Bank soal asli/produksi (bukan data dummy testing — itu di [Fase 5.1](#fase-51--demo-seed-api-untuk-bantu-testing-fase-57)).

- [x] `prisma/seed-test-package.mjs` — script import melalui `npm run seed:test-package`; tidak diekspos sebagai endpoint aplikasi
- [x] **Satu file JSON = satu paket tes**, bukan satu `data.json` raksasa: setiap file di `src/test-package-data/*.json` (root langsung object `SeedTestPackage`, tanpa pembungkus array) di-scan otomatis pakai `fs.readdir` tiap eksekusi (bukan static import) — diubah dari desain awal (`data.json` tunggal) karena satu paket JLPT isinya bisa sangat panjang
- [x] Idempotent per `TestPackage.name` (field di dalam JSON, bukan nama file) — package lengkap di-skip, package parsial diblokir, dan replacement existing harus eksplisit serta ditolak jika sudah memiliki attempt
- [x] Resilient berlapis: seluruh fixture divalidasi sebelum write; setiap package diimpor atomik dalam satu transaksi; kegagalan context/item/question/choice me-rollback seluruh package; package existing yang parsial diblokir alih-alih di-skip; replacement eksplisit ditolak jika sudah memiliki attempt
- [x] `src/test-package-data/types.ts` — kontrak TypeScript (`SeedTestPackage`/`SeedTestPackageItem`/`SeedQuestion`/`SeedQuestionChoice`/`SeedQuestionContext`)
- [x] `docs/seed.md` — dokumentasi lengkap kontrak JSON untuk konteks tool/AI scraping eksternal: konvensi satu-file-satu-paket & penamaan file, field-by-field, daftar nilai enum (`jlptLevel`/`section`/`mondaiType`), **aturan penomoran `session` per level** (N1/N2 = 2 sesi, N3-N5 = 3 sesi — beda pembagian section per sesi), rekap markup teks, validasi umum, contoh JSON lengkap
- [x] Logging aktif (`[seed:test-package] CREATE/REPLACE/SKIP/ERROR/DONE ...`) — tampil di terminal bersama ringkasan terstruktur (`packagesSeeded`/`packagesReplaced`/`packagesSkipped`/`packagesBlocked`/`questionsSeeded`/`errors`)
- [x] Verifikasi: dites 2x — (1) payload single-file lama (1 paket, 2 mondai, 1 context, 1 soal `questionContextRef` sengaja rusak): seed 2/3 soal + 1 error tercatat rapi, run kedua skip; (2) setelah pindah ke struktur folder: file kosong (`n2-2019-12.json` milik user) ke-skip aman, file baru ke-seed, run kedua idempoten. Data test dibersihkan lagi dari DB & file temp dihapus tiap kali. `npm run build` & `npm run lint` bersih

## Fase 8.1 — Text Parser untuk Bacaan Panjang (Dokkai)

Ditemukan saat input data real (`n2-2017-07.json` dkk): bacaan dokkai panjang (memo, 注,
multi-paragraf, 2-teks 【A】/【B】, tabel info) tampil sebagai satu blok teks membingungkan karena
`JapaneseText` (Fase 4) belum pernah menangani line break / struktur dokumen. Desain lengkap &
analisis di [`docs/text-parser.md`](./text-parser.md).

- [x] `src/lib/japanese-document.ts` — `parseJapaneseDocument`: pecah `storyText` jadi
  `paragraph`/`table`/`section` block, di atas `parseJapaneseMarkup` yang sudah ada (tidak diubah)
- [x] `src/components/japanese-passage.tsx` — `JapanesePassage`, reuse inline renderer yang
  diekspor dari `japanese-text.tsx` (`renderInlineJapanese`) supaya tidak duplikasi logic
- [x] Ganti pemakaian `storyText` di exam runner, mode baca, result detail dari `JapaneseText` ke
  `JapanesePassage`. `JapaneseText` sendiri tidak berubah, tetap dipakai untuk teks 1-baris
- [x] `docs/seed.md` ditambah checklist QA underline + catatan typo key `questionContexts`
- [x] Bug ketemu & diperbaiki saat verifikasi: deteksi marker `【A】`/`【B】` awalnya gagal karena
  markernya nempel di chunk yang sama dengan paragraf pertama (dipisah 1 `\n`, bukan `\n\n`) —
  diganti ke deteksi prefix, divalidasi ulang dry-run ke data asli
- [x] Verifikasi: `npm run build` & `npm run lint` bersih; parser dites dry-run terhadap 6 context
  asli dari `n2-2017-07.json` (memo, 注, paragraf panjang, 2-section, tabel)
- [ ] **Belum dicek visual di browser** oleh model — tunggu user cek langsung setelah seed data

## Fase 8.2 — Bugfix Hydration + Comment CRUD, Upload Gambar, Navigasi Detail, Resume Attempt, Analytics per Attempt

Feedback dari testing manual user. Beberapa item independen, dikerjakan sekaligus:

### Bugfix: hydration error di `/result/[attemptId]`

- [x] **Root cause ketemu** (bukan soal tanggal/locale seperti dugaan awal): base-ui `Button` punya
  prop `nativeButton` yang default `true` — konflik kalau `render` diarahkan ke `<Link>` (jadi
  `<a>`, bukan `<button>` asli), bikin atribut yang di-generate server vs client beda pas hidrasi.
  Pola `<Button render={<Link .../>}>` dipakai di HAMPIR SEMUA halaman, jadi ini bug tersebar,
  bukan cuma di `/result`.
- [x] Ditambahkan `nativeButton={false}` di semua 10 titik: `dashboard/page.tsx` (2x),
  `result/[attemptId]/page.tsx` (3x), `history/page.tsx` (2x), `test-package/[id]/page.tsx` (2x).
  `app-sidebar.tsx`'s `SidebarMenuButton` dicek terpisah — itu pakai `useRender` generik (bukan
  `useButton`), jadi tidak kena masalah yang sama, tidak diubah.
- [x] Diverifikasi lewat log dev server user langsung (bukan dugaan) — pesan error persis
  menyebut `at Button (... ResultSummaryPage ...)` dan warning terpisah "Base UI: A component
  that acts as a button expected a native `<button>`..." yang mengonfirmasi akar masalahnya.
- [ ] **Catatan buat ke depan**: pemakaian `Button` + `render={<Link .../>}` BARU wajib selalu
  sertakan `nativeButton={false}`.

### Comment: edit, hapus, tampilan mirip sosmed

- [x] Schema: `EditQuestionCommentSchema`, `DeleteQuestionCommentSchema` di
  `src/features/result/schemas.ts` (plus `AddQuestionCommentSchema` diupdate: `commentImages`
  max 4 URL)
- [x] Action: `updateQuestionCommentAction`, `deleteQuestionCommentAction` — verifikasi
  kepemilikan (`comment.userId === session.userId`) sebelum edit/hapus, invalidasi cache
  `testPackageQuestions` yang sama seperti `addQuestionCommentAction`
- [x] `getAttemptDetail` — sertakan `user.username` + `updatedAt` di `questionComments`
- [x] UI baru `src/features/result/components/comment-item.tsx` — avatar (inisial username,
  `components/ui/avatar.tsx`), nama, waktu relatif (`date-fns` `formatDistanceToNow` + locale
  `id`), label "· diedit" kalau `updatedAt !== createdAt`, tombol Edit/Hapus dengan konfirmasi
  `AlertDialog` sebelum hapus
- [x] Edit inline: klik Edit → form (textarea + image uploader) muncul menggantikan tampilan
  comment, prefill data lama, tombol simpan/batal

### Upload gambar comment (Cloudinary, direct upload dari client)

- [x] Install package `cloudinary` (buat generate signature saja, bukan upload lewat server)
- [x] `src/lib/cloudinary.ts` — util `createSignedUploadParams()` (server-only), pakai
  `CLOUDINARY_*` dari `src/constants/index.ts` (sudah divalidasi di sana dari Fase 0)
- [x] Server action `getCommentImageUploadSignatureAction` — return `{ signature, timestamp,
  apiKey, cloudName, folder }`, TIDAK pernah expose `CLOUDINARY_API_SECRET` ke client
- [x] `src/features/result/components/comment-image-uploader.tsx` — picker gambar (maks 4),
  validasi tipe (image only) + ukuran (max 5MB) di client, `fetch()` langsung ke
  `https://api.cloudinary.com/v1_1/{cloud}/image/upload` (bukan lewat server kita)
- [x] `commentImages` ikut dikirim pas create/update comment
- [x] **Diverifikasi end-to-end nyata** (bukan cuma baca kode): generate signature pakai
  credential asli dari `.env`, upload gambar 1x1 px langsung ke Cloudinary via curl pakai
  signature itu — berhasil dapat `secure_url`. File test dihapus lagi dari Cloudinary setelahnya.

### Navigasi section & mondai di halaman detail

- [x] Tiap Card mondai dikasih `id={`mondai-${item.id}`}` + `scroll-mt-16` (biar tidak ketutup
  header sticky pas di-scroll via anchor) sebagai anchor
- [x] `src/features/result/components/detail-nav.tsx` — Server Component murni (cuma
  `<a href="#mondai-x">`, tidak perlu JS), dikelompokkan per section

### `/history` — tombol lanjutkan attempt yang masih berjalan

- [x] `getAttemptHistory` — untuk attempt `IN_PROGRESS`, hitung `resumeSession` (sesi pertama
  yang belum ada `AttemptAnswer`-nya sama sekali; kalau `sectionScope` terisi, selalu sesi 1
  virtual) — logikanya cermin dari `submitExamSessionAction` di `features/exam/actions.ts`
- [x] Tombol "Lanjutkan" ke `/exam/[attemptId]/[resumeSession]` untuk attempt `IN_PROGRESS`

### `/result/[attemptId]` — breakdown benar/salah per section & per mondai

- [x] `src/lib/category-stats.ts` — `toSortedCategoryStats` diekstrak dari
  `features/analytics/actions.ts` jadi util bersama (dipakai analytics & result, hindari
  duplikasi)
- [x] `getAttemptSummary` — sekarang juga return `sectionStats`/`mondaiTypeStats` khusus attempt
  ini (bukan seluruh riwayat seperti `/analytics`), bentuk data sama biar reuse
  `CategoryAccuracyChart` langsung
- [x] Render 2 chart tambahan di halaman summary: breakdown per section, breakdown per mondai

## Fase 8.3 — Rework UX Halaman Detail (per-mondai, bukan semua di-scroll)

Feedback lanjutan: halaman detail masih susah dipakai karena semua mondai ditumpuk & harus
di-scroll panjang. Diubah total jadi tampilan per-mondai + fitur tambahan.

- [x] `src/app/(dashboard)/result/[attemptId]/detail/page.tsx` — sekarang cuma render **satu**
  mondai sekaligus, dipilih lewat query param `?mondai=<id>` (bukan client state — cukup
  `searchParams`, konsisten dengan pola `?questionNumber=` di exam runner). Fallback ke mondai
  pertama kalau param kosong/tidak valid.
- [x] Layout 2 kolom: sidebar navigasi sticky di kiri (desktop, `lg:block`, grouped per section,
  tiap mondai tampilkan skor `benar/total`) + konten di kanan. Mobile: sidebar disembunyikan,
  diganti tombol "Pilih Mondai" yang buka `Sheet` (drawer) isinya sama
  (`src/features/result/components/detail-nav.tsx` untuk list+sidebar,
  `detail-mobile-nav.tsx` untuk versi Sheet — list-nya di-share, bukan duplikasi)
- [x] Tombol "Mondai Sebelumnya"/"Selanjutnya" di bawah konten buat navigasi cepat berurutan
- [x] Tombol copy per soal (`copy-question-button.tsx`) — salin bacaan+soal+pilihan jadi plain
  text (markdown-ish: furigana → `漢字(かんじ)`, underline → `**teks**`) buat ditanyakan ke AI.
  Util baru `src/lib/japanese-plain-text.ts` (`markupToPlainText`/`documentToPlainText`, reuse
  parser yang sudah ada dari Fase 8.1, bukan implementasi baru)
- [x] `src/components/image-with-lightbox.tsx` — klik gambar → overlay fullscreen (via
  `createPortal` ke `document.body`, hindari masalah stacking context), klik backdrop/tombol
  close/Escape buat nutup, klik gambar sendiri tidak menutup (`stopPropagation`). Dipakai di
  semua gambar halaman detail (context/soal/pilihan) + gambar comment
- [x] **Bug lint ketemu & diperbaiki**: setelah hapus loop luar per-`testPackageItem`,
  `let lastContextId` yang tadinya scoped di dalam `.map()` sekarang mutasi variable di scope
  komponen — kena `react-hooks/immutability` (baru muncul karena perubahan struktur, bukan lint
  rule baru). Diganti jadi `reduce` murni fungsional (precompute `showContext` per soal sebelum
  render, tanpa mutasi)
- [x] Verifikasi: `npm run build` sukses, `npm run lint` balik ke baseline (2 error lama saja,
  tidak ada error baru)

### Perbaikan lanjutan: lebar penuh, sticky nav, breakdown teks (bukan chart)

- [x] `src/app/(dashboard)/result/layout.tsx` **dihapus** — satu-satunya isinya cuma wrapper
  `max-w-3xl mx-auto`, jadi setelah constraint-nya dicabut, filenya tidak perlu ada lagi
  (parent `(dashboard)/layout.tsx` sudah cukup)
- [x] **Bug sticky nav diperbaiki**: `sticky` sebelumnya ditaruh di `<div>` yang bersarang di
  dalam `<aside>` (flex item-nya sendiri tidak sticky, cuma wrapper di dalamnya) — makanya ikut
  scroll. Dipindah jadi `sticky` langsung di elemen `<aside>` (flex item-nya sendiri), plus
  `self-start` eksplisit
- [x] `/result/[attemptId]` — breakdown per section/mondai diganti dari `CategoryAccuracyChart`
  (chart) ke `src/components/category-stat-list.tsx` (list teks: label + `benar/total · persen%`,
  merah kalau di bawah 60%) — reuse tipe `CategoryStat` yang sama, cuma beda presentasi
- [x] Verifikasi: `npm run build` & `npm run lint` balik ke baseline (2 error lama saja)

### Verifikasi

- [x] `npm run build` & `npm run lint` bersih (2 error lama tidak berubah; 2 warning baru soal
  React Compiler tidak bisa memoize `useForm().watch()` — bukan bug, memang batasan API RHF)

## Fase 8.4 — Tabel Analisis per Mondai + Proyeksi Skor ala JLPT

Permintaan user: ganti visual analisis jadi tabel per mondai dengan proyeksi skor meniru skala
JLPT asli. Keputusan user (via AskUserQuestion): pemetaan **3 scoring section** seperti JLPT
asli — 言語知識 (moji-goi + bunpou digabung) / 読解 / 聴解, masing-masing 60, total 180, seragam
untuk semua level (aturan khusus N4/N5 yang 120+60 diabaikan demi konsistensi); ditaruh di
**dua-duanya** (`/analytics` per level + `/result/[attemptId]` per attempt).

- [x] `src/lib/jlpt-score.ts` — `MONDAI_WEIGHTS` (bobot kesulitan per mondai, mis. 漢字読み 1.0 …
  文の組み立て★ 1.5 … 統合理解 1.6-1.7; aproksimasi karena algoritma resmi JLPT/IRT tidak
  dipublikasikan), `scoringSectionOf()` (map 4 section app → 3 scoring section JLPT), dan
  `computeJlptScoreProjection()` dengan rumus ternormalisasi
  `skorSection = Σ(bobot×benar) / Σ(bobot×totalSoal) × 60` — dijamin mentok 60/180 secara
  matematis (kolom "Skor" polos = rumus yang sama dengan semua bobot 1). Skor section dibulatkan
  dulu baru dijumlah jadi total (meniru rapor JLPT asli yang per section-nya integer).
  `maxScore` menyesuaikan jumlah section yang ada datanya (latihan per seksi → maks 60, bukan 180)
- [x] `src/components/jlpt-score-table.tsx` — tabel bersama: baris per mondai (bobot, benar/total,
  akurasi — merah <60%), baris subtotal per scoring section (+ kolom Skor /60 & Skor Berbobot /60),
  baris total (skala /180). Kolom skor sengaja hanya terisi di subtotal/total — skor skala-60
  memang milik scoring section, bukan milik satu mondai
- [x] `/analytics` — dua chart kelemahan lama diganti tabel per level (dikelompokkan N1→N5, hanya
  level yang ada datanya; agregasi answers per level via join `attempt.testPackage.jlptLevel` —
  campur data N2+N5 dalam satu agregat memang tidak bermakna). Tren skor (line chart) tetap
- [x] `/result/[attemptId]` — dua card list teks (per section & per mondai dari Fase 8.3) diganti
  satu card tabel yang sama, per attempt
- [x] Bersih-bersih: `CategoryStatList`, `CategoryAccuracyChart`, `lib/category-stats.ts` dihapus
  (tidak ada pemakainya lagi setelah diganti tabel)
- [x] Verifikasi: rumus di-dry-run (semua benar → tepat 60/180; benar hanya di mondai gampang →
  skor berbobot < polos (24 vs 30); benar hanya di mondai susah → sebaliknya (36 vs 30));
  `npm run build` & `npm run lint` di baseline
- [x] **Fix dokumen**: heading `## Fase 9` sempat hilang tertelan edit sebelumnya (item-itemnya
  jadi yatim) — dikembalikan

## Fase 8.5 — Halaman Progress (Tracking Skor per Attempt)

Permintaan user: tabel analytics per attempt (bukan agregat), dengan tab per level. Keputusan
via AskUserQuestion: **tiap tipe mondai jadi kolom sendiri** (tabel lebar, scroll horizontal —
kelemahan antar attempt kelihatan sejajar), ditaruh di **halaman baru `/progress`** dengan menu
sidebar "Progress" (ikon TrendingUp) supaya `/analytics` tidak makin padat.

- [x] `src/features/progress/actions.ts` — `getProgress()`: attempt `COMPLETED` per user, urut
  `finishedAt` asc (baca seperti log perkembangan), grouped per level, tiap attempt bawa
  `mondaiStats` sendiri. Cache pakai key baru `CACHE_KEYS.progress` tapi **share tag
  `CACHE_TAGS.analytics`** — sumber datanya sama (completed attempts), jadi satu `updateTag` di
  submit exam otomatis invalidasi dua-duanya tanpa menyentuh exam action
- [x] `src/features/progress/components/progress-tabs.tsx` — client component: `Tabs` per level
  (N1→N5, hanya yang ada datanya), tabel dengan header 2 baris (grup kolom: Akurasi per Mondai /
  Skor per Section / Skor Berbobot / Total). Kolom: nama paket (link ke `/result/[attemptId]`),
  tanggal, % benar per mondai (merah <60%, "–" kalau mondai tidak ada di attempt itu, mis.
  latihan per seksi), skor per scoring section `48/60 (80%)`, skor berbobot per section,
  total `142/180 (79%)` + total berbobot. Semua reuse `computeJlptScoreProjection` dari Fase 8.4
- [x] Proyeksi & format dihitung server-side di `page.tsx` (tanggal diformat di server lalu
  dikirim sebagai string — aman dari hydration mismatch locale), client component murni urusan
  tab & render
- [x] Menu sidebar "Progress" ditambahkan antara History dan Analytics
- [x] Verifikasi: `npm run build` sukses (route `/progress` = `ƒ`), `npm run lint` di baseline

## Fase 8.6 — Perbaikan `/progress`, Label Bilingual, Export, dan Filter `/analytics`

Batch permintaan user lanjutan dari Fase 8.5.

- [x] Fix double horizontal scroll di `/progress` saat pindah tab N5 → N2 (tabel jadi lebih
  lebar): root cause `TabsContent`/`CardContent` tidak punya `min-w-0`, jadi flex item tidak mau
  menyusut di bawah lebar konten intrinsiknya (default CSS flexbox) dan mendorong container ikut
  melebar → scrollbar ganda. Fix: tambah `min-w-0` di `src/components/ui/tabs.tsx` (`TabsContent`)
  dan `src/components/ui/card.tsx` (`CardContent`)
- [x] Label tipe mondai bilingual: `MONDAI_TYPE_TRANSLATIONS` + helper `mondaiTypeFullLabel()` di
  `src/constants/jlpt.ts`, format `漢字読み (Cara Baca Kanji)`. Dipakai penuh di tempat yang ada
  ruang (judul soal exam, judul section detail hasil, judul card). Di tempat sempit (kolom tabel
  Progress, nav sidebar detail hasil) tetap label Jepang pendek + `title` attribute (tooltip)
  supaya tabel tidak makin lebar
- [x] Export `/progress` ke Excel & PDF sesuai level yang aktif — `xlsx` (SheetJS) +
  `jspdf`/`jspdf-autotable`, tombol di `progress-export-buttons.tsx`, logic build baris di
  `features/progress/lib/export.ts` (header & data row sama persis dengan yang tampil di tabel).
  **Catatan keamanan**: `npm audit` melaporkan `xlsx` punya kerentanan HIGH (prototype pollution +
  ReDoS) tanpa fix resmi di versi npm — sudah dikonfirmasi eksplisit ke user (3 opsi: CSV-only,
  tetap xlsx, ganti `exceljs`) dan user **memilih tetap pakai `xlsx`**. Dipertahankan by design.
- [x] Filter `/analytics` — scope (`Semua`/`Mock Test`/per-`JlptSection`, berdasar
  `Attempt.sectionScope`, `null` = mock test) + rentang tanggal (preset `thisWeek`/`thisMonth`/
  `last30Days`/`custom` via `Calendar` shadcn `mode="range"`, atau `all`). State di URL
  searchParams (`?scope=&range=&from=&to=`), bukan `useState`, biar shareable & konsisten dengan
  pola exam/result yang sudah ada. `getAnalytics(filters)` menerima `filters` sebagai **argumen
  fungsi asli** (bukan closure) supaya `unstable_cache` bisa derive cache key otomatis dari
  argumen — pakai ISO date string (bukan `Date`) biar key-nya stabil. Helper
  `resolveDateRangePreset()` di `src/lib/date-range-preset.ts`
- [x] `/analytics` diubah dari Card bertumpuk per level jadi `Tabs` per level (N1→N5, pola sama
  seperti `/progress`) — `features/analytics/components/analytics-tabs.tsx`
- [x] Verifikasi: `npm run build` sukses (`/analytics` tetap `ƒ`), `tsc --noEmit` bersih,
  `npm run lint` bersih untuk file yang diubah (4 warning/error pre-existing di file lain, di luar
  scope perubahan ini). **Tidak sempat diuji visual di browser** — tidak ada tool automasi browser
  tersedia di environment ini dan tidak ada kredensial login untuk sesi ini; disarankan user cek
  manual sebelum dianggap kelar
- [x] Tombol show/hide furigana di `/test-package/[id]/questions` (mode baca) dan
  `/result/[attemptId]/detail` (review jawaban) — `src/components/furigana-scope.tsx`, client
  component pembungkus yang toggle visibilitas `<rt>` (bacaan furigana dari `JapaneseText`/
  `JapanesePassage`, lihat `src/lib/japanese-markup.ts`) lewat selector CSS `[&_rt]:hidden`,
  tanpa perlu mengubah Server Component yang merender soal
- [x] Follow-up bugfix furigana (laporan user "toggle tidak berpengaruh, furigana tidak tampil"),
  tiga akar masalah sekaligus:
  1. Dev server tercemar — `npm run build` sempat dijalankan saat `next dev` masih hidup (share
     folder `.next`), jadi chunk CSS dev yang tersaji basi (tanpa rule toggle & styling `rt`).
     Fix: matikan dev server, `rm -rf .next`, start ulang. **Pelajaran: jangan `next build`
     selagi `next dev` jalan.**
  2. Styling `<rt>` default browser terlalu kecil (~50% → 7px) — ditambah `rt { font-size:
     .65em; line-height: 1.4 }` + `ruby { ruby-position: over }` di `globals.css` @layer base
  3. Paket yang diuji user (n2-2018-12) memang tidak punya furigana tampil sama sekali — semua
     furigananya jawaban kanji-yomi yang di-force-hide `hideFuriganaInUnderline`. Keputusan:
     di mode belajar & review (kunci jawaban toh sudah tampil) force-hide DIHAPUS — semua
     furigana dikontrol toggle; force-hide tetap dipakai HANYA saat exam (`exam-runner.tsx`)
  - Verifikasi headless Chrome (dump-dom + computed style) pada DOM halaman asli + CSS hasil
    kompilasi: furigana tampil 9.1px di atas 離れて, dan class toggle mengubah `rt` jadi
    `display: none`. Catatan environment: origin-protection dev server Next memblokir asset
    `/_next/*` dari origin lain, jadi pengujian CSS harus pakai salinan lokal file CSS
- [x] Copy-to-clipboard soal tidak lagi menyertakan bacaan furigana (hanya kanji polos) — perbaikan
  di `src/lib/japanese-plain-text.ts` (`segmentsToPlainText`), berlaku untuk seluruh fitur copy.
  Efek samping yang disengaja: ini juga menutup kebocoran jawaban `MOJI_GOI_READ_KANJI` — sebelum
  ini, tombol copy menyalin `漢字(かんじ)` ke clipboard walau bacaannya secara visual disembunyikan
- [x] `/test-package/[id]/questions` (mode baca) dibuat UI-nya sama dengan
  `/result/[attemptId]/detail`: navigasi sidebar/mobile per mondai (satu mondai per halaman via
  `?mondai=`, bukan semua soal ditumpuk), tombol copy per soal, dan form tambah catatan belajar.
  Refactor pendukung — komponen yang sekarang dipakai 2 fitur sekaligus dipindah ke lokasi
  bersama, bukan reuse cross-feature yang janggal:
  - `features/result/components/{detail-nav,detail-mobile-nav}.tsx` → `src/components/
    {question-nav,question-nav-mobile}.tsx`, prop `attemptId` digeneralisasi jadi
    `buildHref(itemId) => string`; `correctCount` di `NavMondaiItem` jadi optional (mode baca
    tidak punya benar/salah untuk ditampilkan)
  - `features/result/components/copy-question-button.tsx` → `src/components/copy-question-button.tsx`
  - Fitur comment (actions, schemas, 3 komponen) dipindah dari `features/result/` ke modul baru
    `features/question-comment/` — `QuestionComment` di skema memang hanya terikat ke `Question`,
    bukan `Attempt`, jadi sudah selayaknya bukan milik fitur result
  - `getTestPackageQuestions` (`features/test-package/actions.ts`) ditambah `updatedAt` +
    `user.username` di select `questionComments` biar cocok dengan tipe `CommentItem`
  - Verifikasi: `npm run build` sukses, `tsc --noEmit` bersih, `npm run lint` bersih (4 warning/
    error baseline pre-existing, ikut pindah lokasi bareng file yang dipindah, bukan baru).
    Dicek juga via curl+JWT manual (session cookie di-mint pakai `SESSION_SECRET` dari `.env`) ke
    kedua halaman: nav, tombol copy, form catatan, tombol prev/next, dan furigana semua tampil
- [x] Bugfix parser table markdown di `storyText` (laporan user: tabel harga di soal 情報検索
  "JLPT N2 - 2018年12月" tampil sebagai teks mentah `| ご旅行期間 | ... |`, bukan tabel).
  Root cause di `src/lib/japanese-document.ts`: heading (mis. "頑丈で安全性の高いフレームタイプ")
  dan baris header tabel cuma dipisah `\n` tunggal (bukan baris kosong), jadi masuk **chunk**
  yang sama; `isTableChunk` lama cuma cek baris PERTAMA chunk, jadi gagal deteksi & seluruh chunk
  (heading + tabel) jatuh ke paragraf mentah. Fix: `parseChunk` sekarang scan PER BARIS di dalam
  chunk (bukan per chunk), jadi heading & tabel yang cuma dipisah 1 newline tetap displit jadi
  dua block terpisah (`paragraph` lalu `table`). `parseChunk` sekarang balikin `DocumentBlock[]`
  (bisa >1 block per chunk), makanya semua caller-nya ganti `.map()` jadi `.flatMap()`. Pattern
  ini ada di ≥2 file bank soal (`n2-2018-12.json` ctx-dokkai-14, dan paket baru `n2-2016-12.json`
  yang sedang diimpor user), jadi bukan kasus sekali pakai. Verifikasi: `tsc --noEmit` bersih,
  `npm run lint` bersih, dicek langsung lewat curl+JWT ke `/test-package/23/questions` — 2 tag
  `<table>` muncul (sebelumnya 0), tidak ada lagi teks `|` mentah bocor ke halaman
- [x] Export PDF `/progress` mojibake (laporan user: kolom tertulis karakter aneh, mis.
  `æ¼¢å­èª­ã¿` — itu UTF-8 bytes dari "漢字読み" ke-decode salah sebagai Latin-1). Root cause:
  font bawaan jsPDF (Helvetica/Times/Courier) cuma cover WinAnsi/Latin-1, kanji apa pun pasti
  mojibake, bukan cuma hilang. Daripada embed font CJK (perlu bundle file font beberapa MB),
  dipilih fix yang diminta user: **label export Indonesia-only**, dipakai konsisten di Excel
  maupun PDF (bukan cuma PDF) biar dua format tetap selaras:
  - `MONDAI_TYPE_TRANSLATIONS` (sudah ada) dipakai buat header kolom mondai
  - `SCORING_SECTION_TRANSLATIONS` (baru, `src/lib/jlpt-score.ts`) buat header kolom section:
    GENGO_CHISHIKI → "Kosakata & Tata Bahasa", DOKKAI → "Membaca", CHOUKAI → "Mendengar"
  - Nama paket (mis. "JLPT N2 - 2018年12月") juga mengandung kanji ("年"/"月") — masih akan
    mojibake di PDF walau header sudah dibenerin, jadi ditambah `toPdfSafeText()` yang strip
    semua karakter di luar Latin-1 (\x00-\xFF) khusus buat body PDF (Excel dibiarkan Unicode
    penuh, tidak ada masalah font). Judul PDF juga diganti em dash "—" (U+2014, di luar Latin-1)
    jadi hyphen biasa "-"
- [x] Bugfix scroll horizontal ganda di `/progress` masih muncul lagi untuk N2 (laporan user: fix
  sebelumnya di Fase 8.6 belum menyelesaikan masalahnya). Root cause: fix sebelumnya cuma nutup
  1 dari banyak titik "flex item `min-width:auto` default" — begitu tombol export ditambahkan,
  `TabsContent` di `progress-tabs.tsx` jadi container flex baru (`flex flex-col gap-3`), dan child
  barunya (`<LevelTable/>` yang bungkus `<Table/>`) butuh `min-w-0` juga, tapi belum dikasih —
  regresi ini murni gara-gara task export buttons, bukan bug lama yang muncul lagi. Ditelusuri
  pakai Chrome headless (`--headless=new --dump-dom`) jalan-in `getComputedStyle().minWidth` di
  sepanjang rantai ancestor dari `table-container` sampai `<html>` — ternyata ada 5 titik lain
  yang juga `min-width:auto` (bukan cuma di halaman Progress, tapi di **shell dashboard**):
  `Card` root (`ui/card.tsx`, sebelumnya cuma `CardContent` yang dibenerin), `SidebarInset`/`main`
  dan `sidebar-wrapper` (`ui/sidebar.tsx`), dan wrapper `{children}` di `(dashboard)/layout.tsx`.
  Semua ditambah `min-w-0` (untuk `layout.tsx` dipakai `[&>*]:min-w-0` di wrapper-nya biar
  otomatis kena ke root div halaman apa pun, tanpa perlu edit tiap page.tsx satu-satu). Juga
  ditambah `min-w-0` di `ui/table.tsx` (`table-container`) sebagai default aman untuk semua
  pemakaian `<Table>` ke depannya. Verifikasi: `document.documentElement.scrollWidth` sekarang
  persis sama dengan `window.innerWidth` (sebelumnya lebih besar ~256px), diukur di viewport
  1280px lewat Chrome headless dengan CSS asli hasil kompilasi (bukan estimasi)

## Pembahasan Soal (QuestionExplanation)

- [x] Schema: tabel `QuestionExplanation` (1:1 ke `Question`) + `QuestionExplanationChoice`
  (alasan per pilihan, tanpa JSONB), enum `QuestionExplanationSource`, dan kolom lama
  `Question.explanation` dihapus — migration `20260923100000_question_explanation`
- [x] Kontrak fixture: `explanation` boleh objek terstruktur, bentuk string lama tetap diterima
  dan dipetakan ke `summary` (`src/test-package-data/types.ts`, `docs/seed.md`)
- [x] `prisma/test-package-fixture.mjs` — kontrak fixture dipakai bersama oleh seluruh script
- [x] `npm run seed:question-explanation` — import pembahasan saja, idempotent, aman untuk paket
  yang sudah punya attempt (21 pembahasan lama hasil ekstraksi sudah masuk)
- [x] `npm run gen:explanation` — generator pembahasan via gateway OpenAI-compatible, menulis ke
  fixture JSON, melewati CHOUKAI, memvalidasi markup, dan menandai kunci jawaban yang meragukan
- [x] UI: `QuestionExplanationBody` dipakai di hasil ujian, mode baca paket, dan latihan cepat
- [ ] Review kualitas pembahasan hasil pilot sebelum generate massal (user)
- [ ] Tentukan model produksi di `EXPLANATION_MODEL` — model reasoning lambat (1 soal = 2-4 menit)
- [ ] Generate pembahasan seluruh level non-CHOUKAI (3.534 soal), lalu
  `npm run seed:question-explanation`
- [x] Audio per soal CHOUKAI untuk seluruh paket N5-N1 (N1 selesai 2026-12-29); audio context per mondai
  tetap ada sebagai fallback
- [x] Audio per soal N2 2013-12 (32 klip, termasuk 統合理解): timestamp di
  `docs/pipeline/n2-question-audio-timestamps.json`, `segment-question-audio-r2.mjs` kini
  menerima `CHOUKAI_INTEGRATED`; `seed:question-media` sudah dijalankan (2026-11-22)
- [x] Transkrip N2 2013-12 (32 soal) diterapkan ke fixture lokal dari PDF 听力原文 yang dicek
  silang dengan audio; `seed:question-transcript` sudah dijalankan (2026-11-22)
- [x] Pembahasan N2 2013-12 (32 soal CHOUKAI): generate `ag/gemini-3.8-flash`, diaudit dan
  dikoreksi manual (32/32 kunci terkonfirmasi), di-apply ke fixture lokal;
  `seed:question-explanation` sudah dijalankan (2026-11-22)
  Seluruh 問題1-14 dan pilihan 聴解 sudah dibandingkan dengan booklet (2026-12-28), 15 titik dibetulkan: pilihan no. 7
  dan 44, 派手かな, 編者, petunjuk 問題13, judul 問題14 (tabel pelamar pindah ke soal no. 74); kunci cocok semua
- [x] N2 2014-07 (32 soal CHOUKAI): kunci 即時応答 11/12 dikoreksi ke kunci resmi PDF dan urutan
  pilihan 3/4 概要理解 2番 diperbaiki (`seed:question-content`, 0 jawaban dinilai ulang); audio per soal
  (manifest `docs/pipeline/n2-question-audio-timestamps.json`), transkrip PDF dicek silang audio, dan
  pembahasan diaudit manual; media, transkrip, dan pembahasan sudah di-seed (2026-11-22)
- [x] Gambar soal hitam putih diganti ke gaya neo-brutalism: 17 soal selesai, semua 182 gambar soal kini berwarna
  (2026-12-28; gambar buatan user, isinya dicocokkan dengan gambar asli dan audio). Dibetulkan sebelum dipasang:
  label tombol N2 2017-12 課題理解 1番, tulisan olahraga N5 2024-07 ポイント理解 1番, serta sungai dan jembatan di
  lukisan N5 2024-07 ポイント理解 2番
- [x] N2 2014-07 課題理解 4番: empat gambar pilihan jadi satu gambar soal bergaya neo-brutalism buatan user,
  pilihan jawabannya cukup 1-4 (2026-12-28). Seluruh
  問題1-14 dan pilihan 聴解 dibandingkan dengan booklet, 34 titik dibetulkan: ★ no. 45 ke kotak ke-2 (kunci 4→1),
  no. 47 tidak lagi dobel, garis bawah 問題11/13, bagian 【ご注文】 dan tabel ongkir 問題14, serta salah cetak
  (他の人の思いを, ランチタイム, 持ち運びしやすい, dll.); pembahasan no. 45, 47, dan 課題理解 4番 disesuaikan
- [x] N2 2014-12 (32 soal CHOUKAI): kunci resmi PDF cocok 100%; teks soal+pilihan 問題2 1番 (sebelumnya
  tersalin dari 統合理解 2番) diganti dengan lembar soal asli, pertanyaan 問題1 5番 dan 問題2 3/5/6番
  disamakan dengan audio, serta pertanyaan dan pilihan 統合理解 3番 質問1/2 diisi dari lembar soal
  (`seed:question-content`); audio per soal, transkrip, dan pembahasan sudah di-seed (2026-11-22)
  Seluruh 問題1-14 dan pilihan 聴解 sudah dibandingkan dengan booklet (2026-12-28), 46 titik dibetulkan: keempat
  pilihan 課題理解 1番, ejaan kana pilihan 聴解 問題1/2, pengantar 問題9, garis bawah 11(2); kunci cocok semua
- [x] N2 2015-07 (32 soal CHOUKAI): kunci resmi PDF cocok 100%, tetapi 13 soal isinya salah dan
  dikoreksi dari audio (`seed:question-content`, 0 kunci berubah): 即時応答 1/2番 berisi soal 11/12番,
  11番 tersalin dari 3番, 12番 dari paket lain; 統合理解 1/2番 tersalin dari soal lain (pilihan diisi
  dari audio); 概要理解 4/5番 tertukar; subjek pertanyaan 問題1 3番 dan 問題3 2番; 「教師の要請」→「養成」;
  teks 質問1/2. Audio per soal, transkrip, dan pembahasan sudah di-seed (2026-11-22)
  Dibandingkan dengan booklet (2026-12-28): 問題7 (no. 33-44, dulu salinan 2017-07) dan 問題9 (no. 50-54 + bacaan,
  dulu salinan 2016-07) diganti dengan soal asli beserta 17 pembahasan baru, ★ no. 45 ke kotak ke-2 (kunci 4→1),
  keempat pilihan 課題理解 1番, dan 46 titik teks lain. Belum ada jawaban user di paket ini
- [x] N2 2015-12 (32 soal CHOUKAI): kunci resmi PDF cocok 100%; teks 21 soal yang rusak seperti hasil OCR
  (subjek 「女のは」, pilihan terpotong 「概」「期待される」「収穫の仕」「赤い公」, typo んりゴ/手ぶころ/練習上/抗義/
  経事務/この回, tanda baca 即時応答) disamakan dengan audio, dan pilihan 統合理解 3番 「こうざ1-4」 diganti
  「1番-4番」 sesuai lembar soal dari user (`seed:question-content`, 0 kunci berubah). Audio per soal,
  transkrip, dan pembahasan sudah di-seed (2026-11-22)
  Seluruh 問題1-14 dan pilihan 聴解 sudah dibandingkan dengan booklet (2026-12-28), 26 titik dibetulkan: garis bawah
  問題10(3)/11/13, pengantar 問題9, 料理はおいしくない, salah cetak 撮られて/最も良い; kunci cocok semua
- [x] N2 petunjuk antarpaket (2026-12-28): 聴解 問題5 di 11 paket dilengkapi bagian 3番 sesuai booklet (2013-12 dan
  2016-07 sudah lengkap; 2023-12 tidak punya 3番, jadi dibiarkan), dan 「1.2.3.4」 → 「1・2・3・4」 di 23 petunjuk
- [x] N2 2023-12 (30 soal CHOUKAI, format baru: 即時応答 11 soal, 統合理解 1番 + 2番 質問1/2): kunci cocok
  100% dengan dua tabel kunci (Vietnam + Tiongkok); 9 teks soal kecil disamakan dengan audio
  (`seed:question-content`, 0 kunci berubah). Audio per soal (file dibuka instruksi + 例, klip 1 mulai
  sesudah 「では、始めます」), transkrip dari skrip PDF yang dicek silang audio, dan pembahasan sudah
  di-seed (2026-12-09)
  Seluruh 問題1-14 sudah dibandingkan dengan buku soal asli (2026-12-27), 81 titik dibetulkan: ★ no. 43 ke kotak ke-2
  (kunci 4→1, 3 jawaban lama dinilai ulang), pilihan 4 no. 29, no. 27/28/42, 当然のこと, garis bawah no. 56/67/68,
  31 penanda (注) di bacaan, format 問題7/9. Tabel kunci di buku menulis no. 66 = 2, tetapi tabel kedua dan isi
  bacaan mendukung 4, jadi kunci situs dibiarkan
- [x] N2 2016-07 (32 soal CHOUKAI): kunci cocok 100% dengan tabel kunci resmi, termasuk 問題5 yang dulu
  tidak tercetak (`needs_review` di `docs/pipeline/n2-2016-07/manifests/review-queue.md`, kini terkonfirmasi
  3/3/3/4 dari tabel kunci PDF kedua); teks soal/pilihan 問題1/2 cocok dengan lembar soal, jadi fixture
  tidak diubah. Audio per soal (file 問題2/4 dibuka ekor 「では始めます」), transkrip dari PDF 听力原文
  yang dicek silang audio, dan pembahasan sudah di-seed (2026-12-09)
  Seluruh 問題1-14 sudah dibandingkan dengan booklet (2026-12-27), 9 titik dibetulkan: 橋山大学, これでもいい, garis
  bawah no. 66, 0時ではなく24時, penulis 高田神助, 建築中のため (salah cetak booklet), petunjuk 問題6; kunci cocok semua
- [x] N2 2016-12 (32 soal CHOUKAI): 3 kunci fixture salah dan diperbaiki ke tabel kunci resmi
  (問題1 1番 3→1, 問題1 4番 1→4, 問題2 1番 2→3; isi transkrip dan audio mendukung kunci resmi), plus 10 teks
  soal/pilihan yang salah ketik atau terpotong (カフェの回転→開店, 車内案→社内アンケート, 署長→所長, pilihan
  概要理解 yang terpotong, 「デパ」→デパート, dll.), semua atas persetujuan user dan di-sync lewat
  `seed:question-content`. Kunci non-choukai cocok 100%. Audio per soal, transkrip dari PDF 听力原文 yang dicek
  silang audio, dan pembahasan sudah di-seed (2026-12-09)
  Seluruh 問題1-14 sudah dibandingkan dengan booklet (2026-12-27), 21 titik dibetulkan: ★ no. 49 kembali ke kotak
  ke-4 (kunci tetap 3), 増 di no. 10, garis bawah no. 62/64/71, kalimat pengantar 問題9, ミハマホテル, catatan
  もとに戻せず大変な (salah cetak booklet), dll.; kunci cocok semua
- [x] N2 2017-07 (32 soal CHOUKAI): 問題3 概要理解 1-3 di fixture ternyata salinan soal N2 2017-12 dan
  4-5 bergeser satu nomor; kelima soal diganti isi resmi (会議室, pidato teman, 図書館, 町長, 景気) yang cocok
  dengan audio dan booklet, urutan kunci 4-4-3-2-1 tetap. 問題8 並べ替え 45-47 memakai posisi ★ kotak ke-3,
  padahal booklet resmi kotak ke-2; ★, kunci (2→1, 1→4, 1→4), dan pembahasannya disesuaikan. Plus 13 teks
  soal/pilihan choukai yang salah ketik (チケットカ→チケット、鞄, 1つお見せ→いつお見せ, 手開いて→手空いて,
  車内行事→社内行事, 食木→食器, dll.), semua atas persetujuan user dan di-sync lewat `seed:question-content`.
  Kunci lainnya cocok dengan tabel resmi. Audio per soal, transkrip dari PDF (lapisan teks 解析) yang dicek
  silang booklet dan audio, dan pembahasan (ditulis offline oleh subagent Haiku karena generator gateway
  tidak merespons, lalu diaudit manual) sudah di-seed (2026-12-10)
  Seluruh 問題1-14 sudah dibandingkan dengan booklet (2026-12-27), 17 titik dibetulkan: pilihan 1 no. 74 (①③④⑥) dan
  kampus kursus ⑤/⑥, garis bawah no. 23/25/60/64/72, kalimat pengantar 問題11 (1)(2), dll.; kunci cocok semua
- [x] N2 2017-12 (32 soal CHOUKAI): kunci 問題2 1番 salah (3→2, topi dikirim lewat pos ke sekolah). 問題8 並べ替え
  disamakan dengan booklet: 45 ★ kotak ke-1 dan 「思いついた方法」 (kunci 2→1), 46 ★ kotak ke-2, 48 pilihan
  「ではないのに」, 49 kotak kosong di awal kalimat. 問題14 no. 74 (tabel jadwal kursus C/D/E, pilihan 2, kunci 2→4)
  berbeda dari booklet dan diganti sekaligus dengan pembahasannya. Plus teks choukai yang salah ketik atau
  hilang (単所→短所, 処理上→処理場, 歯者→歯医者, 倒産/コネ, シルバー会員, pilihan 問題1 1番 yang tersalin, dll.),
  semua atas persetujuan user dan di-sync lewat `seed:question-content`. Audio per soal, transkrip (PDF hasil
  scan, dibaca dari gambar, dicek silang audio), dan pembahasan (subagent Opus, diaudit) sudah di-seed (2026-12-26)
  Susulan 2026-12-27: bacaan 問題9 (no. 50-54) ternyata milik 2018-07 (道のひみつ). Diganti dengan bacaan aslinya di
  booklet (鳥はなぜ飛べるのですか), pilihan no. 51-4 dan keempat pilihan no. 52 dibetulkan, dan 5 pembahasannya ditulis
  ulang; kunci tetap 2, 4, 2, 3, 1
  Seluruh 問題1-14 sudah dibandingkan dengan booklet (2026-12-27), 14 titik dibetulkan: garis bawah no. 22, 23, 56, 61,
  66, でしょう di no. 51, kalimat pembuka 10-1, urutan kepala surat 10-3, dan cara baca dalam kurung. Kunci no. 1-75
  cocok semua dengan tabel booklet
- [x] N2 2018-07 (30 soal CHOUKAI, 即時応答 11 soal): 17 teks yang salah ketik atau terpotong disamakan dengan
  booklet dan audio (虫の飼い方, 空家, 甲斐, 新製品, 天気雨, 映画賞, 朝日旅館, koma 問題8 no. 48, dll.). Kunci 即時応答
  10番 diubah 1→2 atas keputusan user walaupun kunci cetak 1: 「設備はともかく」 menyisihkan fasilitas, sehingga
  「設備もサービスも最高」 tidak nyambung. Kunci lainnya cocok dengan tabel resmi. Pembahasan 問題8 no. 48-49 ditulis
  ulang karena urutan katanya salah. Audio per soal, transkrip, dan pembahasan (subagent Opus, diaudit) sudah
  di-seed (2026-12-26)
  Seluruh 問題1-14 sudah dibandingkan dengan booklet (2026-12-27), 25 titik dibetulkan: judul 問題9 道路のひみつ, garis
  bawah no. 6, 25, 61, 64, 71, 72 dan 問題14, paragraf 10-3, urutan kepala surat 10-4, dan cara baca dalam kurung.
  Kunci no. 1-75 cocok semua. Sekalian: instruksi 問題12 yang terulang di awal bacaan dihapus di 8 paket N2
  (2014-12 s/d 2018-07)
- [x] N2 2018-12 (30 soal CHOUKAI, 即時応答 11 soal): 問題8 no. 43 disamakan dengan booklet (★ kotak ke-4, kunci 3→2,
  pembahasan ditulis ulang). Pilihan 課題理解 1番 kini hanya gambar karena teks tambahannya tidak cocok dengan
  gambar, dan pilihan 統合理解 3番 hanya nama seperti lembar soal. 12 salah tulis lain dibetulkan (勤めて, 講演,
  売り場面積, 見物客に開放, 小田さん, そう呼ばれて no. 46, 同士 no. 70, dll.), semua atas persetujuan user. 課題理解 2番
  tidak punya `questionContextRef`, sehingga tampil tanpa audio; sudah disambungkan. Audio per soal, transkrip
  (booklet + naskah kedua, dicek silang audio), dan pembahasan sudah di-seed (2026-12-26). Seluruh soal
  non-choukai (問題1-14) juga sudah dibandingkan dengan booklet: pilihan no. 51 kehilangan 「広げられる」, no. 65
  開き直す→聞き直す, no. 70 生きていた点, bacaan 問題11 (2) こうした社会→こうしたもの, 問題9 kehilangan titik dan
  kalimat pengantar, plus koma, paragraf, dan garis bawah 驚いた/そのほとんど; tidak ada kunci yang berubah
- [x] N2 2019-07 (30 soal CHOUKAI, 即時応答 11 soal): naskah choukai tidak ada PDF-nya sendiri, jadi transkrip disusun dari
  听力原文 di booklet (scan) lalu dicek silang dengan audio. Kunci 問題8 no. 47 diubah 3→1 karena ★ di cetakan ada di
  kotak ke-1; kunci lain cocok dengan dua tabel resmi. 14 teks choukai (原稿, 留学生, 勧めて, 甲斐, 5番教室, リズム運動,
  dll.) dan 71 titik di 問題6-14 (実験結果, 割引価格, 8QPS1, 彼らが, garis bawah, nomor soal 72/73, baris kontak 問題14)
  disamakan dengan booklet, semua atas persetujuan user. Audio per soal, transkrip, dan pembahasan (ditulis offline
  dan diaudit) sudah di-seed (2026-12-27)
- [x] N2 2019-12 (30 soal CHOUKAI, 即時応答 11 soal): booklet lengkap diterima, semua kunci (no. 1-72 dan choukai) cocok
  dengan dua tabel cetak. Naskah audio 統合理解 3番 yang tampil sebagai bacaan saat ujian dihapus. Choukai: 勧めましたか,
  行き方, 女の学生は, ejaan pilihan 問題1-2 seperti lembar soal, dan kalimat 質問1/2. 問題1-14: no. 3 dan 4 serta pilihan 1/2
  no. 17 ditukar kembali, 建てられたものだ, 正確に理解, 看病で疲れて (salah cetak di booklet pun dibetulkan), keterangan
  tempat no. 35/36/41, garis bawah no. 57/58/62/64/69, paragraf 問題9/10/11, urutan dan alamat web 問題14; semua atas
  persetujuan user, tidak ada kunci yang berubah. Teks 概要理解/即時応答/統合理解 1-2番 sengaja kosong seperti lembar soal.
  Audio per soal, transkrip, dan pembahasan (ditulis offline dan diaudit) sudah di-seed (2026-12-27). Petunjuk 問題12 di
  2018-12, 2019-07, dan 2019-12 ikut dibetulkan (後の問い)
- [x] Tanda garis bawah rusak (`_x_`, `___x___`, `_x__`, bersarang) di pembahasan 83 soal N1-N4 dirapikan menjadi `__x__`,
  juga `__★__` di petunjuk 問題8 lima paket N2; sudah di-seed (2026-12-28). Sesudah `seed:question-*`, hapus cache
  `test-package-question-bank` di `/admin/ops`, karena mode baca tidak membaca database langsung
- [x] N1 2016-12 (37 soal CHOUKAI, 即時応答 14 soal), paket N1 pertama dengan audio per soal: semua kunci (no. 1-70 dan
  choukai) cocok dengan tabel cetak dan pilihan 問題1/2/統合理解 3番 sama dengan lembar soal, jadi yang dikoreksi hanya label
  soal 統合理解 (「問題1」/「問題3質問1」 → tanpa label / 「質問1: 」) atas persetujuan user. Timestamp di
  `docs/pipeline/n1-question-audio-timestamps.json`. Transkrip dari 听力原文 dicek silang dengan audio, pembahasan ditulis
  offline dan diaudit; semuanya sudah di-seed (2026-12-28). 質問1 dan 質問2 memakai klip 3番 utuh yang sama
- [x] N1 2023-12 (30 soal CHOUKAI: 5/6/5/11/3): semua kunci choukai cocok dengan dua tabel kunci di PDF; audio per soal,
  transkrip, dan pembahasan sudah di-seed (2026-12-28). Pilihan 課題理解 dan ポイント理解 (11 soal) adalah rekonstruksi dari
  naskah, karena lembar soal choukai N1 yang asli tidak ada di ketiga PDF. Kunci no. 35, 59, 60, 63 berbeda antartabel PDF;
  kunci di fixture didukung isi bacaannya, jadi tidak diubah. Atas persetujuan user, 8 tempat disamakan dengan audio (tanpa
  mengubah kunci): petunjuk 問題3 dan 問題5, 課題理解 5番 pilihan 1 (賞味期限), 即時応答 4番, 7番 (soal dan pilihan 3), 10番, 11番
- [x] N1 2017-07, 2017-12, 2018-07, 2019-07, 2021-07, 2021-12 (35 soal per paket) dan 2022-12, 2023-07, 2024-07, 2024-12
  (30 soal per paket): audio per soal, transkrip, dan pembahasan (ditulis offline, diaudit Claude, belum didengar atau dibaca
  ulang manusia) sudah di-seed (2026-12-29). Atas persetujuan user: 1 kunci (2019-07 即時応答 3番, 2 → 1; dua tabel kunci di PDF
  berbeda, isi audio mendukung 1), 22 teks soal/pilihan disamakan dengan audio, 15 petunjuk mondai dilengkapi, 18 label
  統合理解 (「質問1：」/「質問2：」), dan 2 bacaan di pembahasan 2019-07 (多角的, 極力)
- [ ] Didengar manusia: 2023-07 即時応答 5番 (かな/から, m4 02:21), 2024-07 ポイント理解 6番 (transkrip hanya dari audio), dan
  2024-12 (rekaman teredam; sebagian kalimat transkrip hanya bersandar pada naskah)
- [x] N1 2022-07 (35 soal CHOUKAI: 6/7/6/13/3), paket N1 terakhir: semua kunci (68 soal tulis dan 35 choukai) cocok dengan
  tabel di booklet; audio per soal, transkrip, dan pembahasan sudah di-seed (2026-12-29). Atas persetujuan user: gambar
  課題理解 6番 (label ア/イ/ウ) dipasang dari booklet, 即時応答 3番 pilihan 1 diberi 「ええ、」, petunjuk 問題5 dilengkapi, dan label
  「質問1：」/「質問2：」 ditambahkan. Dengan ini ke-13 paket N1 punya audio per soal
- [ ] Gambar 課題理解 6番 N1 2022-07 masih hitam putih; ganti ke gaya neo-brutalism bila user sudah membuatnya
- [x] N5 2024-07: transkrip 24 soal choukai dan pembahasan 91 soal sudah di-seed (2026-12-30). Naskah cetaknya tidak ada, jadi
  transkrip disusun dari audio atas persetujuan user; kunci, teks soal, dan gambar choukai cocok dengan audio, isi soal tidak berubah
- [ ] Didengar manusia: transkrip N5 2024-07, terutama 課題理解 5番 dan ポイント理解 3番 (penentuan pembicara) serta ポイント理解
  1番 dan 5番 (kalimat penegasan pendek)
- [x] Schema `QuestionAudioTranscript`, kontrak fixture reviewed, dan importer idempotent
  `seed:question-transcript` yang tidak mengubah ID/data pengerjaan soal
- [x] Script OCR PDF/PNG → staging ignored dan script apply reviewed → fixture; default
  `ag/gemini-3.8-flash` dengan reasoning effort `high`, resumable per batch
- [ ] Jalankan pilot OCR nyata satu batch N5, audit hasilnya, lalu sinkronkan fixture → database
- [ ] Generator pembahasan CHOUKAI khusus dengan transkrip yang sudah diaudit, audio per soal,
  dan seluruh gambar terkait sebagai konteks multimodal
- [ ] Transkrip audio CHOUKAI (1.494 soal) — prasyarat pembahasan; kerjakan per paket dan jangan
  menulis hasil OCR langsung ke fixture/database sebelum audit

## Fase 8.7 — Berbagi Catatan & Diskusi Publik per Soal

Dokumen modul: `docs/module/question-comment.md`. Satu tabel `QuestionComment` dipakai untuk
catatan pribadi sekaligus thread publik — yang dibagikan adalah record yang sama, bukan salinan,
supaya edit tidak perlu disinkronkan antar tabel.

- [x] Schema: `enum CommentVisibility`, kolom `visibility` (default `PRIVATE`), `sharedAt`,
  `deletedAt`, dan self-relation `parentId` + index pendukung
- [x] Migration SQL tulis tangan `20260925120000_question_comment_public_discussion` +
  `prisma migrate deploy` (bukan `migrate dev` — shadow DB Supabase)
- [x] `sharedAt` sebagai penentu keanggotaan thread publik, bukan `visibility`: root yang
  di-unshare tetap tampil sebagai tombstone selama masih punya balasan
- [x] Tidak pernah hard delete — `deleteQuestionCommentAction` hanya mengisi `deletedAt`, supaya
  balasan user lain tidak ikut musnah
- [x] Tombstone dibersihkan di layer query (`toDiscussionRoot`), bukan di JSX: teks, gambar, dan
  identitas penulis root yang dihapus/disembunyikan tidak pernah ikut terkirim ke browser
- [x] Balasan maksimal satu tingkat; membalas balasan menambah balasan pada root yang sama dengan
  mention `@nama`. Thread yang root-nya mati menjadi arsip read-only
- [x] Flag terpisah `FEATURES_QUESTION_DISCUSSION` (otomatis mati bila `FEATURES_QUESTION_COMMENT`
  mati) sebagai kill switch konten publik tanpa mematikan catatan pribadi
- [x] Halaman hanya memuat jumlah entri (`getQuestionDiscussionCounts`); thread diambil lazy saat
  sheet dibuka. Sengaja tidak di-`unstable_cache` — isinya berubah tiap balasan
- [x] `/discussion/[commentId]` — permalink ala forum, guest bisa baca. `commentId` berupa balasan
  di-redirect ke root dengan anchor `#comment-<id>`
- [x] `/discussion` `noindex` via metadata layout + `disallow` di `robots.ts` selama belum ada
  moderasi
- [x] Diterapkan di mode baca dan `/result/[attemptId]/detail`
- [ ] Verifikasi manual dua akun (user): bagikan catatan dari akun A, baca dan balas dari akun B,
  lalu uji unshare dan hapus — pastikan balasan tetap ada dan isi root tidak bocor
- [x] Moderasi — selesai di Admin Dashboard tahap 5
- [x] Rate limit posting — Redis fixed window (8/menit, 60/jam, 300/hari per user) sejak 2 Oktober 2026
- [ ] Notifikasi balasan — masih terbuka, lihat Admin Dashboard tahap 5
- [x] Pembersihan asset Cloudinary — diputuskan **di luar scope**: takedown hanya mengubah record
  database, file asli tidak dihapus

## Admin Dashboard (`/admin`)

Rancangan lengkap: `docs/module/admin.md`. Role statis `USER`/`ADMIN` saja — tanpa permission
granular, tanpa tabel role/permission. Urutannya mengikat: tahap 1 adalah prasyarat semua
tahap lain, dan tahap 2–3 menutup gap konten yang paling menyakitkan bila scope perlu dipotong.

### Tahap 1 — Role & Fondasi (prasyarat)

- [x] Schema: `enum UserRole { USER ADMIN }` + `User.role` default `USER` + `@@index([role])`
- [x] Migration SQL tulis tangan `20260925150000_user_role` + `prisma migrate deploy` (jangan
  `migrate dev` — shadow DB Supabase). Ledger di `docs/operations/migrations.md`
- [x] `npm run user:role -- --email <email> --role ADMIN` (`prisma/set-user-role.mjs`) —
  **bukan** lewat UI, dan bukan model "user pertama jadi admin". Menolak demote admin terakhir;
  `--list` menampilkan admin saat ini
- [x] `src/lib/auth.ts`: `getSessionUser()` dan `requireAdmin()`. Role dibaca dari database per
  request (dibungkus `cache()`), **tidak** dimasukkan ke payload JWT (JWT berlaku 7 hari → demote
  tidak akan langsung berlaku)
- [x] `requireAdmin()` melempar `notFound()`, bukan redirect ke login, supaya keberadaan area
  admin tidak bocor — guest dan user biasa mendapat 404 yang identik
- [x] `/admin` sengaja **tidak** didaftarkan di `src/proxy.ts` — proxy hanya tahu "ada session"
  sehingga guest di-redirect ke `/login?next=/admin` (membocorkan bahwa route itu ada) sementara
  user biasa dapat 404. Guard di layout memberi 404 identik untuk keduanya
- [x] `src/app/admin/layout.tsx` memanggil `requireAdmin()` + `AdminSidebar` terpisah dari route
  group `(dashboard)`, `robots: noindex`
- [x] Placeholder jujur untuk 8 area yang belum dikerjakan, supaya sidebar tidak 404 dan statusnya
  terbaca (`AdminPlaceholder`). Hapus tiap placeholder saat tahapnya selesai
- [x] Perbarui `docs/project-rules.md` §4 — catatan "role hierarchy memerlukan persetujuan
  terpisah" sudah tidak berlaku
- [x] `/admin` overview: paket & soal per level, cakupan pembahasan, antrean `answerKeyDoubt`,
  pembahasan AI belum direview, user, attempt 7 hari, entri diskusi baru, dan status katalog deck.
  Sengaja tidak di-cache — halaman ini justru dibuka untuk melihat kondisi terkini
- [ ] Perbandingan "fixture di repo vs paket di database" belum ada: membaca
  `src/test-package-data/` saat runtime tidak aman di Vercel (hanya file yang ter-trace ikut
  ter-bundle). Selesaikan bersama layar import di Tahap 2, mis. lewat manifest yang di-generate

### Tahap 2 — Bank Soal

- [x] `/admin/test-package` — daftar per level dengan pencarian nama, plus cakupan pembahasan per
  paket. Kolom mondai dan sesi dipisah, karena label "SESI UJIAN" di halaman publik sebenarnya
  menghitung blok mondai
- [x] `/admin/test-package/[id]` — detail per mondai: daftar soal, kunci, status pembahasan,
  penanda context/gambar/audio, dan peringatan bila ada `answerKeyDoubt`
- [x] `/admin/test-package/import` — upload atau tempel JSON, divalidasi kontrak yang **sama
  persis** dengan CLI, dengan daftar issue per path bila gagal
- [x] Kontrak dan logika import diekstrak jadi modul bersama supaya CLI dan admin tidak punya
  salinan masing-masing: `prisma/test-package-contract.mjs` (kontrak zod murni, bebas `node:*`
  supaya dapat ikut ter-bundle) dan `prisma/import-test-package.mjs` (transaksi tulis, menerima
  client Prisma sebagai argumen). `test-package-fixture.mjs` kini hanya helper filesystem CLI
- [x] Guard import tetap berlaku karena memang jalur kode yang sama: advisory lock per nama paket,
  satu paket satu transaksi, paket parsial diblokir, replacement ditolak bila sudah punya attempt
- [x] `/admin/question/[id]` — editor soal: `questionText`, teks/gambar tiap pilihan,
  `questionAnswer` lewat radio, dan `instruction` mondai. Markup diingatkan di UI. Pilihan
  di-update lewat id yang sudah ada, tidak dihapus-lalu-dibuat-ulang
- [x] Upload/ganti media soal ke R2. Editor menampilkan preview dan melakukan PUT langsung ke
  folder paket (per 10 Oktober 2026: 227 context audio, 1 context image, 144 question image,
  68 answer image, dan 0 `questionAudio`)
- [x] `/admin/context/[id]` — editor wacana bersama: teks serta uploader gambar/audio, dengan
  pratinjau media dan daftar soal yang memakainya. Memperingatkan bahwa perubahan terasa di
  semua soal itu sekaligus, dan menolak context yang tidak punya teks, gambar, maupun audio —
  aturan yang sama dengan kontrak fixture
- [x] Halaman paket menampilkan daftar wacana bersama (sebelumnya diambil query tetapi tidak
  pernah dirender) dan kolom pembahasan menjadi tautan, termasuk saat pembahasannya belum ada
- [x] Mengubah kunci jawaban ikut menurunkan ulang `QuestionExplanationChoice.isCorrect`.
  Sebelumnya tidak, sehingga pembahasan akan menyorot pilihan yang salah sebagai jawaban benar
- [x] Hapus paket — konfirmasi dengan mengetik ulang nama paket, dan ditolak bila paket sudah
  punya attempt (aturan yang sama dengan `npm run test-package:delete`)
- [x] Setiap mutasi memanggil `testPackageList`, `practiceCatalog`, `testPackageDetail(id)`, dan
  `testPackageQuestions(id)`
- [x] Export PDF lembar soal + lembar jawab (13 November 2026) — panel di
  `/admin/test-package/[id]` dengan checkbox branding, membuka route handler
  `/admin/test-package/[id]/print` yang memanggil dialog cetak browser. Renderer murni di
  `src/features/admin/test-package/print/` (aturan cetak 聴解, furigana, penomoran, branding;
  rincian di `docs/module/admin.md`), dites `print/render.test.ts`. Hasil N5 2024-07 identik
  dengan contoh PDF yang direview; N1/N2 dicek visual (統合理解, lembar jawab dua kolom per sesi)
- [x] Export kunci jawaban (14 November 2026) — tombol kedua di panel yang sama,
  `?document=answer-key`: 正答表 satu halaman berupa lembar jawab dengan jawaban benar dihitamkan,
  query terpisah `getAnswerKeyTestPackage`. Ke-91 kunci N5 2024-07 dicocokkan dengan DB
- [ ] Uji manual export PDF di browser oleh admin (Chrome: dialog cetak, "Simpan sebagai PDF",
  lembar soal dan kunci jawaban, dengan dan tanpa branding)

### Tahap 3 — Pembahasan Soal

- [x] `/admin/explanation` — empat antrean: `missing`, `unreviewed` (`source = AI` dan
  `reviewedAt` null), `doubt` (`answerKeyDoubt`), dan `reviewed`. Ada ringkasan cakupan per paket
  supaya operator tahu file fixture mana yang perlu digarap
- [x] **Dibatalkan — tidak bisa dibangun seperti yang direncanakan.** `gen:explanation` membaca
  dan menulis file fixture di `src/test-package-data/` dan tidak menyentuh database sama sekali,
  jadi hasilnya harus ikut masuk repository. Menjalankannya dari aplikasi ter-deploy mustahil:
  filesystem Vercel read-only dan ephemeral. Layar antrean menampilkan perintah CLI yang perlu
  dijalankan, bukan tombol yang tidak mungkin bekerja
- [x] `/admin/explanation/[questionId]` — editor `summary`, `detail`, `translation`, `keyPoints`,
  dan alasan per pilihan, dengan soal + pilihan + kunci ditampilkan sebagai konteks dan tombol
  "Berikutnya" untuk bergerak di dalam antrean yang sama
- [x] Alasan per pilihan wajib empat atau nol, mengikuti aturan fixture. `isCorrect`
  didenormalisasi dari kunci jawaban saat menulis, sama seperti seed
- [x] Approval mengisi `reviewedAt` dan menaikkan `source` `AI` → `HUMAN`. `IMPORTED` dibiarkan
  karena itu provenance. Menyimpan tidak sama dengan menyetujui, dan UI menyatakannya
- [x] Approval ditolak selama `answerKeyDoubt` masih aktif — menyetujui pembahasan atas kunci yang
  belum diperiksa berarti mengesahkan yang belum ditinjau
- [x] "Batalkan persetujuan" mengosongkan `reviewedAt` tetapi tidak mengembalikan `source` ke AI:
  teksnya sudah pernah dilihat dan mungkin disunting manusia
- [x] Layar `answerKeyDoubt` menampilkan `answerKeyDoubtNote` dan menautkan ke editor soal. Aksi
  "kunci sudah diperiksa" menutup penandanya; mengubah kunci jawabannya sendiri tetap di editor
  soal, supaya perubahan data soal tidak tersembunyi di layar pembahasan
- [x] Antrean `missing` memberi tahu berapa banyak sisanya CHOUKAI. Per 25 September 2026
  **seluruh 1.417 soal tanpa pembahasan adalah CHOUKAI** — tertahan transkripsi audio, bukan
  kapasitas review, jadi mengejarnya lewat layar ini tidak akan menggerakkan angkanya

### Tahap 4 — Konten Lain

- [x] `/admin/article`, `/admin/article/new`, `/admin/article/[id]` — CRUD artikel, editor body JSON
  tervalidasi `ArticleBodySchema` (schema yang sama dengan halaman publik), ringkasan jumlah blok
  per tipe, filter status, dan pencarian judul/slug/kategori
- [x] `bodyText` di-regenerate otomatis dari body lewat `articleBodyToPlainText()`
  (`src/features/article/lib/body-text.ts`). Salinan fungsi ini ada di `prisma/seed-articles.mjs`
  karena script .mjs tidak dapat mengimpor TypeScript — keduanya harus diubah bersamaan
- [x] Kelola `ArticleTag`/`ArticleTagLink` (tag baru dibuat otomatis, slug diturunkan supaya ejaan
  berbeda tidak jadi dua baris), toggle `isFeatured`, dan `publishedAt` otomatis
- [x] Invalidasi `articleList` + `articleFacets` + `articleDetail` tiap mutasi; slug lama ikut
  diinvalidasi saat slug berubah
- [x] Transisi `ArticleStatus` DRAFT → PUBLISHED → ARCHIVED dari form maupun langsung di baris
  daftar. Tanggal terbit pertama dipertahankan saat artikel diterbitkan ulang
- [x] Hapus artikel tersedia tetapi konfirmasinya mengarahkan ke Archived, karena hard delete ikut
  menghapus interaction user lewat cascade
- Butir `/admin/flashcard-deck` di bawah **dihapus 1 Oktober 2026** bersama perombakan flashcard
  (Fase 8.12) dan dipertahankan sebagai riwayat.
- [x] `/admin/flashcard-deck`, `/new`, `/[id]` — CRUD deck dan note, toggle `isPublished`, atur
  `order`, dan `license` wajib terisi dengan penjelasan kenapa (CC BY-SA mengikat atribusi)
- [x] Field note dirender dari definisi kanonik `FLASHCARD_NOTE_TYPES`, bukan daftar yang ditulis
  ulang; validasi field wajib dan cloze `{{c1::}}` memakai helper yang sama
- [x] `noteType` terkunci selama deck masih berisi note — jumlah dan arti field-nya berbeda per
  tipe, jadi menggantinya akan membuat field lama salah tafsir
- [x] `guid` hanya dapat diisi saat membuat note, tidak saat menyunting: guid adalah kunci
  deduplikasi salinan user (`sys:<slug>:<guid>`), dan mengubahnya menghasilkan kartu duplikat
  dengan progres kosong
- [x] UI menyatakan bahwa deck bawaan **disalin** saat user menambahkannya, jadi edit maupun
  penghapusan tidak menyentuh koleksi user yang sudah ada
- [x] Peringatan bahwa `npm run seed:flashcard-deck` memperlakukan file sebagai sumber kebenaran
  dan **menghapus** note yang tidak ada di dalamnya, sehingga penyuntingan lewat UI hilang pada
  seed berikutnya
- [x] Tombol **Fixture** mengunduh isi deck dalam bentuk `src/flashcard-deck-data/<slug>.json`
  untuk ditimpakan ke repository — ini yang menutup lingkaran antara UI dan seed. Diverifikasi:
  hasil export lolos `npm run seed:flashcard-deck:check`

### Tahap 5 — Moderasi Diskusi Publik

Naik prioritas karena fitur berbagi catatan + balasan membuat `QuestionComment` menjadi
satu-satunya konten buatan user yang terlihat publik, termasuk oleh guest.

- [x] `/admin/moderation` — antrean seluruh entri yang pernah dibagikan (`sharedAt != null`), root
  maupun balasan, terbaru dulu, dengan filter status dan pencarian isi/nama penulis. Dibatasi 100
  entri; pagination belum ada
- [x] Action takedown admin **terpisah** di `src/features/admin/moderation/actions.ts`;
  `requireOwnLiveComment()` milik user tidak disentuh
- [x] Sembunyikan root (`visibility = PRIVATE`) dan takedown (`deletedAt`) oleh admin — tidak
  pernah hard delete. Sengaja tidak ada kebalikan dari "sembunyikan": menerbitkan ulang catatan
  orang lain bukan keputusan admin
- [x] Pulihkan takedown, **hanya** untuk entri yang dihapus admin. Entri yang dihapus pemiliknya
  ditolak dengan pesan eksplisit
- [x] Takedown menyembunyikan lampiran lewat record database saja — file asli di Cloudinary
  **tidak** dihapus (di luar scope admin). Jumlah lampiran ditampilkan di antrean beserta
  keterangan ini
- [x] Riwayat kontribusi publik per user: klik nama penulis memfilter antrean dan menampilkan
  ringkasan (jumlah catatan, balasan, dan berapa kali kena takedown)
- [x] Rate limit pembuatan catatan/balasan — Redis fixed window `COMMENT_WRITE_RATE_LIMITS`
  (2 Oktober 2026, bersama catatan kata flashcard), bukan bucket `AuthRateLimit`
- [x] Buka `/discussion` untuk mesin pencari (2 Oktober 2026), sekaligus `/flashcard/discussion` dan
  diskusi di halaman pola bunpou. Halaman diskusi tanpa entri `noindex, follow`; halaman yang
  berisi masuk sitemap. `robots.txt` di-prerender saat build → butuh redeploy
- [ ] Notifikasi balasan (diserahkan dari Fase 8.7, tetapi bukan fitur admin — aplikasi belum
  punya sistem notifikasi sama sekali; putuskan apakah masuk scope atau jadi fase tersendiri)
- [x] `QuestionComment.deletedById` — migration `20260925180000_comment_deleted_by`. Bukan opsional
  pada akhirnya: tanpa itu pemulihan tidak dapat membedakan takedown admin dari hapusan pemilik.
  Baris lama dibackfill sebagai hapusan pemilik
- [x] Suspend posting diskusi per user (2 Okt 2026) — `User.postingSuspendedAt`/`Reason`/`ById`,
  migration `20261002140000_user_posting_suspension`. Ditegakkan di semua action tulis publik
  (`checkPublicPostingAllowed`, dijaga `posting-suspension.test.ts`); catatan privat, hapus, dan
  tarik ke privat tetap bisa. Form diskusi diganti keterangan "Akun dibatasi". Panel `#posting` di
  `/admin/user/[id]` (alasan wajib, tidak bisa suspend diri sendiri, audit log), pintasan dari
  baris penulis `/admin/moderation`, filter "Posting dibatasi" di daftar user. Ikut dikosongkan
  `anonymizeAccount` dan ikut di export data akun
- [ ] Verifikasi manual (user) suspend posting setelah `migrate deploy` — lihat ledger migration
- [x] Peringatan saat `FEATURES_QUESTION_DISCUSSION` mati ditampilkan di halaman moderasi (dan
  `FEATURES_ARTICLE` di halaman artikel): layar admin tetap dapat dipakai saat modul publiknya mati
- [x] Thread dan hitungannya sengaja tidak di-cache dan tidak punya tag di `CACHE_TAGS` — aksi
  moderasi tidak memanggil invalidasi apa pun

### Tahap 6 — User & Akun

- [x] `/admin/user` — daftar dengan pencarian nama/email/username dan filter: semua, admin, belum
  verifikasi, punya Google, menunggu dihapus
- [x] Filter "terakhir aktif" **tidak dibuat**: tidak ada kolom `lastActiveAt`, dan aktivitas
  session hidup di Redis sehingga tidak dapat di-query massal. Sebagai gantinya detail user
  menampilkan attempt terakhir, yang memang tersimpan di database
- [x] `password` (termasuk hash) dan isi `AuthToken` tidak pernah masuk `select` mana pun.
  "Punya password atau tidak" dijawab dengan `count`, token hanya dihitung. Diverifikasi dengan
  memindai HTML halaman detail: tidak ada pola hash bcrypt maupun tokenHash
- [x] `/admin/user/[id]` — promote/demote role, dengan dua penjagaan: admin tidak dapat
  menurunkan dirinya sendiri (role dibaca per request, jadi ia langsung kehilangan akses tanpa
  jalan kembali dari UI), dan admin terakhir tidak dapat diturunkan — aturan yang sama dengan
  `npm run user:role`
- [x] Revoke session lewat `listUserSessions`/`revokeUserSession`/`revokeAllUserSessions` di
  `src/lib/auth.ts`; tidak ada key Redis yang disentuh langsung. Mencabut session yang sedang
  dipakai admin itu sendiri ditolak, dan "cabut semua" atas akun sendiri menyisakan session ini
- [x] Reset bucket `AuthRateLimit` lewat `clearAuthRateLimits()`, yang menurunkan HMAC dengan
  fungsi yang sama seperti saat bucket dikonsumsi
- [x] Bucket beridentitas IP sengaja tidak ikut: alamat IP mentah memang tidak pernah disimpan,
  jadi bucket itu tidak dapat ditemukan dari sisi user dan hilang sendiri setelah jendelanya lewat.
  UI menyatakan batasan ini
- [x] Lihat dan batalkan `deletionRequestedAt` / `deletionScheduledFor`, lalu invalidasi
  `profileAccount`. Admin hanya dapat membatalkan, tidak pernah menjadwalkan: meminta penghapusan
  akun adalah keputusan pemiliknya

### Tahap 7 — Conversation & Operasional

- [x] `/admin/conversation` — agregat 30 hari, ringkasan session per status, dan tabel
  `ConversationQuota` per user per hari: turn, detik audio, token
- [x] Turn dengan `moderationFlagged = true`, 50 terbaru
- [x] Hitungan session dengan `retentionExpiresAt` lewat tetapi transcript-nya masih tersimpan
- [ ] Aksi membersihkan retensi yang lewat — baru dilaporkan, belum ada tombolnya
- [x] Transcript hanya ditampilkan bila `transcriptRetained = true`. Penyaringannya di layer
  query, bukan di JSX: kalau hanya disembunyikan di komponen, isinya tetap ikut terkirim dalam
  payload halaman
- [x] `/admin/ops` — status seluruh `FEATURES_*` read-only, dengan alasan kenapa read-only
- [x] Tombol invalidasi manual untuk tag global (`testPackageList`, `practiceCatalog`,
  `articleList`, `articleFacets`, `flashcardSystemCatalog`). Tag per-entitas sengaja tidak
  ditawarkan: butuh id dan sudah diinvalidasi otomatis oleh action yang mengubah entitasnya
- [x] Tabel `AdminAuditLog` (aktor, nama aktor sebagai snapshot, aksi, target, ringkasan,
  timestamp) — migration `20260925210000_admin_audit_log`. `actorId` SET NULL supaya menghapus
  akun admin tidak ikut menghapus jejaknya
- [x] Seluruh 18 action admin yang bermutasi mencatat ke audit log. Untuk aksi yang menulis ke
  database, lognya ada di transaksi yang sama sehingga tidak pernah ada mutasi tanpa catatannya;
  untuk aksi berefek di Redis (cabut session, reset rate limit) lognya ditulis setelahnya dan
  kegagalannya tidak membatalkan aksi yang sudah terjadi
- [x] Layar riwayat di `/admin/ops`

### Verifikasi

- [x] Guard diuji lewat HTTP pada dev server: guest → `/admin`, `/admin/user`, `/admin/ops` semua
  404 (tanpa redirect ke login); user login berrole `USER` → 404 di `/admin` tetapi 200 di
  `/dashboard`; setelah promote ke `ADMIN` **dengan cookie session yang sama** → 200
- [x] Promote berlaku seketika tanpa login ulang, membuktikan role tidak diambil dari JWT
- [ ] Demote diuji dengan cara yang sama (kebalikannya) setelah ada admin kedua
- [x] Setiap Server Action admin (artikel dan moderasi) memanggil `requireAdmin()` sendiri, tidak
  bergantung pada layout
- [x] Antrean moderasi diuji lewat HTTP dengan data uji: root tampil dengan tombol sembunyikan +
  takedown, balasan hanya takedown (tidak punya toggle visibility sendiri), entri yang dihapus
  pemilik tanpa tombol pulihkan, dan entri hasil takedown admin dengan tombol pulihkan beserta nama
  admin yang menghapusnya. Data uji sudah dibersihkan
- [ ] Uji manual dua akun untuk alur artikel: buat draft, terbitkan, ubah slug, arsipkan (user)
- [x] Data-leak: query/komponen admin terpisah dari jalur exam; `QUESTION_EXPLANATION_SELECT`
  tidak dilonggarkan demi admin (3 Oktober 2026). Admin memakai select sendiri dan tidak
  mengimpor modul exam/latihan/result; bentuk select dan arah impor dikunci
  `src/lib/answer-key-guard.test.ts`
- [x] Unit test minimal untuk aksi destruktif: import paket, hapus paket, takedown komentar
  (3 Oktober 2026). `src/features/admin/test-package/actions.test.ts` (import, hapus) dan
  `src/features/admin/moderation/actions.test.ts` (takedown, sembunyikan, pulihkan), memakai
  Prisma tiruan lewat `vi.mock` tanpa koneksi database. Yang dijaga: non-admin 404 sebelum query,
  zod, audit di transaksi yang sama, tag cache, penolakan paket ber-attempt, import gagal tanpa
  tulisan sebagian, takedown soft delete, dan pemulihan hanya untuk takedown admin
- [ ] `npm run verify` lulus

## Migrasi Storage — Cloudinary → Cloudflare R2 (S3-compatible)

Ruang lingkup mencakup uploader user (avatar profil dan lampiran gambar komentar) serta seluruh media
bank soal. Detail operasional ada di `docs/operations/storage.md`.

- [x] Install `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`, copot package `cloudinary`
- [x] Env `CLOUDINARY_*` diganti `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
  `R2_BUCKET`, `R2_PUBLIC_BASE_URL` di `src/constants/index.ts`, `.env.example`, dan
  `.github/workflows/quality.yml`
- [x] `src/constants/storage.ts` — batas ukuran, dimensi, dan content-type yang dipakai bersama
  client dan server (tidak boleh dari `@/constants` yang mem-parse `process.env`)
- [x] `src/lib/r2.ts` menggantikan `src/lib/cloudinary.ts`: presign PUT, HeadObject, DeleteObject
- [x] `src/lib/storage-keys.ts` — pola object key dan parser header WebP, bebas env agar bisa diuji
- [x] Presigned PUT mengikat `content-type` **dan** `content-length` lewat `signableHeaders`
  (presigner S3 menandai content-type unsignable secara default), sehingga R2 sendiri yang menolak
  tipe/ukuran di luar batas — batas tidak lagi bergantung pada validasi client
- [x] Avatar di-crop tengah dan di-resize ke 512x512 WebP di browser via Canvas, pengganti
  `c_fill,g_auto,h_512,w_512` milik Cloudinary yang tidak ada padanannya di R2
- [x] Verifikasi avatar server-side tanpa Admin API: HeadObject untuk tipe dan ukuran, lalu 64 byte
  pertama dibaca untuk memastikan dimensi benar-benar 512x512
- [x] Action `getAvatarUploadSignatureAction` → `createAvatarUploadAction`, dan
  `getCommentImageUploadSignatureAction` → `createCommentImageUploadAction`, keduanya divalidasi zod
- [x] `src/app/api/cloudinary/signature/route.ts` dihapus — duplikat server action dan tidak punya
  pemanggil
- [x] Redis sorted set pending avatar pindah key ke `{REDIS_PREFIX}:r2:pending-avatars`
- [x] Aset lama tetap dibaca: URL Cloudinary diterima saat komentar disunting, dan `avatarPublicId`
  warisan dilewati saat penghapusan (`destroyManagedAvatar` → `"skipped"`)
- [x] 440 referensi media pada 48 fixture bank soal dipindahkan ke key immutable R2, diverifikasi
  lewat `HeadObject` dan SHA-256 public-CDN readback, lalu disinkronkan ke database lewat mode
  `seed:question-media` yang tidak menyentuh teks atau kunci jawaban (10 Oktober 2026)
- [x] Renderer soal tetap memakai `<img>`/`<audio>` native agar file dibaca langsung dari CDN R2,
  bukan proxy image Vercel; dijaga `src/lib/question-media-delivery.test.ts`
- [x] Cache mode baca dinaikkan ke `test-package-questions-v2` dan mendapat tag global
  `test-package-question-bank` untuk migrasi batch berikutnya

### Bug yang ikut diperbaiki

- [x] `isManagedAvatarPublicId(publicId)` tanpa `userId` selalu `false` karena sisa string masih
  memuat segmen `{userId}/`. Akibatnya `destroyManagedAvatar` selalu melempar dan
  `scheduleAvatarCleanup` selalu keluar lebih awal — penghapusan avatar lama dan cleanup orphan
  tidak pernah benar-benar jalan. Diganti pola regex penuh yang mencocokkan segmen user
- [x] Server menolak `commentImages` yang bukan hasil upload user tersebut; sebelumnya schema hanya
  memeriksa bentuk URL sehingga host mana pun bisa disimpan ke komentar
- [x] Uploader multi-file memakai snapshot `value` lama di dalam loop sehingga upload berurutan
  saling menimpa; hasil kini diakumulasi ke daftar lokal

### Verifikasi

- [x] `npm run lint`, `npm run typecheck`, `npm run test` (236 test, termasuk 12 test baru untuk
  parser header WebP dan pola object key)
- [ ] `npm run build` — butuh kredensial R2 asli di `.env`
- [ ] Uji manual di browser: upload avatar, ganti avatar (file lama terhapus dari bucket), upload
  beberapa lampiran komentar sekaligus, dan sunting komentar lama yang gambarnya masih di Cloudinary
- [ ] CORS bucket R2 dipasang untuk origin produksi dan `http://localhost:3000`
- [ ] Env R2 diisi di Vercel (production/preview/development)

## Fase 8.8 — Username Publik, Mention Relasional, Anonimisasi Akun, Halaman Diskusi

Lanjutan Fase 8.7. Dipicu satu temuan: `QuestionComment.userId` memakai `onDelete: Cascade`
sementara cron penghapusan akun melakukan hard delete `User`, sehingga satu penghapusan akun ikut
memusnahkan balasan pengguna lain pada thread miliknya.

- [x] `User.username` jadi `NOT NULL @unique @db.VarChar(30)` dan berubah peran menjadi **nama
  publik**, bukan kredensial. Jalur login-by-username dihapus — login email saja, supaya handle
  yang tampil di setiap komentar tidak menjadi identifier login semua orang
- [x] Aturan handle ala Instagram di `src/lib/username.ts` (huruf kecil, angka, titik, underscore,
  3–30, titik tidak di ujung/berurutan) + daftar kata terlarang berisi segmen route dan akhiran
  `_deleted`, supaya user hidup tidak bisa menyamar sebagai akun tombstone
- [x] Generate otomatis saat register credential dan Google (`generateUniqueUsername`, suffix acak
  agar jumlah user tidak bocor); editable dari `/profile`
- [x] Migrasi `20260926090000_public_username_and_account_anonymization` — backfill slug dari
  `displayName`, fallback, dedupe, lalu `SET NOT NULL`
- [x] `QuestionComment.userId` diubah dari `Cascade` ke `Restrict`
- [x] Penghapusan akun jadi **anonimisasi** (`anonymizeAccount`): baris `User` bertahan, comment
  di-soft delete jadi tombstone, dan data pribadi yang dulu ikut terhapus cascade (flashcard,
  attempt, practice, kana, article interaction, conversation, token, OAuth) dihapus eksplisit.
  `OAuthAccount` wajib dihapus atau login Google menghidupkan akun kembali
- [x] Username akun terhapus memakai format `<username_lama>_<unix>_deleted` sesuai permintaan
  produk. Handle lama ikut tersimpan, jadi anonimisasinya tidak penuh — dicatat di
  `docs/module/auth.md`. Dipotong agar muat 30 karakter, bentrok diselesaikan dengan salt acak
- [x] `loginAction` menolak akun ber-`anonymizedAt`
- [x] Mention jadi relasi `repliedToId` (SetNull), bukan teks `@nama` di `commentText`. Divalidasi
  harus menunjuk comment hidup di thread yang sama; tidak dirender bila tujuannya dihapus
- [x] `/discussion` (indeks semua diskusi per soal, aktivitas terbaru dulu) dan
  `/discussion/question/[questionId]` (seluruh thread satu soal). `DiscussionQuestionCard` dipakai
  bersama ketiga halaman diskusi
- [x] Nav publik dapat entri "Diskusi" di balik `FEATURES_QUESTION_DISCUSSION`
- [ ] Verifikasi manual (user): ganti username lalu pastikan mention lama ikut berubah; uji
  request deletion sampai cron berjalan dan cek thread tetap utuh
- [x] Setiap relasi personal baru pada `User` wajib ditambahkan ke `anonymizeAccount` — dijaga
  `src/features/auth/lib/anonymize-account.test.ts` (2 Okt 2026): `HANDLED_USER_RELATIONS` mendaftar
  tiap relasi `User` dari `Prisma.dmmf` beserta caranya (dihapus/dikosongkan/dianonimkan/dibiarkan +
  alasan), dan sumber `anonymizeAccount` diperiksa benar-benar memuat `deleteMany`/`updateMany`
  yang di-scope ke user. Relasi baru yang belum terdaftar membuat tes gagal

## Fase 8.9 — Bugfix Hitungan Lembar Jawaban + Hasil untuk Guest

Dua temuan dari testing manual user pada `/exam/[attemptId]/[session]`.

- [x] Bug: soal terakhir yang baru dijawab belum terhitung saat submit ("1 soal belum dijawab"
  padahal sudah penuh), dan baru benar setelah pindah soal. Penyebabnya `answeredMap` di
  `exam-runner.tsx` di-memo dengan dep `[questions, hydrated]` — keduanya tidak berubah saat
  menjawab, jadi seluruh hitungan (badge `n/total`, dialog submit, legend) baru menyegar ketika
  navigasi memicu RSC refetch dan mengganti identitas `questions`. Grid lembar jawaban tidak
  terkena karena memanggil `getAnswer` langsung
- [x] Dep diganti `[questions, getAnswer]`; identitas `getAnswer` berubah setiap jawaban diedit
  karena context value di `exam-provider.tsx` di-memo atas `[answers, hydrated]`
- [x] Fallback "lompat ke soal pertama yang belum dijawab" dipisah jadi `restoredEntryIndex` yang
  sengaja tetap snapshot hydration — kalau ikut reaktif, menjawab soal yang sedang dibuka akan
  menggeser fallback dan melempar user ke soal lain selama URL belum ber-`questionNumber`
- [x] Guest kini melihat hasil: submit session terakhir diarahkan ke `/result/guest`, bukan
  langsung ke mode baca paket
- [x] `getGuestAttemptSummary` di `src/features/result/actions.ts` — menilai di server (kunci
  jawaban tidak pernah ke client), penyebut dari seluruh soal pada scope sehingga session yang
  dilewati terhitung kosong
- [x] `src/features/result/components/guest-result.tsx` mengumpulkan lembar jawaban seluruh
  session dari `sessionStorage` lewat prefix `exam-state-0-`; tidak ada key sama sekali → empty
  state ber-CTA daftar, bukan skor 0%
- [x] UI ringkasan diekstrak ke `ResultSummaryView` dan dipakai bersama `/result/[attemptId]`
  supaya tidak ada dua salinan yang melenceng. Guest tidak mendapat durasi, review per soal,
  riwayat, maupun analitik, dan hasilnya hilang saat tab ditutup
- [x] Helper bersama: `src/features/exam/storage.ts` (key sessionStorage) dan
  `src/features/exam/guest-cookie.ts` (`readGuestExamCookie`, `GUEST_EXAM_COOKIE`)
- [x] Verifikasi: `npm run lint`, `npm run typecheck`, `npm run test` (258 test), dan
  `npm run build` lulus; `/result/guest` terdaftar sebagai route `ƒ`
- [ ] Verifikasi manual (user): jawab soal terakhir lalu submit tanpa pindah soal (Belum = 0);
  buka sesi setengah jadi tanpa `?questionNumber` dan pastikan tidak melompat saat menjawab;
  selesaikan mock penuh sebagai guest dan cek hasil lintas session

### Klaim hasil guest ke akun

Lanjutan permintaan user: CTA login/register pada halaman hasil guest yang langsung mengimpor
pekerjaan lalu membersihkan penyimpanan sementara.

- [x] Temuan yang mengubah rancangan: membawa jawaban di `sessionStorage` melewati auth hanya
  bekerja untuk login. `registerAction` tidak membuat session — user dibuat `emailVerifiedAt: null`
  lalu diarahkan ke `/verify-email`, dan session baru lahir di `confirmEmailAction` yang dipicu dari
  tautan email, hampir selalu di tab baru. `sessionStorage` per-tab, jadi jalur register (justru
  jalur yang paling mungkin dipakai guest) akan selalu kehilangan jawabannya
- [x] Solusi: jawaban dipindahkan ke server saat CTA diklik, sebelum auth, memakai pola
  `google-oauth-state.ts` — token acak di cookie httpOnly + payload Redis ber-TTL 24 jam,
  `getdel` sekali pakai. Cookie dibagi lintas tab sehingga tab dari tautan email tetap bisa
  menyelesaikan impor
- [x] `src/features/result/lib/guest-attempt-stash.ts`, `stashGuestAttemptAction`, dan
  `importGuestAttemptAction`
- [x] `Attempt` hasil impor `COMPLETED` dengan satu row per soal pada scope; `isCorrect` dihitung
  ulang dari kunci, dan cache dashboard/analytics/profile diinvalidasi seperti submit biasa
- [x] Cookie guest kini mencatat `startedAt` saat exam dimulai supaya durasi attempt nyata
- [x] Setelah impor: cookie `jlpt_guest_exam` + titipan dihapus server-side, `sessionStorage`
  dibersihkan client-side, lalu redirect ke `/result/[attemptId]`
- [x] `?import=1` sebagai penanda kembalian auth supaya membuka `/result/guest` sambil login tidak
  mengimpor diam-diam; layar "Menyimpan ke Akunmu" menggantikan empty state selama klaim berjalan
- [x] Verifikasi: guest mengerjakan Choukai N1 lalu menekan CTA — berpindah ke
  `/register?next=%2Fresult%2Fguest%3Fimport%3D1` dan titipan terbukti mendarat di Redis (TTL 24 jam,
  `startedAt` terisi, jawaban utuh). `npm run lint`, `typecheck`, `test`, `build` lulus
- [ ] Verifikasi manual (user): belum diuji dengan akun sungguhan karena butuh kredensial. Perlu
  dicek dua jalur — login (tab sama) dan register (tautan verifikasi email di tab baru) — sampai
  attempt muncul di `/history` dengan durasi wajar dan review per soal terbuka

## Fase 8.10 — SEO Metadata, Preview Share, dan Structured Data

Permintaan user: melengkapi metadata supaya SEO bagus dan tautan yang dishare punya preview.

### Dua bug yang ditemukan saat audit

- [x] **Canonical bocor ke seluruh situs.** Root layout menyetel `alternates.canonical: "/"`.
  Field metadata diwarisi bila segmen di bawahnya tidak menyetelnya, jadi setiap halaman selain
  lima yang punya canonical sendiri memancarkan `<link rel="canonical" href="https://…/">` —
  menyatakan dirinya duplikat homepage dan berhenti diindeks. Canonical dicabut dari root dan
  sekarang selalu per halaman
- [x] **`openGraph` di-merge shallow.** Begitu sebuah halaman menulis `openGraph`, seluruh objek
  dari root dibuang: `siteName`, `locale`, dan **gambarnya** ikut hilang. Homepage dan index
  artikel sudah kehilangan `og:image` sebelum perubahan ini. `opengraph-image` root hanya mengisi
  segmen root, jadi gambar default kini disebut eksplisit lewat `pageMetadata()`

### Fondasi

- [x] `src/lib/seo.ts` — `pageMetadata()` merakit title/description/canonical/OG/Twitter sekaligus
  supaya tidak ada halaman yang menulis `openGraph` mentah lagi; `privateMetadata()` untuk halaman
  yang tidak layak diindeks; flag `ownSegmentImage` bagi segmen yang punya `opengraph-image` sendiri
- [x] `src/lib/json-ld.ts` + `src/components/seo/json-ld.tsx` — builder schema.org dan penyuntiknya
  (`<` di-escape karena judul dari database bisa menutup tag `</script>`)

### Cakupan halaman

- [x] 24 halaman yang sebelumnya tanpa metadata kini punya judul sendiri; yang privat
  (`/exam`, `/result`, dashboard, flashcard deck, sesi latihan, conversation, speaking) `noindex`
- [x] `noindex` dipasang di layout `(auth)`, `(dashboard)`, `/exam`, `/result` supaya route baru di
  bawahnya ikut terlindungi. `robots.txt` saja tidak cukup: URL yang dilink dari luar tetap bisa
  masuk indeks tanpa dirayapi
- [x] `/test-package/[id]` dan `/test-package/[id]/questions` — `generateMetadata` dengan jumlah
  soal, sesi, dan durasi resmi dari `src/features/test-package/queries.ts` (query terpisah dari
  `actions.ts` karena yang di sana memanggil `getSession()` dan akan membatalkan prerender)

### Gambar preview

- [x] `alt` pada `opengraph-image` root (`og:image:alt` sebelumnya kosong) dan `twitter-image.tsx`
  baru supaya `twitter:image` tidak bergantung pada fallback ke `og:image`
- [x] Kartu OG per paket ujian (level, nama, sesi, durasi, jumlah soal) mengikuti pola cover
  artikel. Dua file `opengraph-image.tsx` — segmen anak yang menulis `openGraph` sendiri tidak
  mewarisi gambar dari induknya

### Structured data, manifest, sitemap

- [x] `EducationalOrganization` + `WebSite` (dengan `SearchAction` saat modul artikel hidup) di root;
  `BlogPosting`, `Quiz`, `LearningResource`, dan `BreadcrumbList` di halaman terkait
- [x] Manifest: ikon PNG 192/512 + varian `maskable` lewat `/app-icon/[variant]`. Android
  mengabaikan ikon SVG saat menilai kelayakan install
- [x] Sitemap memuat detail paket dan mode bacanya (6 → 102 URL); `robots.ts` menutup sesi latihan
  dan koleksi flashcard pribadi
- [x] Verifikasi: `lint`, `typecheck`, `test`, `build` lulus; `next start` dicek per halaman —
  canonical benar per URL, `og:image` + `og:image:alt` + `twitter:image` terisi di seluruh halaman,
  JSON-LD terparse, manifest dan sitemap sesuai
- [ ] Verifikasi manual (user): tempel URL produksi ke WhatsApp/X/Facebook debugger dan daftarkan
  sitemap di Google Search Console

## Fase 8.11 — Laporan Pengguna (Report)

Permintaan user: fitur report untuk bug dan hal umum lain, tampil di halaman publik, dengan relasi
non-mandatory ke soal, pembahasan, atau modul lain, supaya tombol "Laporkan" di UI ikut membawa id
yang bersangkutan. Ditampilkan di halaman admin.

Keputusan yang diambil sebelum implementasi: form publik saja (daftar laporan tidak publik), guest
boleh melapor dengan Turnstile, relasi memakai enum `targetType` + FK nullable, kategori dibatasi
oleh target, dan balasan hanya lewat email serta opsional. Rancangan lengkap:
[docs/module/report.md](module/report.md).

### Schema dan data

- [x] Tiga enum + model `Report`, migration `20260926230000_report_inbox` (SQL tulis tangan +
  `migrate deploy`; `migrate dev` tidak dipakai karena shadow database Supabase)
- [x] FK target `questionId`/`articleId`/`commentId` seluruhnya `ON DELETE SET NULL` + snapshot
  `targetLabel` supaya laporan tetap terbaca setelah targetnya dihapus
- [x] `Report_target_columns_check` menolak kombinasi kolom yang salah kabel. Sisi "harus ada"
  sengaja tidak di database: dengan `SET NULL`, CHECK itu akan menggagalkan penghapusan soal
- [x] `Report_reply_shape_check` — `repliedAt` dan `replyMessage` harus terisi bersama
- [x] Tiga partial unique index: satu pelapor yang dikenal hanya boleh punya satu laporan `OPEN` per
  target; pelanggaran `P2002` diterjemahkan menjadi pesan yang jelas
- [x] `anonymizeAccount` mengosongkan `reporterId` + `replyEmail` tanpa menghapus laporannya
- [x] Retensi `replyEmail` 90 hari untuk laporan yang sudah ditutup, dijalankan cron `auth-cleanup`

### Jalur kirim

- [x] Peta kategori per target sebagai satu konstanta yang dipakai form, zod, dan layar admin
- [x] `submitReportAction`: Turnstile (action `report` baru) untuk pengirim tanpa session, rate limit
  per IP/akun lewat bucket `AuthRateLimit` yang sudah ada, target diverifikasi ulang di server, dan
  `targetLabel` dibangun dari baris database — bukan dari client
- [x] Halaman publik `/report` (`noindex, follow`) + tautan footer yang mengikuti flag
- [x] `ReportButton` + dialog di tempat, tanpa navigasi; tidak ada `revalidatePath` pada route exam
  supaya state jawaban dan timer tidak terganggu
- [x] Dipasang di exam runner, latihan cepat, mode baca paket, review hasil, kartu pembahasan,
  halaman artikel, dan thread diskusi (root + balasan, guest juga boleh melapor)
- [x] Transport SMTP diangkat ke `src/lib/mailer.ts` supaya balasan laporan tidak membuat transport
  kedua; template email auth tetap di modul auth

### Sisi admin

- [x] `/admin/report`: tab status, filter target dan kategori, pencarian, 100 baris terbaru
- [x] Aksi `Tinjau`/`Selesai`/`Tolak`/`Duplikat` + catatan internal, masing-masing menulis
  `AdminAuditLog` di transaksi yang sama
- [x] Balasan email opsional: satu kali per laporan, email dikirim sebelum barisnya ditulis, dan isi
  laporan asli tidak pernah dikutip ke dalam email
- [x] Kolom "+N laporan lain di target ini", tautan ke layar perbaikan, dan laporan komentar
  diarahkan ke `/admin/moderation` alih-alih membuat jalur takedown kedua
- [x] Entri sidebar, kartu overview, dan baris "perlu perhatian" di `/admin`

### Verifikasi

- [x] `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` lulus
- [ ] Verifikasi manual (user): kirim laporan sebagai guest (Turnstile) dan sebagai user login, cek
  laporan muncul di `/admin/report`, coba ubah status, lalu kirim satu balasan email dan pastikan
  isi laporan tidak ikut terkutip di email yang diterima

### Yang sengaja ditunda

- [x] Kartu flashcard sebagai target laporan (1 Oktober 2026), lihat subbagian berikut
- [ ] Notifikasi admin saat laporan masuk
- [ ] Halaman status laporan untuk pelapor
- [ ] Lampiran gambar pada laporan
- [ ] `DUPLICATE` yang menunjuk laporan induknya

### Lanjutan: kartu flashcard sebagai target laporan (1 Oktober 2026)

Hambatan lamanya hilang sejak Fase 8.12: kartu user merujuk kata di katalog, jadi satu perbaikan
fixture lalu seed memperbaiki kartu semua user. Keputusan desain (kategori, `onDelete`, dua
migration) ada di [docs/module/report.md](module/report.md).

- [x] Target `FLASHCARD_VOCAB` dan kategori `READING_ERROR`, `MEANING_ERROR`, `EXAMPLE_ERROR`,
  `TAG_ERROR` di migration `20261001150000_report_flashcard_vocab_enum`. Dipisah dari migration
  berikutnya karena nilai enum tidak boleh dipakai di transaksi yang menambahkannya (55P04); diuji
  dengan satu file gabungan yang memang gagal di `migrate deploy`
- [x] Migration `20261001150100_report_flashcard_vocab_target`: kolom `vocabId` (FK ke
  `FlashcardVocab`, `ON DELETE SET NULL` seperti target lain), index, `Report_target_columns_check`
  didefinisikan ulang, dan partial unique index anti-banjir per pelapor
- [x] Peta kategori di `constants.ts`: kartu memakai empat kategori kontennya sendiri plus `BUG` dan
  `OTHER`, tanpa `CONTENT_ERROR`
- [x] `submitReportAction`: label target dibangun server (`Flashcard · <level> · <key>`), kata
  yang dipensiunkan ditolak, dan `FEATURES_FLASHCARD` dicek sebelum Turnstile dan rate limit
- [x] Tombol "Laporkan kartu" di reviewer (hanya setelah sisi belakang dibuka; pintasan keyboard
  mati selama dialog terbuka; sesi belajar tidak ter-reset), daftar kata `/flashcard/deck/[slug]`,
  dan mode coba guest `/flashcard/try/[slug]` dengan Turnstile
- [x] `/admin/report`: chip target kartu flashcard, kategori menyempit sesuai target, panel isi
  kartu sekarang (`VocabCardView`), level, key, dan perintah perbaikan lewat fixture atau
  `gen:flashcard --key --overwrite`, lalu seed; peringatan saat `FEATURES_FLASHCARD` mati
- [x] Ekspor akun kini memuat laporan semua target (sebelumnya tidak memuat laporan sama sekali),
  tanpa status, catatan internal, maupun identitas admin; `anonymizeAccount` sudah mencakup semua
  target
- [x] Unit test: peta kategori dan konstanta sama dengan enum Prisma, `SubmitReportSchema` untuk
  setiap target dan kategori, kontrak migration (CHECK, FK `SET NULL`, dan index anti-banjir untuk
  setiap FK target; nilai `ADD VALUE` tidak dipakai di file yang sama), privasi ekspor dan
  anonymize, serta petunjuk perbaikan (script dan flag yang disebut benar-benar ada)
- [x] Migration dan constraint diuji di PostgreSQL 16 lokal (bukan production): `migrate deploy`
  dari nol, `prisma validate`, `migrate diff` tanpa drift baru, uji CHECK/unique/SET NULL langsung,
  serta antrean admin dan `anonymizeAccount` terhadap data uji
- [x] `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` lulus
- [ ] `npx prisma migrate deploy` (pemilik project), lalu redeploy agar Prisma Client baru aktif
- [ ] Verifikasi manual (user): di reviewer, buka sisi belakang lalu "Laporkan kartu"; pastikan
  Space/Enter/1-4/F di dalam dialog tidak menilai kartu, dan setelah dialog ditutup sesi berlanjut
  dengan hitungan dan Undo yang sama. Laporkan juga dari daftar kata dan dari mode coba sebagai
  guest (Turnstile). Di `/admin/report`, filter "Kartu flashcard", buka isi kartu, ubah status, dan
  coba satu balasan email. Dengan `FEATURES_FLASHCARD=false`, laporan kartu lama tetap terbuka di
  admin

### Lanjutan: laporan admin untuk audit soal (6 Oktober 2026)

- [x] `submitReportAction` melewati semua bucket rate limit (akun dan IP) bila role pelapor `ADMIN`;
  role dibaca dari database lewat `getSessionUser`
- [x] Migration `20261006120000_report_admin_audit`: kolom `Report.fromAdmin` (snapshot role) dan
  ketujuh index anti-banjir dibuat ulang dengan `AND NOT "fromAdmin"`, sehingga admin boleh punya
  beberapa laporan `OPEN` pada target yang sama; test migration memeriksa definisi index terakhir
- [x] `npm run typecheck`, lint modul report, dan test modul report lulus
- [ ] `npx prisma migrate deploy` (pemilik project), lalu redeploy agar Prisma Client baru aktif
- [ ] Verifikasi manual (user): sebagai admin, kirim lebih dari 10 laporan dalam satu jam dan dua
  laporan pada soal yang sama; sebagai user biasa, laporan kedua pada soal yang sama tetap ditolak

## Fase 8.12 — Perombakan Flashcard: Katalog Kosakata Bawaan

Flashcard tidak lagi meniru Anki sebagai koleksi pribadi. Isinya kini satu katalog kosakata JLPT
yang digenerate AI dari daftar kata deck Anki, dengan deck per level, topik, dan kategori.
Keputusan desain dan alasannya ada di `docs/module/flashcard.md`; kontrak datanya di
`docs/seed-flashcard.md`.

### Keputusan yang dikunci (1 Oktober 2026)

- [x] Lisensi konten: Nihongofy. `.apkg` sumber dipakai hanya sebagai daftar kata; arti, contoh
  kalimat, catatan, dan tag ditulis ulang AI; audio tidak dibawa.
- [x] Konten buatan user dihapus (deck sendiri, impor/ekspor, card browser yang mengedit, preset
  per deck, editor deck bawaan di admin).
- [x] Kartu user merujuk katalog, tidak menyalin. Satu kata = satu kartu per user.
- [x] Kata yang sama digabung (beberapa makna dalam satu kartu); kata lintas level masuk level
  termudah; homograf tetap terpisah dan bacaan lainnya disebut di catatan.
- [x] Satu kata boleh ada di beberapa deck (tag), progresnya satu.
- [x] Pengaturan per user: ukuran teks, furigana sisi belakang, dan penjadwalan Anki dengan nilai
  bawaan dari deck options pemilik project; batas harian 20 kartu baru / 9999 review untuk semua
  deck.

### Pekerjaan

- [x] Taxonomy tag `src/flashcard-data/taxonomy.json`: 5 dimensi (level, kelas kata, ragam,
  kategori, topik), 84 tag, 52 deck.
- [x] `npm run flashcard:extract`: daftar kata dari `.apkg` (zip + zstd + SQLite), normalisasi
  furigana Anki, penggabungan, key stabil. Hasil: 6.697 kata.
- [x] `npm run gen:flashcard`: generator isi kartu per batch, validasi per kata dengan retry,
  tanpa menimpa kata yang sudah terisi. Validator markup dipindah ke
  `prisma/japanese-markup-check.mjs` dan dipakai bersama `gen:explanation`.
- [x] `npm run seed:flashcard` (+ `:check`) dan `npm run flashcard:doubts`.
- [x] Skema baru dan migration `20261001120000_flashcard_vocab_catalog` (drop + create, RLS dan
  revoke grant Data API). Diuji di transaksi yang di-rollback dan di schema Postgres sementara.
- [x] Antrean disederhanakan untuk deck datar, ditambah learn ahead 20 menit dan kartu learning
  yang kembali dalam sesi yang sama; opsi review sort `descendingRetrievability` dan `random`.
- [x] Tunda/suspend sebagai kolom (memperbaiki bug lama: kartu tertunda tidak pernah muncul lagi
  dan jadwal aslinya tertimpa); undo memakai snapshot kartu.
- [x] Halaman katalog, deck dengan daftar kata read-only, sesi belajar, pengaturan, statistik,
  dan mode coba guest.
- [x] `.apkg` di-ignore (`*.apkg`, 136 MB).
- [x] Verifikasi: lint, typecheck, 197 unit test, `npm run build`; alur data dan server action
  diuji terhadap Postgres di schema sementara.
- [x] Percepatan generator (1 Okt 2026): satu pool lintas level, bawaan batch 20 dan paralel 6
  (maks 16), progres dan perkiraan sisa waktu, log alasan percobaan ulang. Prompt v3 menurunkan
  kata yang perlu percobaan ulang dari 10-14% ke ±2% (lihat tabel di `docs/seed-flashcard.md`).
  Bug ekstraksi bacaan ganda (お茶 → おおちゃ, 9 kata) diperbaiki dan key-nya dikoreksi sebelum
  seed pertama. Peringatan homograf tidak lagi salah lapor bila bacaan lain ditulis bermarkup.
- [x] Layar belajar (1 Okt 2026): tombol kembali, hitungan Baru/Belajar/Ulang langsung, progress
  bar, jam sesi, dan ringkasan akhir sesi (`lib/session-summary.ts`).
- [x] Kartu dan pengaturan per deck (1 Okt 2026), menggantikan keputusan "satu kata = satu kartu"
  dan "pengaturan per user" di atas: kartu ber-PK `userId + deckId + vocabId`, pengaturan
  penjadwalan di `FlashcardDeckSubscription.config`, batas harian per deck tanpa batas gabungan,
  melepas deck membekukan kartu dan pengaturannya. Migration
  `20261001180000_flashcard_cards_per_deck` mengosongkan data user flashcard (hanya data uji).
  Diuji terhadap Postgres lokal: migration di atas data berbentuk lama, lalu alur deck, jawab,
  batas harian per deck, undo, tunda, suspend, reset, lepas/tambah ulang, dan pengaturan.
- [x] Halaman pengaturan per deck `/flashcard/deck/[slug]/settings` dan alur "tambah deck → atur"
  (1 Okt 2026): tombol Tambahkan membuka pengaturan deck dengan opsi "Pakai bawaan", salin
  pengaturan dari deck lain, tombol Pengaturan dan pemakaian batas harian di halaman deck.
- [x] Statistik per deck di halaman deck (progres, kematangan young/mature, retensi 30 hari,
  perkiraan 7 hari, kata tersulit) dan filter deck di `/flashcard/stats` (1 Okt 2026).
- [x] Perbaikan (2 Okt 2026): kartu yang dijawab Again langsung tampil lagi dan sesi ter-reset.
  Penyebabnya dua: action belajar memanggil `revalidatePath` sehingga halaman belajar dirender
  ulang tiap jawaban, dan antrean server menaruh kartu learning dalam batas learn ahead di depan.
  Diuji di browser (build produksi lokal): sebelum perbaikan kartu yang sama tampil lagi dengan
  "0 dijawab"; sesudahnya kartu lain tampil dulu dan kartu Again kembali setelah 1 menit.

- [x] Catatan dan diskusi per kata (2 Okt 2026): `QuestionComment` dibuat polimorfik (`questionId`
  atau `vocabId`, CHECK tepat satu), Catatanku tampil di sisi belakang kartu, sheet diskusi di
  reviewer tanpa mereset sesi, halaman `/flashcard/discussion` dan `/flashcard/discussion/[vocabId]`,
  ikon di daftar kata deck, konteks kata di moderasi admin dan label laporan, flag
  `FEATURES_FLASHCARD_DISCUSSION`, serta rate limit Redis untuk semua tulisan catatan (soal dan
  flashcard) dan upload gambar. Migration `20261002090000_comment_flashcard_vocab_target` hanya
  menambah kolom. Diuji terhadap Postgres + Redis lokal dan di browser.
- [x] Upvote diskusi (soal, kata, pola) — 2 Okt 2026, migration
  `20261002150000_question_comment_vote`. Tabel `QuestionCommentVote` (PK `commentId + userId`),
  `voteQuestionCommentAction` dengan kuota Redis sendiri (60/jam), aturan `voteRejection`
  (bukan catatan sendiri/privat/tombstone/thread arsip), jumlah lewat `groupBy` + status viewer
  lewat `withViewerVotes` (tidak ada identitas pemberi suara yang terkirim), tombol "Membantu",
  urutan "Terbaru"/"Paling membantu" di `DiscussionThread`, jumlah suara di antrean moderasi,
  ikut `anonymizeAccount` dan export akun. Rancangan di
  `docs/module/question-comment.md#upvote`.
- [ ] Verifikasi manual (user) upvote setelah `migrate deploy` — lihat ledger migration

### Langkah tersisa (dijalankan pemilik project)

- [ ] `npx prisma migrate deploy` untuk `20261001180000_flashcard_cards_per_deck` (mengosongkan
  kartu, revlog, langganan, dan pengaturan flashcard semua user).
- [ ] `npx prisma migrate deploy` untuk `20261002090000_comment_flashcard_vocab_target` (hanya
  menambah kolom, tidak mengubah data), lalu `AppConfig.flashcardDiscussion` (default `true`;
  sejak 9 Desember 2026 flag disimpan di database, bukan env Vercel).

- [x] `npx prisma migrate deploy` (1 Okt 2026).
- [x] Commit dan deploy kode flashcard baru dengan flag mati (sampai PR #50).
- [x] `npm run gen:flashcard`: 6.722 kata terisi.
- [x] Kata bertanda ragu ditinjau lewat `npm run flashcard:doubts` dan `npm run fix:flashcard-doubts`
  (perbaiki, generate ulang, atau pensiunkan duplikat); tidak ada yang tersisa.
- [x] `npm run seed:flashcard`: 6.720 kata aktif, 52 deck tampil (terkecil 13 kata).
- [ ] Uji manual di browser dengan data asli: tambah deck (langsung ke pengaturan deck), belajar
  (learning step 1m → 2h muncul lagi tepat waktu), kata yang sama di dua deck sebagai dua kartu,
  batas harian per deck, undo, tunda, suspend, reset, salin pengaturan antar deck, lepas dan
  tambah ulang deck, statistik, ringkasan sesi, dan mode coba guest.
- [ ] Nyalakan `AppConfig.flashcard` di database (berlaku ≤60 detik, halaman statis ≤1 jam/24 jam).

## Fase 8.13 — Modul Bunpou (文法)

Katalog pola kalimat bawaan di `/bunpou`, diisi dari slide yang dikumpulkan pemilik project.
Rancangan: `docs/module/bunpou.md`; kontrak data: `docs/seed-bunpou.md`.

### Keputusan yang dikunci (1 Oktober 2026)

- [x] Route `/bunpou`, publik untuk guest, flag `FEATURES_BUNPOU`.
- [x] Slide hanya acuan daftar pola dan level (level = folder slide); penjelasan dan contoh
  ditulis ulang AI. Pipeline dua langkah: ekstraksi vision (`ag/gemini-3.8-flash`, high) lalu
  generate isi (`cx/gpt-5.6-terra`, high).
- [x] Satu entri per makna, dengan level per makna; makna lain dari bentuk yang sama
  dikelompokkan lewat `family` dan tampil sebagai tab.
- [x] Perbandingan pola mirip disimpan sebagai data terpisah. Anggota kelompok ditentukan
  manusia, isinya dirancang AI, dan hanya yang sudah ditinjau yang terbit.
- [x] Sambungan terstruktur memakai bentuk baku dari taxonomy.
- [x] Fase B: tautan soal bunpou JLPT → pola lewat AI, diperlakukan seperti pembahasan (tidak
  terkirim di mode ujian).
- [x] Fase C: SRS bunpou terpisah dari tabel flashcard dengan batas harian sendiri, memakai
  ulang scheduler FSRS; kartu kalimat rumpang dari contoh kalimat.

### Pekerjaan

- [x] Kontrak data `docs/seed-bunpou.md` dan rancangan `docs/module/bunpou.md`.
- [x] `data/bunpou/raw_images/` di-gitignore.
- [x] Sumber N5 tersedia di `data/bunpou/raw_images/n5-bunpou/` (36 gambar).
- [x] Uji gateway: `BUNPOU_EXTRACT_MODEL` menerima input gambar (ekstraksi N5 dan N4 selesai).
- [x] `src/bunpou-data/taxonomy.json` dari draf di kontrak.
- [x] `npm run bunpou:extract`, `gen:bunpou`, `bunpou:doubts`, `seed:bunpou` (+ `:check`).
- [x] `npm run gen:bunpou-comparisons`.
- [x] Skema + migration katalog dan perbandingan Fase A.
- [x] Laporan konten: target `BUNPOU_POINT`/`BUNPOU_COMPARISON`, kategori `CONNECTION_ERROR`,
  tombol di halaman pola dan perbandingan, panel perbaikan di `/admin/report`.
- [ ] `npx prisma migrate deploy` untuk `20261002120000_report_bunpou_enum` dan
  `20261002120100_report_bunpou_target`, lalu uji kirim laporan pola sebagai guest dan user.
- [x] Kartu Bunpou di home (susunan grid lima kartu).
- [x] Catatan pribadi dan diskusi per pola (`QuestionComment.bunpouPointId`, flag
  `FEATURES_BUNPOU_DISCUSSION`), indeks `/bunpou/discussion`, tab Bunpou di indeks diskusi.
- [ ] `npx prisma migrate deploy` untuk `20261002130000_comment_bunpou_point_target` **sebelum**
  deploy kode (seluruh query diskusi kini memilih kolom `bunpouPointId`), lalu uji tulis catatan,
  bagikan, balas, dan hapus di halaman pola.
- [x] Halaman `/bunpou`, `/bunpou/[key]`, `/bunpou/compare/[key]`, SEO, dan flag.
- [x] `npx prisma migrate deploy` untuk `20261001200000_bunpou_catalog` (2 Oktober 2026).
- [x] `npm run seed:bunpou`: 227 point terbit (N5 90, N4 137); 2 point N4 masih pending
  (`nakereba-naranai`, `mitai`).
- [ ] Uji manual `/bunpou` lalu nyalakan `AppConfig.bunpou` di database.
- [x] Isi `comparisons.json`: 55 kelompok N5–N2, semuanya ditinjau (`reviewedAt`) dan terbit
  lewat `seed:bunpou` bersama 721 point (5 Oktober 2026).
- [x] Audit integrasi perbandingan end-to-end (5 Oktober 2026): baris tabel mengikuti urutan anggota
  di database dan perbandingan yang barisnya tidak lengkap menjadi 404; daftar perbandingan (katalog,
  halaman pola, sitemap) memakai aturan anggota-pensiun yang sama dengan halaman detail; layar
  sempit memakai kartu per pola alih-alih tabel bergulir; verdict ○/△/✕ selalu berlabel teks; level
  anggota tampil di header, tabel, dan katalog (urut level); landmark `<main>` ganda di halaman
  bunpou dihapus. Logika perakitan di `src/features/bunpou/lib/comparison.ts`, diuji terhadap
  seluruh fixture.
- [ ] Uji manual perbandingan di browser (desktop dan ponsel), termasuk kirim laporan
  `BUNPOU_COMPARISON`.
- [x] Fase B, keputusan (5 Oktober 2026): pipeline dua tahap (identifikasi AI tanpa katalog →
  lookup script lintas level → pemilihan makna AI dari kandidat), aturan level terdekat, B1 = soal
  bunpou (`tested`/`distractor`), B2 = bacaan dokkai per `QuestionContext` (`appears`), choukai dan
  moji-goi tidak ditautkan. Kontrak di `docs/seed-bunpou.md` Langkah 4.
- [x] Fase B1: `gen:bunpou-links` + `bunpou:links-report` (5 Oktober 2026). Uji di `n5-2018-07`
  (24/26 bertautan) dan `n4-2018-12` (24/25 bertautan), sekitar 1,8 ribu token input per soal.
- [x] Fase B1: semua paket N5–N4 (326 soal) tercatat (5 Oktober 2026): N5 122/130 dan N4 180/196
  bertautan, 5 low. Model campuran: 184 soal `cx/gpt-5.6-terra`, 142 soal `ag/gemini-3.8-flash`
  (dipakai setelah kuota GPT habis, juga untuk `--relookup`). Gemini jauh lebih cepat tetapi tidak
  pernah memberi `confidence: low`.
- [ ] Fase B1: tinjau "Perlu dicek" di `bunpou:links-report`, dan putuskan apakah soal Gemini
  diulang dengan GPT supaya kalibrasi `confidence` seragam.
- [x] Fase B1: perbaikan lookup (partikel yang tergabung dengan kata, judul berkurung, segmen) dan
  `--relookup` (5 Oktober 2026).
- [x] Sumber katalog ketiga `gap-sources/` (kontrak, importer, validasi). Draf `jlpt-gaps-n5` (19
  item) dan `jlpt-gaps-n4` (17 item) dari laporan tautan, termasuk adverbia (keputusan pemilik:
  adverbia masuk bunpou).
- [x] Draf `gap-sources/` disetujui dan diimpor (5 Oktober 2026): 39 point baru (N5 21, N4 18).
  Dua item dibuang karena ternyata sudah ada (`ni-shimasu-pilihan`,
  `kata-sifat-menerangkan-kata-kerja`); key baru dirapikan ke gaya romaji sebelum seed pertama.
  Prompt importer kini menyebut bentuk baris `formation` (`bunpou-text-import-v6`,
  `bunpou-gap-import-v2`); sebelumnya item konjugasi gagal karena `rule` hilang.
- [x] `gen:bunpou` untuk 39 point baru (0 doubt; katalog fixture 760 point siap terbit) dan
  `gen:bunpou-links --relookup` (5 Oktober 2026). Pola `tested` yang tertaut naik dari 86% ke 94%
  (N5 129/130, N4 190/196 soal bertautan); 31 dari 39 entri baru langsung dipakai tautan.
- [x] `npm run seed:bunpou`: 760 point dan 55 comparison terbit (5 Oktober 2026).
- [ ] Varian untuk entri yang sudah ada, bukan entri baru: 〜てもらえますか pada
  `te-kuremasen-ka-itadakemasen-ka`.
- [x] Fase B1: tabel `QuestionBunpouLink` (migration `20261005120000_question_bunpou_link`, sudah
  di-deploy) dan seed tautan lewat `seed:bunpou`: 772 tautan untuk 319 soal dari 13 paket
  (`TESTED`/`HIGH` 398). Relasi `Question.bunpouLinks` masuk daftar terlarang
  `answer-key-guard.test.ts`.
- [x] Fase B1: "Pola yang diuji" di detail hasil ujian, latihan cepat (setelah dijawab), dan mode
  baca paket (5 Oktober 2026). Select tunggal `QUESTION_BUNPOU_LINKS_SELECT` (hanya `TESTED` +
  `HIGH`, point belum pensiun), komponen `QuestionBunpouPoints`, mati bersama `FEATURES_BUNPOU`.
  Mode baca memakai cache terpisah bertag `bunpouCatalog`. Guard diperluas.
- [ ] Uji manual: `/result/<attempt>/detail`, latihan cepat bunpou, `/test-package/42/questions`.
- [ ] Fase B1: "Muncul di JLPT asli" di halaman pola (koordinasi dengan pekerjaan UI bunpou).
- [ ] Fase B1: paket N3/N2, lalu N1 setelah katalog N1 ada.
- [ ] Fase B2: tautan bacaan dokkai (`ContextBunpouLink`).
- [ ] Fase C: SRS bunpou.

## Fase 8.14 — Kebijakan Privasi & Syarat Ketentuan

Dokumen statis di repo (TSX per bagian, `VERSION`/`LAST_UPDATED` per dokumen), di-prerender tanpa
query dan tanpa flag. Rincian di [public-shell.md](module/public-shell.md#dokumen-hukum).

- [x] `/privacy` dan `/terms` di route group `(public)`, `force-static`, metadata `pageMetadata()`
  (2 Oktober 2026)
- [x] Isi Kebijakan Privasi dipetakan dari kode: data akun dan Google, cookie, Redis, HMAC rate
  limit, data belajar, guest stash, diskusi publik dan indexing, soft delete, laporan, conversation,
  email, pemroses pihak ketiga, retensi, anonimisasi, export, hak subjek data UU PDP
- [x] Isi Syarat & Ketentuan: akun, aturan diskusi dan sanksi, lisensi konten, konten AI, skor 180,
  disclaimer Japan Foundation/JEES, batasan tanggung jawab, hukum Indonesia
- [x] Tautan di footer publik, `/profile/privacy`, form daftar, dan dekat tombol Google login/register
- [x] Sitemap dan robots memuat `/privacy` dan `/terms`
- [x] Isi `LEGAL_FACTS` dan `EFFECTIVE_DATE` (2 Oktober 2026): Pengelola Nihongofy,
  contact@lans.my.id, usia minimal 13 tahun (di bawah 18 dengan persetujuan orang tua/wali), Supabase
  Singapura, SMTP Gmail, OpenAI lewat gateway. Region, SMTP, dan AI diambil dari `.env` lokal
- [x] Guard build produksi (`src/features/legal/guard.ts`): `VERCEL_ENV=production` dengan
  placeholder `[[ISI:` menggagalkan build; diverifikasi dengan build gagal dan lulus
- [ ] Pastikan mailbox `contact@lans.my.id` aktif, dan region/SMTP/penyedia AI di env Vercel
  produksi sama dengan `.env` lokal
- [ ] Daftarkan URL `/privacy` dan `/terms` di OAuth consent screen Google Cloud Console
- [ ] Tinjauan hukum isi S&K dan Kebijakan Privasi, terutama status bank soal JLPT, transfer data
  ke luar negeri, dan batasan tanggung jawab
- [ ] Uji manual (user): kedua halaman di mobile/desktop, tautan footer, consent di login/register

## Fase 8.15 — Komunitas: Profil Publik, Follow, Postingan

Profil publik, follow, postingan dengan like/komentar/balasan, lalu notifikasi. Rancangan lengkap:
[community.md](module/community.md). Dikerjakan berurutan per tahap; follow sengaja sebelum
postingan karena aturan akses akun private baru lengkap setelah follow ada.

### Keputusan yang dikunci (3 Oktober 2026)

- [x] Route profil `/u/[username]` di `(public)`, bukan `/profile/[username]` (bentrok dengan
  proxy, layout `(dashboard)`, dan halaman settings).
- [x] Visibility default `PUBLIC` untuk user lama dan baru; user lama mendapat banner sekali tampil.
- [x] Akun private tetap punya halaman: kartu identitas dengan label "Akun ini private".
- [x] Follow ke akun private lewat permintaan yang harus disetujui pemilik.
- [x] Postingan akun private tetap tersimpan, hanya terlihat oleh pemilik dan follower yang
  disetujui; feed global menyaring keluar postingannya, dan pesan "akun private" hanya muncul di
  permalink serta tab Postingan.
- [x] Feed dan profil public dapat dibaca guest dan diindeks mesin pencari; profil private
  `noindex`.
- [x] Tidak ada like profile; diganti reputasi "Membantu" (suara diskusi + like postingan).
- [x] Komentar postingan memakai ulang `QuestionComment` sebagai target keempat (`postId`).
- [x] Notifikasi dan blokir di tahap terakhir.

### Tahap 1 — Profil publik

- [x] Migration `20261003120000_public_profile`: `enum ProfileVisibility`, `User.profileVisibility`
  (default `PUBLIC`), `bio`, `jlptTarget`, `publicProfileNoticeDismissedAt` (akun lama NULL, baris
  baru `now()`). Diterapkan 3 Oktober 2026, ledger di `docs/operations/migrations.md`.
- [x] Flag `FEATURES_PUBLIC_PROFILE` di `src/constants/index.ts`, `.env.example`, dan tabel flag
  `docs/module/index.md`.
- [x] Tambah `community`, `post`, `notifications`, `follow`, `followers`, `following` ke username
  terlarang; tidak ada user yang sudah memakainya (dicek 3 Oktober 2026).
- [x] Helper akses (`src/features/public-profile/access.ts`) beserta unit test.
- [x] `/u/[username]`: header, statistik (`getProfileOverview`), heatmap 365 hari + streak,
  reputasi Membantu, jumlah entri diskusi; 404 untuk akun anonim/menunggu penghapusan; redirect
  lowercase.
- [x] Kartu "Akun ini private".
- [x] Section "Profil publik" di `/profile/privacy`; `bio` dan target level di `/profile/info`;
  tautan "Lihat profil publik" di `/profile`.
- [x] Username penulis di diskusi menaut ke `/u/[username]` (bukan untuk akun anonim).
- [x] SEO: `pageMetadata()`, JSON-LD `ProfilePage`, `noindex` untuk private, `noindex, follow`
  untuk profil public tanpa isi.
- [x] Banner default PUBLIC untuk user lama dan keterangan di form register.
- [x] `anonymizeAccount` dan export data akun untuk kolom baru.
- [x] Perbarui Kebijakan Privasi dan Syarat & Ketentuan (versi 1.1, berlaku 3 Oktober 2026).
- [x] `npx prisma migrate deploy`, typecheck, lint, test, dan build lulus; render `/u/*` dicek
  dengan server produksi lokal (public, private, profil kosong, 404, redirect, mobile 375px).
- [ ] Uji manual (user): toggle public/private di `/profile/privacy`, isi bio dan target level,
  banner muncul lalu hilang setelah ditutup, tautan nama di diskusi, tampilan profil sebagai pemilik
  dan sebagai guest.
- [ ] Tinjauan hukum dasar pemrosesan profil publik bawaan (opt-out, ditulis sebagai kepentingan
  yang sah) bersama tinjauan S&K dan Kebijakan Privasi di Fase 8.14.

### Tahap 2 — Follow

- [x] Migration `20261003150000_follow`: `enum FollowStatus`, tabel `Follow` + CHECK
  `followerId <> followingId`, RLS. Diterapkan 3 Oktober 2026; CHECK, `skipDuplicates`, dan kursor
  daftar diuji di transaksi yang di-rollback.
- [x] Flag `FEATURES_FOLLOW` (ikut mati bila `FEATURES_PUBLIC_PROFILE` mati).
- [x] Action follow/batal/berhenti mengikuti (keadaan yang diinginkan, idempoten), setujui, tolak,
  hapus follower; `FOLLOW_RATE_LIMITS` (30 per jam, 200 per hari).
- [x] Beralih private → public menyetujui seluruh permintaan `PENDING` dalam transaksi yang sama.
- [x] Helper akses menyertakan follower `ACCEPTED`; test diperbarui.
- [x] Jumlah follower/following di profil; `/u/[username]/followers` dan `/following` (`noindex`).
- [x] `/profile/follow-requests` dan badge jumlah permintaan (navigasi profile, sidebar, profil
  pemilik).
- [x] `anonymizeAccount` (hapus follow dua arah) dan export; Kebijakan Privasi versi 1.2.
- [x] `npm run verify` lulus; render guest, akun private, dan daftar berisi data dicek dengan server
  produksi lokal (data uji dibersihkan).
- [ ] Uji manual (user, butuh dua akun): follow akun public, minta follow akun private, setujui/tolak
  di `/profile/follow-requests`, isi akun private terbuka setelah disetujui, berhenti mengikuti,
  hapus follower, dan beralih private → public menyetujui permintaan yang menunggu.

### Tahap 3 — Postingan

- [x] Migration enum `20261003180000_report_post_enum`: `ReportTargetType.POST`.
- [x] Migration `20261003180100_post`: `Post`, `PostLike`, `QuestionComment.postId` + CHECK target
  empat kolom, `Report.postId` + CHECK target + partial unique index anti-banjir. Diterapkan
  3 Oktober 2026; constraint diuji di transaksi yang di-rollback.
- [x] Flag `FEATURES_COMMUNITY` (ikut mati bila `FEATURES_PUBLIC_PROFILE` mati).
- [x] Action buat/sunting/hapus postingan dan like; gambar memakai jalur upload komentar;
  `POST_WRITE_RATE_LIMITS` (5 per jam, 20 per hari), `POST_LIKE_RATE_LIMITS`; suspend posting.
- [x] `CommentTarget` jenis `post`; komentar postingan selalu `PUBLIC`; akses postingan akun private
  diperiksa di setiap action komentar; test target diperbarui.
- [x] `/community` (feed global, akun public saja), `/community/following`, `/post/[id]`, bagian
  Postingan di profil, dan `/u/[username]/posts`.
- [x] SEO: metadata dari isi postingan, JSON-LD `SocialMediaPosting`, `noindex` untuk permalink
  private, tombstone, dan halaman feed lanjutan; `/community` di sitemap.
- [x] Reputasi menyertakan like postingan.
- [x] Laporan target `POST` dan tab Postingan di `/admin/moderation` (takedown/pulihkan + audit log).
- [x] `anonymizeAccount` (soft delete postingan, hapus like) dan export; Kebijakan Privasi 1.3 dan
  Syarat & Ketentuan 1.2.
- [x] Menu Komunitas di header publik dan sidebar, mengikuti flag.
- [x] `npm run verify` lulus; feed, permalink public/private/tombstone, profil, dan mobile 375px
  dicek dengan server produksi lokal (data uji dibersihkan).
- [ ] Uji manual (user): buat, sunting, hapus postingan dengan gambar; like; komentar dan balasan di
  postingan; postingan akun private tidak muncul di feed Semua tetapi muncul di tab Mengikuti bagi
  follower; laporkan postingan; takedown dan pulihkan dari `/admin/moderation?kind=posts`.

### Tahap 4 — Notifikasi dan blokir

- [ ] Rancang tabel `Notification` (follow, permintaan, disetujui, like, komentar, balasan, mention;
  termasuk balasan diskusi soal/kata/bunpou).
- [ ] `/notifications` dan badge belum dibaca.
- [ ] Blokir user.
- [ ] Urutan "Populer" di feed.

## Fase 8.16 — Hemat Kuota Vercel Hobby (Desember 2026)

Latar: 8 Desember 2026 team Vercel Hobby di-pause karena Fluid Active CPU 4j28m dari kuota 4 jam
(pause berlaku untuk seluruh project di team). Deployment dipindah ke akun Vercel baru (region
`sin1`). Prinsipnya: kunjungan tamu dan crawler tidak menjalankan Function; data milik viewer
diminta dari browser hanya bila ada penanda login (`signed_in`, `src/lib/session-hint.ts`).
Keluaran ISR wajib deterministik (tanpa waktu relatif saat render) supaya regenerasi tidak
menghasilkan ISR write baru.

- [x] Matcher proxy dipersempit ke route terlindungi.
- [x] Tahap 1: halaman publik (home, katalog, kana, paket soal, bunpou, artikel index, legal) ISR
  tanpa membaca sesi; riwayat paket dan data viewer lain lewat Server Action dari client.
- [x] Tahap 2: halaman diskusi soal/kata/pola statis, data viewer lewat `getDiscussionViewerAction`,
  pembatalan cache lewat `revalidateDiscussionPages`. Waktu relatif komentar dirender di browser
  (`src/components/relative-time.tsx`).
- [x] Feature flag pindah dari env `FEATURES_*` ke tabel satu baris `AppConfig`
  (`src/lib/app-config.ts`, migration `20261209090000_app_config`, sudah di-deploy ke production
  dengan nilai env lama). Lihat `database.md` → "Konfigurasi Aplikasi".
- [x] Tahap 3: mode baca `/test-package/[id]/questions` statis per mondai (`?mondai=` di-rewrite ke
  `/questions/mondai/[mondaiId]`), Catatan Belajar viewer lewat `getQuestionNotesViewerAction`;
  `/kana/quiz` dan `/kana/kotoba` statis (query dibaca `useSearchParams`); indeks diskusi
  `/discussion`, `/bunpou/discussion`, `/flashcard/discussion` statis per halaman (`?page=`
  di-rewrite ke `/page/[page]`, `revalidate = 600`); `robots.txt` revalidate 24 jam.
- [x] Perbaikan Tahap 3 (14 Desember 2026): klik mondai yang belum ter-prefetch (choukai di bawah
  area scroll sidebar) menampilkan mondai pertama, dan sidebar Daftar Mondai kembali ke atas tiap
  pindah mondai. Penyebab: rewrite berbasis query bertabrakan dengan optimistic routing Next 16
  (route ditebak dari pathname saja, URL tanpa query di-prefetch sebagai templat), dan sidebar
  dirender di dalam halaman per mondai yang dipasang ulang. Perbaikan: alamat path
  `/questions/mondai/[mondaiId]` dan `<indeks diskusi>/page/[n]` (URL `?mondai=`/`?page=` lama
  diarahkan permanen), header + sidebar pindah ke `questions/layout.tsx`, tautan mondai
  `prefetch={true}` (prefetch bawaan tidak mengambil apa pun untuk route ini) plus prefetch penuh
  semua mondai saat senggang (layar lebar), dan selama mondai tujuan belum tiba sorotan sidebar langsung pindah,
  isi lama diredupkan dengan label "Memuat mondai…", dan tautannya memberi tanda pending.
  `loading.tsx` sengaja tidak dipakai (membuat redirect/404 id tidak valid berstatus 200). Sheet mobile
  menutup sendiri saat tautan diklik (juga di `/result/[attemptId]/detail`).
- [ ] Uji manual perbaikan mode baca setelah deploy: klik mondai choukai tanpa scroll lama, posisi
  scroll sidebar tetap, URL lama `?mondai=` teralih, sheet mobile tertutup setelah memilih mondai.
- [x] Toggle flag di `/admin/ops` (`updateFeatureToggleAction`, audit `ops.feature_toggle`,
  halaman statis dibatalkan ±65 detik kemudian).
- [ ] Uji manual toggle di production: matikan lalu nyalakan satu flag yang aman, cek jejak aksi
  admin dan halaman publiknya setelah ±1 menit.
- [ ] Hapus seluruh `FEATURES_*` dari environment Vercel (lama dan baru); nilainya tidak dibaca lagi.
- [ ] Uji manual: catatan belajar dan diskusi di mode baca (tamu, login, simpan/sunting/hapus),
  pindah mondai, quiz kana `?script=katakana`, kotoba `?bab=13&cakupan=inti`, paginasi indeks
  diskusi.
- [ ] Artikel detail `/article/[slug]` dan `/article/read/[id]` masih dinamis (`searchParams`
  komentar + sesi). Dikerjakan saat `AppConfig.article` akan dinyalakan.
- [ ] Postingan komunitas `/post/[id]` dan profil publik masih dinamis.
- [ ] Pantau Usage akun Vercel baru seminggu pertama (Fluid Active CPU, invocations, ISR writes).
  Cek 14 Desember 2026 (6 hari, 7 deploy, 365 user login): Active CPU 23m14s (±1j56m per 30 hari),
  lainnya ≤40% bila diproyeksikan, kecuali Functions Storage 2,41 GB/10 GB (±345 MB per deploy).
  Cek 17 Desember 2026: Active CPU 53m40s/4 jam, ISR Writes 54K/200K (keduanya mepet bila
  diproyeksikan), Functions Storage 3,31 GB/10 GB.
- [x] Tahap 4 (17 Desember 2026), aturannya di
  [operations/engineering-baseline.md](operations/engineering-baseline.md) "Menjaga Fluid Active CPU
  dan ISR Writes":
  - Umur cache bunpou dan layout publik 1 jam/24 jam → 7 hari (`BUNPOU_REVALIDATE_SECONDS`);
    perubahan nama, username, dan avatar kini membatalkan halaman diskusi penulisnya.
  - Tautan ke `/login`, `/register`, `/report` tanpa prefetch.
  - Gambar OG paket soal di-cache (ISR), batal bersama tag `testPackageDetail`.
  - Build dilewati bila hanya dokumentasi yang berubah (`scripts/vercel-ignore-build.sh`).
  - Diverifikasi dengan test, `npm run build`, dan `next start`; perilaku di Vercel belum.
- [ ] Setelah deploy Tahap 4: bandingkan Active CPU `/bunpou/[key]`, `/login`, `/register`, `/report`
  per 12 jam dengan angka 17 Desember (36 / 4,94 / 3,43 / 2,72 detik), dan pastikan push docs-only
  berikutnya berstatus *Canceled*.
- [x] Tahap 5 (30 Desember 2026): mode baca `revalidate` 1 jam menjadi 7 hari; jumlah "Diskusi (n)"
  diperbarui per halaman lewat `revalidateDiscussionPages`; hapus cache per paket di `/admin/ops`
  (`invalidateTestPackageCacheAction`) menggantikan tag bank soal global setelah seed satu paket.
- [ ] Setelah deploy Tahap 5: bandingkan Active CPU `/test-package/[id]/questions/mondai/[mondaiId]`
  di Observability dengan 30 Desember 2026 (138 invocation, 30 detik per 12 jam).
- [ ] Uji manual: ganti nama/username lalu cek namanya di halaman diskusi tempat akun itu menulis.
- [ ] Vercel Firewall (pemilik project): Bot Protection mulai dari mode Log; AI Bots Deny bila konten
  tidak ingin diambil layanan AI. Indikasi bot: 46 panggilan `/api/auth/google/start` dalam 12 jam
  dengan 2 callback, padahal dilarang `robots.txt`.
- [x] Bundle function dipangkas (14 Desember 2026), lihat "Ukuran Bundle Function" di
  [operations/engineering-baseline.md](operations/engineering-baseline.md): exclude runtime
  wasm/edge Prisma dan `sharp` di `next.config.ts`; lookup kamus pindah dari Server Action ke
  `POST /api/dictionary/lookup` sehingga shard 16,5 MB hanya di route itu; `getSession` pindah ke
  `src/lib/session.ts` (tanpa Prisma) sehingga proxy turun dari 80,7 MB ke 1,9 MB. Median bundle
  route ±128 MB → 29,9 MB. Diverifikasi dengan build standalone sementara (Prisma, proxy, reader
  kamus).
- [ ] Setelah deploy berikutnya: cek pertambahan Functions Storage per deploy (harapannya jauh di
  bawah ±345 MB), lalu hapus deployment lama di dashboard (sisakan 2–3 terakhir). Uji manual:
  halaman berdatabase, login/redirect proxy, dan popup kamus bila flag `dictionary` dinyalakan.

## Fase 8.17 — Kotoba Menjadi Menu Sendiri (13 Desember 2026)

Tebak Kotoba Minna no Nihongo (Bab 1–50) bukan bagian latihan huruf, jadi keluar dari modul Kana.
Rancangan dan status di [module/kotoba.md](module/kotoba.md).

- [x] Flag `AppConfig.kotoba` (default `true`, berdiri sendiri), migration
  `20261213090000_app_config_kotoba` diterapkan ke production; nilainya menyalin `kana`.
- [x] Route `/kotoba` dengan guard layout sendiri; `/kana/kotoba` redirect permanen (query ikut).
- [x] Kode pindah dari `src/features/kana/kotoba` ke `src/features/kotoba`.
- [x] Menu "Kotoba" di header setelah Kana; tombol "Tebak Kotoba" di Kana Lab dan tautan "Uji
  hafalan kana juga" di hasil quiz hanya tampil bila flag tujuannya hidup.
- [x] Sitemap dan robots mengikuti `kotoba`.
- [ ] Deploy (migrasi sudah di production) lalu uji manual: menu, `/kana/kotoba?bab=13&cakupan=inti`
  mendarat di `/kotoba` dengan Bab 13 inti, toggle `kotoba` di `/admin/ops`.
- [x] Form `/kotoba` dirapikan (14 Desember 2026): judul tidak lagi ikut ke tengah form yang panjang,
  pengaturan jadi satu kartu tiga langkah (bab · cara main · nickname), petak bab ringkas, jumlah
  per bab jadi centang kontekstual, cakupan kata dan timer pindah ke "Pengaturan lain". Detail di
  [module/kotoba.md](module/kotoba.md). Dicek di dev (1440, 768, 375 px); uji manual di production belum.

## Fase 8.18 — Pindah Domain ke nihongofy.id (Desember 2026)

Domain produksi pindah dari `nihongofy.lans.my.id` ke `nihongofy.id`; aset R2 dari
`cdn-nihongofy.lans.my.id` ke `assets.nihongofy.id` (bucket yang sama, object tidak disalin). Domain
app lama tetap hidup sebagai redirect per route. Domain CDN lama dilepas dari bucket (keputusan
pemilik project, 14 Desember 2026): URL lama yang tersebar di luar aplikasi ikut mati.

Sudah dipasang pemilik project (14 Desember 2026):

- [x] Zone `nihongofy.id` di akun Cloudflare yang sama dengan bucket R2; DNS ke Vercel (DNS only).
- [x] Vercel: `nihongofy.id`, `www.nihongofy.id`, `nihongofy.lans.my.id` terpasang.
- [x] Turnstile: hostname `nihongofy.id`, `www.nihongofy.id`, `nihongofy.lans.my.id`.
- [x] Google OAuth: JS origin dan redirect URI `https://nihongofy.id/api/auth/google/callback`.
- [x] R2: custom domain `assets.nihongofy.id` aktif; 1.239 URL aset di DB dicek terbuka di sana.

Kode (14 Desember 2026, belum di-deploy):

- [x] `LEGACY_R2_PUBLIC_BASE_URLS` + `r2KeyFromPublicUrl` (`src/lib/storage-keys.ts`): gambar
  komentar/postingan ber-domain CDN lama tetap diterima saat disunting.
- [x] Domain di Ketentuan (v1.3) dan Kebijakan Privasi (v1.8) jadi `nihongofy.id`; default deck
  Gentsuki, 1.229 URL di `src/test-package-data`, manifest `docs/pipeline`, dan dokumen
  memakai `assets.nihongofy.id`. `publicBaseUrl` di `r2-media-migration.json` dibiarkan (catatan
  historis).
- [x] `npm run rewrite:r2-base` (`prisma/rewrite-r2-public-base.mjs`): dry-run default, cek HEAD semua
  URL di domain baru, `--apply` satu transaksi. Dry-run 14 Desember: 1.239 baris di 6 kolom.

Tersisa:

- [x] Vercel: `nihongofy.id` domain utama, `www` redirect 308 ke apex.
- [x] CORS R2 aktif untuk `nihongofy.id` dan `staging.nihongofy.id` (preflight 204). `www` masih 403,
  tidak masalah karena `www` selalu redirect ke apex.
- [x] Google OAuth: origin dan redirect URI `www` ikut ditambahkan.
- [ ] Google Auth Platform → Branding: authorized domain `nihongofy.id`, URL homepage/privacy/terms.
- [x] Deploy `1b008a2` dengan env Production baru (`APP_URL=https://nihongofy.id`,
  `R2_PUBLIC_BASE_URL=https://assets.nihongofy.id`), live 14 Desember 14:00. Dicek: canonical,
  `og:url`, sitemap, robots, halaman Ketentuan, link deck Gentsuki, dan `redirect_uri` Google memakai
  domain baru.
- [x] `npm run rewrite:r2-base -- --apply` (14 Desember): 1.239 baris diubah, dry-run ulang 0 baris.
  Sisa `lans.my.id` di DB hanya `KotobaClashRound.snapshot` (2) dan `Report.message` (1), sengaja.
- [x] `nihongofy.lans.my.id` → redirect 308 ke `nihongofy.id`, path + query ikut (dicek: halaman soal,
  `/verify-email/<token>`, callback Google, sitemap).
- [x] `/admin/ops` → invalidasi `testPackageQuestionBank`: halaman soal kini memakai
  `assets.nihongofy.id`. URL CDN lama tetap terbuka (200) karena domainnya sengaja dipertahankan.
- [ ] Bersih-bersih setelah redirect aktif: hapus entri `nihongofy.lans.my.id` di Google OAuth
  (origin, redirect URI, lalu authorized domain `lans.my.id`), Turnstile, dan CORS. Domain app lama
  di Vercel/DNS tetap dipertahankan karena dialah yang menjalankan redirect.
- [x] `LEGACY_R2_PUBLIC_BASE_URLS` dihapus dari kode: server hanya menerima URL `R2_PUBLIC_BASE_URL`.
- [ ] Lepas custom domain R2 `cdn-nihongofy.lans.my.id` (R2 → `nihongofy-media` → Custom Domains).
  Sisa referensi yang ikut mati: 2 snapshot `KotobaClashRound` (room lama, tidak tampil lagi) dan
  1 `Report.message`.
- [ ] Uji manual: login email + Google, register (Turnstile), upload avatar, gambar komentar, audio
  choukai, sitemap/robots/OG memakai domain baru, Kotoba Clash.
- [x] Audit SEO teknis setelah cutover (14 Desember 2026), tidak ada yang perlu diubah di kode:
  `nihongofy.lans.my.id`, `www`, dan `http` → 308 ke `https://nihongofy.id` (path + query ikut);
  `robots.txt` menunjuk sitemap domain baru; sitemap 928 URL (816 bunpou, 94 paket soal); sampel 33
  URL sitemap semuanya 200, canonical = URL-nya sendiri, tanpa `noindex`, satu `<h1>`; 404 asli; OG
  image, ikon, dan manifest terbuka; JSON-LD ada di tiap halaman.
- [ ] Search Console: Domain property `nihongofy.id` (TXT di Cloudflare), kirim
  `https://nihongofy.id/sitemap.xml`, Request Indexing untuk halaman utama (kuota ±10/hari). Redirect
  308 domain lama tetap dipertahankan (minimal setahun, sebaiknya permanen).
- [ ] Change of Address dari domain lama. Koreksi 16 Desember 2026: domain lama ternyata SUDAH terindeks
  (homepage dan `/privacy` muncul untuk "nihongofy" dengan favicon), bukan belum seperti catatan
  sebelumnya. `nihongofy.lans.my.id` adalah CNAME ke Vercel sehingga tidak bisa diberi TXT sendiri:
  verifikasi Domain property `lans.my.id` (TXT di apex, zone Cloudflare), tambah URL-prefix property
  `https://nihongofy.lans.my.id/` (otomatis terverifikasi), lalu Settings → Change of address →
  `nihongofy.id`. Jangan pakai Removals untuk URL lama dan jangan blokir domain lama di robots.txt:
  Google harus merayapinya untuk melihat redirect. Hasil lama hilang bertahap (minggu–bulan).
- [ ] Bing Webmaster Tools: impor dari Search Console (juga dipakai DuckDuckGo, Yahoo, pencarian
  ChatGPT/Copilot).
- [ ] Backlink pertama: profil media sosial, situs/portofolio pribadi, komunitas belajar Jepang.
  Akun dibuat pemilik project 16 Desember 2026 (Instagram/Threads `@nihongofy.id`, TikTok
  `@nihongofy.id`, X `@nihongofy`), masih kosong; pasang `https://nihongofy.id` di bio tiap akun.
- [x] Search Console: Domain property terverifikasi lewat TXT (16 Desember 2026); homepage sudah muncul
  untuk pencarian "nihongofy", tetapi favicon dan nama situs belum (diproses Google terpisah).
- [x] Penguatan SEO on-page (16 Desember 2026, deploy `7043568` live hari yang sama):
  - `<link rel="icon">` PNG 192 px (`/app-icon/192`) sebelum SVG; logo Organization jadi PNG 512 px.
    Huruf 語 di `icon.svg` digambar dari font sistem yang belum tentu ada di renderer Google.
  - `SOCIAL_PROFILES` (`src/lib/seo.ts`) → `sameAs` di JSON-LD Organization dan tautan di footer
    (`rel="me"`); `twitter:site` `@nihongofy` di root dan `pageMetadata()`; WebSite `alternateName`.
  - Judul paket soal memakai bulan berbahasa Indonesia lewat `testPackageSearchName`
    (`src/features/test-package/seo.ts`): "Mock Test JLPT N1 Desember 2016: Simulasi Online" dan
    "Soal JLPT N1 Desember 2016: Kunci Jawaban & Pembahasan"; nama asli (2016年12月) tetap di deskripsi
    dan tampilan halaman.
  - Judul bunpou "〜ことに: Arti & Contoh Kalimat – Bunpou JLPT N2", deskripsinya diawali huruf
    kapital. Romaji tidak dipakai karena `titleRomaji` dibuat mekanis per kana ("hamotoyori").
  - Judul kana "Tabel Hiragana/Katakana Lengkap: Romaji, Audio & Flashcard"; mini games "Mini Game
    Belajar Bahasa Jepang".
- [x] Setelah deploy: Search Console → URL Inspection `https://nihongofy.id/` → Request Indexing supaya
  favicon dan nama situs diambil ulang (dilakukan pemilik project, 16 Desember 2026).
- [x] Logo baru (18 Desember 2026): bunga hanamaru (花丸) berisi に menggantikan kotak 語, sama dengan foto
  profil media sosial. Satu sumber bentuk di `src/lib/brand-logo.ts` (hanya path, tanpa font) untuk
  `icon`, `apple-icon`, `/app-icon/*` (logo JSON-LD ikut berganti), `LogoMark` di header publik dan
  sidebar dashboard. `npm run brand:assets` menulis ulang `public/icon.svg`, `favicon.ico` (16/32/48,
  garis tebal), dan file brand di `assets/brand/logo/`; tes memastikan `icon.svg` tidak tertinggal.
  Kartu OG (`og-brand-card.tsx`) dan rapor PDF masih memakai 語.
- [ ] Setelah deploy logo baru: Request Indexing `https://nihongofy.id/` lagi supaya favicon baru diambil.
- [ ] Pantau hasil Google: favicon dan nama situs "Nihongofy" tampil, judul paket soal/bunpou baru
  terbaca, laporan Pages dan Performance di Search Console.
- [ ] `contact@lans.my.id` di `LEGAL_FACTS` tetap sampai mailbox `@nihongofy.id` (Email Routing) ada.

## Fase 8.19 — Gentsuki: Belajar Langsung di Web (18 Desember 2026)

`/gentsuki` tidak lagi menjadi halaman unduh deck Anki; materinya dipindah ke web. Detail di
[module/gentsuki.md](module/gentsuki.md).

- [x] Impor paket Anki `Gentsuki_Menkyo_Bab01-24_Lengkap.apkg` (versi 17-12-2026) ke JSON statis
  (`scripts/gentsuki/import-apkg.py`): 24 bab, 1.209 kotoba, 825 soal, 156 butir simulasi.
- [x] 418 gambar diunggah ke R2 `gentsuki/media/` dengan nama ber-hash isi (`npm run gentsuki:upload-media`).
- [x] Hub `/gentsuki`, kotoba `/gentsuki/bab/[n]`, latihan soal `/gentsuki/bab/[n]/soal`, mock test
  `/gentsuki/mock-test/[1-3]` (48 soal, 30 menit, lulus 45/50, soal teks diacak, ilustrasi di akhir).
- [x] Menu "Gentsuki" di header, "SIM Gentsuki" di footer, sitemap, OG image, teks share; env
  `NEXT_PUBLIC_GENTSUKI_DECK_URL` dan tombol unduh dihapus.
- [x] Tes data/logika (`src/features/gentsuki/*.test.ts`), typecheck, lint, build; dicek di dev
  (desktop dan 375 px).
- [x] Progres user login (18 Desember 2026): `GentsukiSoalProgress` (jawaban terakhir per soal, dinilai
  server) dan `GentsukiMockAttempt` (riwayat mock test, skor dihitung ulang server, dedupe `clientKey`,
  rate limit). Bar "Dikuasai" per bab dan skor terbaik di hub, "Latih yang belum dikuasai", riwayat 10
  tes terakhir. Ikut ekspor akun, dihapus saat hapus akun, kebijakan privasi v1.9. Halaman tetap statis;
  tamu tidak memanggil server. Migration `20261218090000_gentsuki_progress` ditulis tangan.
- [x] `npx prisma migrate deploy` ke production (18 Desember 2026); tabel kosong, RLS aktif.
- [x] Panel "Progres ujian SIM" di `/dashboard` dan `/profile` (bukan profil publik).
- [x] Flashcard kotoba per bab `/gentsuki/bab/[n]/flashcard` dan shortcut keyboard (18 Desember 2026):
  mock test V/X + lanjut otomatis (bisa dimatikan) + ←/→, latihan per bab V/X tanpa lanjut otomatis,
  flashcard Spasi/V/X/←/→. "Lihat terjemahan" kini tertutup lagi saat pindah soal. Dicek di dev
  (desktop dan 375 px); tes `illustrationStep` dan `shortcutKeyOf`.
- [ ] Deploy.
- [ ] Uji manual di production: tamu (ajakan Masuk), login (jawab soal → bar di hub naik, latih yang
  belum dikuasai, selesai mock test → riwayat), panel di dashboard dan /profile ikut berubah, ekspor
  akun memuat data gentsuki.
- [ ] Ganti gambar yang masih potongan scan buku (pemilik), impor ulang, unggah, deploy.
- [ ] Mock test acak dari soal orisinal per bab (rencana pemilik).
- [ ] Opsional: hapus env `NEXT_PUBLIC_GENTSUKI_DECK_URL` di Vercel dan deck lama di R2.

## Fase 8.20 — JLPT Meter: Tes Perkiraan Level (22 Desember 2026)

Tes singkat "kamu level JLPT berapa?" di `/jlpt-meter`, dengan sertifikat dan gambar Story yang bisa
dibagikan. Detail di [module/jlpt-meter.md](module/jlpt-meter.md).

- [x] 165 soal orisinal (33 per level), bukan dari bank soal; dicek otomatis terhadap bank soal dan
  dikerjakan penguji AI tanpa kunci (165/165 cocok, soal yang ditandai sudah diganti dan diuji ulang).
- [x] 30 soal acak tanpa menyebut level (6 per level), progres "4/30"; lulus 4 dari 6 per level,
  hasil dihitung berurutan dari N5.
- [x] Sertifikat 1600×1131 dan Story 1080×1920 dibuat di browser; tombol Bagikan dan Unduh.
- [x] Riwayat untuk user login (`JlptMeterAttempt`, dinilai ulang server), panel di dashboard, ekspor
  akun, hapus akun, kebijakan privasi v1.10.
- [x] Menu header sebelum Mock JLPT, footer, strip di home, sitemap, robots, gambar preview link.
- [x] `npx prisma migrate deploy` ke production (`20261222090000_jlpt_meter`, 22 Desember 2026); tabel
  kosong, RLS aktif.
- [ ] Deploy.
- [ ] Uji manual: share ke Instagram Story dari HP (iPhone dan Android), login lalu hasil tersimpan,
  panel dashboard, ekspor akun.
- [ ] Opsional: soal ditinjau penutur asli.

## Fase 8.21 — Artikel: Format Teks dan MCP (30 Desember 2026)

Supaya artikel bisa ditulis seperti blog biasa, lalu dibuat dan dikelola agen AI lewat MCP. Detail
format di [module/article.md](module/article.md#format-teks-di-dalam-blok).

- [x] Tebal, miring, dan tautan di dalam blok artikel; tombol dan pintasan di editor admin; alamat
  tautan tidak valid ditolak saat menyimpan. Tanpa migration; artikel lama tidak berubah.
- [ ] Uji manual di `/admin/article`: format, simpan draf, pratinjau, terbitkan.
- [x] MCP `/api/mcp`: daftar, baca, panduan penulisan, buat dan ubah draf, terbitkan, hapus/arsipkan.
  Detail di [module/article-mcp.md](module/article-mcp.md). Tanpa migration.
- [x] Unggah gambar artikel ke R2 lewat presigned URL, dari MCP.
- [x] Editor admin menampilkan sampul dan gambar blok, dengan area unggah (tarik, pilih file, atau
  alamat), dan gaya neobrutalism yang sama dengan halaman admin lain (31 Desember 2026). Detail di
  [module/article.md](module/article.md#gambar-di-editor). Diuji dengan R2 tiruan lokal.
- [ ] Coba unggah satu gambar dari editor di production.
- [x] Login MCP dengan akun admin Nihongofy (OAuth), halaman persetujuan, dan pencabutan akses di
  `/admin/article/mcp`. Diuji lokal dengan client MCP resmi dan build produksi, tanpa DB production.
- [ ] Deploy, lalu hubungkan Claude chat dan Claude Code ke `https://nihongofy.id/api/mcp`.
- [ ] Coba unggah satu gambar kecil dari Claude chat ke R2 (izinkan domain R2 di Settings Claude).
- [ ] Pembersihan gambar artikel yang tidak jadi dipakai.
- [ ] Halaman detail artikel statis (lihat Fase 8.16), lalu `AppConfig.article` dinyalakan.

## Fase 8.22 — Kana: Kartu Belajar Hiragana dan Katakana (30 Desember 2026)

Klik huruf membuka kartu belajar: animasi urutan goresan, hint "mirip apa", dan latihan
menulis. Detail dan lisensi data di [module/kana.md](module/kana.md#kartu-belajar).

- [x] Data 104 goresan untuk 46 hiragana dari KanjiVG (CC BY-SA 3.0, atribusi tampil di dialog).
- [x] Hint bahasa Indonesia dan gambar garis orisinal untuk 46 huruf.
- [x] Latihan menulis dengan jari, mouse, dan pen; penilaian per goresan di browser, tidak disimpan.
- [x] Katakana dengan format yang sama: 108 goresan, 46 hint, latihan menulis.
- [x] Mode review tetap kartu balik.
- [ ] Uji manual di iPad dengan Apple Pencil: coretan tidak menggeser halaman, telapak tangan
  diabaikan, Scribble tidak mengganggu. Lalu di HP dengan jari.
- [x] Deploy hiragana (30 Desember 2026). Animasinya tidak jalan di production: `globals.css`
  yang terkirim masih versi lama, padahal build bersih dari commit yang sama memuatnya. Aturannya
  dipindah ke `src/features/kana/kana.css`.
- [x] Deploy katakana dan perbaikan animasi (30 Desember 2026, `05eb3c9`); CSS live memuat
  `kana-stroke-draw`.
- [x] Bunyi kana memakai rekaman ElevenLabs yang dipotong per huruf (45 MP3 di `public/kana/audio`),
  menggantikan suara browser. Cadangan suara browser tetap ada bila berkas gagal diputar.
- [ ] Dengarkan ke-45 bunyi dan tandai yang perlu dirender ulang.

## Fase 9 — Verifikasi & Polish

- [ ] `npm run build` setelah tiap perubahan struktural/server action/caching
- [x] Audit data-leak guard: pastikan `questionAnswer`/`explanation` tidak pernah terkirim ke client sebelum attempt disubmit (3 Oktober 2026). Ringkasan per jalur di [exam.md](module/exam.md#audit-data-leak-3-oktober-2026). Dua kebocoran diperbaiki: cara baca 漢字読み di dalam underline ikut terkirim di payload exam/latihan (kini dibuang server-side lewat `withoutUnderlineFurigana`), dan ekspor akun membawa `isCorrect` attempt yang belum selesai (kini `null`). Dikunci `src/lib/answer-key-guard.test.ts`
  - [x] Submit latihan guest memeriksa keanggotaan soal di cookie sebelum membaca kunci (3 Oktober 2026), sehingga tidak lagi menjadi oracle kunci untuk seluruh bank soal. Pilihan yang tidak ada di soal juga ditolak untuk guest — lihat [practice.md](module/practice.md#keterbatasan-dan-hardening)
- [x] Mode kerja tanpa furigana sama sekali (6 Oktober 2026): sebelumnya exam/latihan hanya membuang furigana di dalam underline 漢字読み, sehingga furigana dari data (mis. n5-2012-12 dokkai, nama orang, kanji di atas level) tetap tampil di soal dan pilihan. Kini `withoutFurigana`/`withoutQuestionFurigana` (`src/lib/japanese-markup.ts`) membuang semua furigana di server untuk instruksi, soal, bacaan, dan pilihan; data tidak dibersihkan dan furigana tetap tampil di review/mode baca. Prop `hideFuriganaInUnderline` dihapus. Dikunci `answer-key-guard.test.ts`. Uji manual di browser belum
- [x] Tren skor `/analytics` per attempt (6 Oktober 2026): sumbu X dulu memakai label tanggal sebagai kategori, sehingga dua attempt di hari yang sama ("06 Okt") dianggap satu titik oleh Recharts — hover titik ke-4 menampilkan paket & nilai attempt ke-3. Kini sumbu X = nomor attempt (`#n` + tanggal kecil), tooltip berisi waktu lengkap, paket, seksi, dan ketiga nilai. Grafik juga bisa di-toggle **Skor / Berbobot / Akurasi** (default Skor): akurasi (benar/total soal) bisa menyamarkan seksi yang jeblok, mis. akurasi 87% tapi skor 137/180 karena 読解 50%. `getAnalytics` kini menghitung `computeJlptScoreProjection` per attempt (angka sama dengan `/progress`) dan tabel mondai per level diambil dari query attempt yang sama (query `attemptAnswer` terpisah dihapus). Skor tampil apa adanya (/180) bila semua attempt berskala sama, selain itu dalam % dari skor maksimal. Dicek visual dengan data tiruan (desktop + 375px); uji manual dengan data asli belum
- [x] Kolom beku di tabel `/progress` (6 Oktober 2026): kolom Paket Ujian + Tanggal tetap terlihat saat tabel di-scroll horizontal, seperti freeze panes Excel (`position: sticky`, garis batas pakai inset box-shadow karena border sel `border-collapse` tidak ikut menempel). Lebar kolom Paket dikunci (`w-32`/`sm:w-48`) agar offset kolom Tanggal (`sm:left-52`) pas; di bawah `sm` hanya kolom Paket yang beku. Hover baris jadi opaque (`bg-neo-paper`) supaya sel beku tidak tembus. Dicek visual dengan data tiruan (desktop + 375px); uji manual belum
- [x] Report PDF `/progress` (6 Oktober 2026): export PDF jsPDF (tabel polos, kanji dibuang) diganti report yang dirender di server — `GET /api/progress/report?level=` dengan `@react-pdf/renderer` + font Noto Sans JP yang di-embed (kanji tampil, PDF ±50 KB berkat subsetting). Keputusan user (AskUserQuestion): unduhan langsung dari server, dan garis batas lulus resmi ditampilkan sebagai acuan (`JLPT_PASS_MARK` di `constants/jlpt.ts`, batas per seksi tidak dinilai). Isi: kartu skor, ringkasan otomatis, grafik tren /180, ringkasan per seksi, 3 mondai prioritas, batang akurasi mondai, tabel attempt, matriks mondai × attempt, catatan metodologi — detail di [progress.md](module/progress.md#export). Dependency `jspdf`/`jspdf-autotable` dihapus. `buildProgressReport` dikunci `report-data.test.ts`; render dicek dengan data tiruan (4 dan 15 attempt) via pdftoppm dan lewat runtime Next dev; `npm run verify` lulus dan trace build memuat file font. Uji manual unduh dengan akun asli belum
- [x] Simpan otomatis jawaban mock exam + lanjut di device lain (11 November 2026): `saveExamAnswersAction` menyimpan perubahan per soal (debounce ±0,8 detik, kirim saat tab disembunyikan/online, coba ulang bertahap, status di runner). Kolom baru `Attempt.currentSession` mengunci sesi yang sudah disubmit dan menggantikan resume berbasis "sesi tanpa jawaban"; submit menilai seluruh soal sesi dan mengklaim sesi lewat `update` bersyarat dalam satu transaksi. Pindah soal memakai `history.replaceState` sehingga tidak lagi merender ulang halaman di server. Detail di [exam.md](module/exam.md#simpan-otomatis-dan-lanjut-di-device-lain). Dikunci `src/features/exam/actions.test.ts` + guard kunci jawaban. Migration diterapkan 11 November 2026 (backfill 1 attempt berjalan cocok dengan aturan resume lama); uji manual lintas device belum
- [ ] Cek tema light/dark (CSS variables shadcn) konsisten di semua halaman
- [ ] Uji manual end-to-end: register → login → pilih paket → kerjakan (mock test & latihan per seksi) → submit → lihat hasil → tambah comment → cek analytics
