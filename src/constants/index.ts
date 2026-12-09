import { z } from "zod";

const optionalEnvString = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().trim().min(1).optional(),
);

const DEFAULT_GENTSUKI_DECK_URL =
  "https://cdn-nihongofy.lans.my.id/gentsuki/SIM_Gentsuki_Jepang_Lengkap_Vision.apkg";

const gentsukiDeckUrl = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.url().default(DEFAULT_GENTSUKI_DECK_URL),
);

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    APP_URL: z.url(),
    // URL publik ini aman masuk bundle browser. Nilai default menjaga halaman
    // unduhan tetap berfungsi tanpa konfigurasi tambahan di setiap environment.
    NEXT_PUBLIC_GENTSUKI_DECK_URL: gentsukiDeckUrl,
    DATABASE_URL: z.string().min(1),
    DIRECT_URL: z.string().min(1),
    SESSION_SECRET: z.string().min(1),
    R2_ACCOUNT_ID: z.string().trim().min(1),
    R2_ACCESS_KEY_ID: z.string().trim().min(1),
    R2_SECRET_ACCESS_KEY: z.string().min(1),
    R2_BUCKET: z.string().trim().min(1),
    // Custom domain bucket R2. Trailing slash dinormalisasi supaya penyusunan
    // URL object cukup `${base}/${key}`.
    R2_PUBLIC_BASE_URL: z.url().transform((value) => value.replace(/\/+$/, "")),
    UPSTASH_REDIS_REST_URL: z.url(),
    UPSTASH_REDIS_REST_TOKEN: z.string().min(1),
    REDIS_PREFIX: z.string().trim().min(1).max(64),
    SMTP_HOST: z.string().trim().min(1),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535),
    SMTP_SECURE: z.enum(["true", "false"]).transform((value) => value === "true"),
    SMTP_USER: z.string().trim().min(1),
    SMTP_APP_PASSWORD: z.string().min(1),
    SMTP_FROM_NAME: z.string().trim().min(1),
    SMTP_FROM_EMAIL: z.email(),
    CLOUDFLARE_TURNSTILE_SITEKEY: z.string().trim().min(1),
    CLOUDFLARE_TURNSTILE_SECRETKEY: z.string().trim().min(1),
    GOOGLE_CLIENT_ID: optionalEnvString,
    GOOGLE_CLIENT_SECRET: optionalEnvString,
    CRON_SECRET: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z.string().min(16).optional(),
    ),
    CONVERSATION_PROVIDER: z.enum(["mock", "openai"]).default("mock"),
    CONVERSATION_CHAT_MODEL: optionalEnvString,
    OPENAI_API_KEY: optionalEnvString,
    OPENAI_BASE_URL: optionalEnvString,
    VERCEL_ENV: optionalEnvString,
    // Probe infrastruktur hanya untuk operator, mati secara default.
    KOTOBA_PROBE_ENABLED: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
    KOTOBA_PROBE_SECRET: optionalEnvString,
    KOTOBA_PROBE_ORIGIN: optionalEnvString,
    KOTOBA_PROBE_RUN_ID: optionalEnvString,
    KOTOBA_PROBE_EXPIRES_AT: optionalEnvString,
  })
  .superRefine((value, context) => {
    // Status modul conversation kini ada di database (src/lib/app-config.ts),
    // jadi provider mock di produksi tidak lagi bisa ditolak di sini; modulnya
    // dimatikan saat runtime lewat `CONVERSATION_PROVIDER_READY`. Provider
    // openai tanpa key selalu salah konfigurasi, apa pun status modulnya.
    if (value.CONVERSATION_PROVIDER === "openai" && !value.OPENAI_API_KEY) {
      context.addIssue({
        code: "custom",
        path: ["OPENAI_API_KEY"],
        message: "OPENAI_API_KEY wajib diisi saat CONVERSATION_PROVIDER=openai.",
      });
    }

    if (Boolean(value.GOOGLE_CLIENT_ID) === Boolean(value.GOOGLE_CLIENT_SECRET)) return;

    context.addIssue({
      code: "custom",
      path: [value.GOOGLE_CLIENT_ID ? "GOOGLE_CLIENT_SECRET" : "GOOGLE_CLIENT_ID"],
      message: "Google OAuth client ID dan secret harus diisi bersama.",
    });
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  throw new Error(
    `Invalid environment variables: ${parsedEnv.error.issues
      .map((issue) => issue.path.join("."))
      .join(", ")}`,
  );
}

export const env = parsedEnv.data;

export const SESSION_COOKIE_NAME = "session";
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const MAX_ACTIVE_SESSIONS = 20;
export const SESSION_ACTIVITY_UPDATE_SECONDS = 15 * 60;

export const PENDING_VERIFICATION_COOKIE_NAME = "pending_email_verification";
export const PENDING_VERIFICATION_DURATION_SECONDS = 60 * 60 * 24;
export const EMAIL_VERIFICATION_DURATION_SECONDS = 30 * 60;
export const PASSWORD_RESET_DURATION_SECONDS = 15 * 60;
export const EMAIL_SEND_COOLDOWN_SECONDS = 60;
export const ACCOUNT_DELETION_GRACE_PERIOD_SECONDS = 7 * 24 * 60 * 60;
export const ACCOUNT_DELETION_CRON_BATCH_SIZE = 10;
// Alamat balasan pada laporan adalah data pribadi di baris yang bisa jadi tidak
// punya pemilik (guest). Setelah laporan selesai dan cukup tua, kolomnya
// dikosongkan cron; barisnya sendiri dipertahankan sebagai riwayat.
export const REPORT_REPLY_EMAIL_RETENTION_DAYS = 90;
export const REPORT_REPLY_EMAIL_CLEANUP_BATCH_SIZE = 200;
export const AVATAR_ORPHAN_GRACE_PERIOD_SECONDS = 2 * 60 * 60;
export const AVATAR_CLEANUP_CRON_BATCH_SIZE = 10;
// Lembar jawaban guest yang menunggu diklaim ke akun. TTL disamakan dengan
// jendela verifikasi email: jalur register baru punya session setelah user
// mengeklik tautan di email, yang bisa berjam-jam kemudian.
export const GUEST_ATTEMPT_STASH_COOKIE_NAME = "guest_attempt_stash";
export const GUEST_ATTEMPT_STASH_DURATION_SECONDS = 60 * 60 * 24;

export const GOOGLE_OAUTH_STATE_COOKIE_NAME = "google_oauth_state";
export const GOOGLE_OAUTH_REAUTH_COOKIE_NAME = "google_oauth_reauth";
export const GOOGLE_OAUTH_TRANSACTION_DURATION_SECONDS = 10 * 60;
export const GOOGLE_OAUTH_REAUTH_DURATION_SECONDS = 5 * 60;

export const BCRYPT_COST_FACTOR = 12;

// Batas tulis catatan dan diskusi per user, gabungan soal dan flashcard:
// membuat catatan, membalas, menyunting, dan membagikan ke diskusi. Konten publik
// hanya dimoderasi admin secara manual, jadi batas ini yang mencegah satu akun
// membanjiri diskusi. Ditegakkan lewat Redis (`limitByRedis`).
export const COMMENT_WRITE_RATE_LIMITS = [
  { seconds: 60, max: 8 },
  { seconds: 60 * 60, max: 60 },
  { seconds: 24 * 60 * 60, max: 300 },
] as const;
// Presigned upload gambar catatan. Tiap URL boleh dipakai satu PUT ke R2, jadi
// batas ini juga membatasi pemakaian storage.
export const COMMENT_IMAGE_UPLOAD_RATE_LIMITS = [
  { seconds: 60 * 60, max: 40 },
  { seconds: 24 * 60 * 60, max: 150 },
] as const;
// Suara "membantu" pada diskusi, terpisah dari kuota tulis supaya memberi suara
// tidak menghabiskan jatah menulis. Memberi dan menarik suara sama-sama dihitung.
export const COMMENT_VOTE_RATE_LIMITS = [{ seconds: 60 * 60, max: 60 }] as const;

// Follow dan permintaan follow baru per user. Tanpa batas ini satu akun dapat
// membanjiri antrean permintaan akun private orang lain. Berhenti mengikuti,
// membatalkan, menyetujui, dan menolak tidak dihitung.
// Membuat dan menyunting postingan, per user. Lebih ketat daripada komentar:
// postingan tampil di feed global yang dapat dibaca guest dan diindeks, jadi
// satu akun tidak boleh membanjirinya. Komentar postingan memakai
// COMMENT_WRITE_RATE_LIMITS, gambar memakai kuota upload komentar.
export const POST_WRITE_RATE_LIMITS = [
  { seconds: 60 * 60, max: 5 },
  { seconds: 24 * 60 * 60, max: 20 },
] as const;

// Like dan batal like pada postingan, terpisah dari suara diskusi.
export const POST_LIKE_RATE_LIMITS = [{ seconds: 60 * 60, max: 120 }] as const;

export const FOLLOW_RATE_LIMITS = [
  { seconds: 60 * 60, max: 30 },
  { seconds: 24 * 60 * 60, max: 200 },
] as const;

export const SITE_URL = new URL(env.APP_URL);
export const GENTSUKI_DECK_URL = env.NEXT_PUBLIC_GENTSUKI_DECK_URL;
export const GOOGLE_OAUTH_ENABLED = Boolean(
  env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET,
);

// ============================================================
// FEATURE FLAGS
// ============================================================

// Status modul (feature flag) disimpan di tabel `AppConfig`, bukan env: baca
// lewat `getFeatures()` dari src/lib/app-config.ts. Komponen client menerima
// objeknya lewat props (tipe `FeatureFlags`), bukan memanggil getter itu.
export type { FeatureFlags, FeatureName } from "@/lib/app-config";

// O-6: provider mock tidak boleh melayani deployment produksi. Dicek lewat
// VERCEL_ENV, bukan NODE_ENV, supaya `next build` lokal tetap bisa jalan. Bila
// false, modul conversation (dan speaking) dianggap mati walau flag-nya aktif.
export const CONVERSATION_PROVIDER_READY = !(
  env.CONVERSATION_PROVIDER === "mock" && env.VERCEL_ENV === "production"
);

export const KOTOBA_GUEST_COOKIE_NAME = "__Host-kotoba_guest";
export const KOTOBA_ROOM_CREATE_RATE_LIMIT = { maximum: 20, seconds: 60 } as const;

// ============================================================
// CONVERSATION & SPEAKING
// ============================================================

export const CONVERSATION_PROVIDER = env.CONVERSATION_PROVIDER;
export const CONVERSATION_CHAT_MODEL = env.CONVERSATION_CHAT_MODEL ?? "gpt-5.6-luna";

// Konstanta conversation yang tidak berasal dari env ada di
// `src/constants/conversation.ts` supaya dapat diimpor komponen client tanpa
// ikut menarik validasi env server ke bundle browser.
