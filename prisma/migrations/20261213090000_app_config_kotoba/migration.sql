-- Tebak Kotoba Minna no Nihongo keluar dari modul Kana menjadi menu sendiri
-- (/kotoba) dengan flag sendiri. Default kolom sama dengan
-- FEATURE_TOGGLE_DEFAULTS.kotoba di src/lib/app-config.ts.
ALTER TABLE "AppConfig" ADD COLUMN "kotoba" BOOLEAN NOT NULL DEFAULT true;

-- Sebelumnya halaman ini ikut flag kana; baris yang sudah ada mengikuti nilai
-- itu supaya status halaman tidak berubah saat migrasi diterapkan.
UPDATE "AppConfig" SET "kotoba" = "kana";
