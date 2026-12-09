-- Konfigurasi aplikasi yang bisa diubah tanpa redeploy, pengganti env
-- FEATURES_*. Tepat satu baris: id selalu 1 (CHECK di bawah). Bila barisnya
-- dihapus, aplikasi kembali memakai default di src/lib/app-config.ts, yang sama
-- dengan default kolom di sini.
CREATE TABLE "AppConfig" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "kana" BOOLEAN NOT NULL DEFAULT true,
    "flashcard" BOOLEAN NOT NULL DEFAULT true,
    "flashcardDiscussion" BOOLEAN NOT NULL DEFAULT true,
    "bunpou" BOOLEAN NOT NULL DEFAULT true,
    "bunpouDiscussion" BOOLEAN NOT NULL DEFAULT true,
    "practice" BOOLEAN NOT NULL DEFAULT true,
    "testPackage" BOOLEAN NOT NULL DEFAULT true,
    "history" BOOLEAN NOT NULL DEFAULT true,
    "progress" BOOLEAN NOT NULL DEFAULT true,
    "analytics" BOOLEAN NOT NULL DEFAULT true,
    "article" BOOLEAN NOT NULL DEFAULT true,
    "questionComment" BOOLEAN NOT NULL DEFAULT true,
    "questionDiscussion" BOOLEAN NOT NULL DEFAULT true,
    "report" BOOLEAN NOT NULL DEFAULT true,
    "conversation" BOOLEAN NOT NULL DEFAULT true,
    "speaking" BOOLEAN NOT NULL DEFAULT true,
    "publicProfile" BOOLEAN NOT NULL DEFAULT true,
    "follow" BOOLEAN NOT NULL DEFAULT true,
    "community" BOOLEAN NOT NULL DEFAULT true,
    "miniGames" BOOLEAN NOT NULL DEFAULT false,
    "kotobaClash" BOOLEAN NOT NULL DEFAULT false,
    "kanaWordRace" BOOLEAN NOT NULL DEFAULT false,
    "onigiriKitchen" BOOLEAN NOT NULL DEFAULT false,
    "dictionary" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AppConfig_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AppConfig_single_row" CHECK ("id" = 1)
);

-- Nilai yang sampai sekarang diset lewat env FEATURES_* (.env per 2026-12-09),
-- supaya deployment baru langsung memakai status modul yang sama tanpa env.
INSERT INTO "AppConfig" (
    "id",
    "kana", "flashcard", "flashcardDiscussion", "bunpou", "bunpouDiscussion",
    "practice", "testPackage", "history", "progress", "analytics", "article",
    "questionComment", "questionDiscussion", "report", "conversation", "speaking",
    "publicProfile", "follow", "community",
    "miniGames", "kotobaClash", "kanaWordRace", "onigiriKitchen", "dictionary"
) VALUES (
    1,
    true, false, true, true, true,
    true, true, true, true, true, false,
    true, true, true, false, false,
    true, true, true,
    true, true, true, false, false
);
