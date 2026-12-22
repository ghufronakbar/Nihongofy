-- Riwayat hasil JLPT Meter per user. Soalnya statis di repo; tabel ini hanya
-- menyimpan tes yang selesai, dengan skor yang dihitung ulang di server.

-- CreateTable
CREATE TABLE "JlptMeterAttempt" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "clientKey" UUID NOT NULL,
    "level" "JlptLevel",
    "correctCount" SMALLINT NOT NULL,
    "questionCount" SMALLINT NOT NULL,
    "durationSeconds" INTEGER NOT NULL,
    "answers" JSONB NOT NULL,
    "finishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JlptMeterAttempt_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "JlptMeterAttempt_counts_check" CHECK ("questionCount" > 0 AND "correctCount" BETWEEN 0 AND "questionCount"),
    CONSTRAINT "JlptMeterAttempt_duration_check" CHECK ("durationSeconds" >= 0),
    CONSTRAINT "JlptMeterAttempt_answers_check" CHECK (jsonb_typeof("answers") = 'array')
);

-- CreateIndex
CREATE INDEX "JlptMeterAttempt_userId_finishedAt_idx" ON "JlptMeterAttempt"("userId", "finishedAt");

-- CreateIndex
CREATE UNIQUE INDEX "JlptMeterAttempt_userId_clientKey_key" ON "JlptMeterAttempt"("userId", "clientKey");

-- AddForeignKey
ALTER TABLE "JlptMeterAttempt" ADD CONSTRAINT "JlptMeterAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Supabase Data API: akses hanya lewat Prisma server-side.
REVOKE ALL PRIVILEGES ON TABLE "JlptMeterAttempt" FROM anon, authenticated, service_role;
ALTER TABLE "JlptMeterAttempt" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON SEQUENCE "JlptMeterAttempt_id_seq" FROM anon, authenticated, service_role;
