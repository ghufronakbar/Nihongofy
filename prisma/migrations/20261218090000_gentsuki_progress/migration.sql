-- Progres belajar Gentsuki per user: jawaban terakhir per soal latihan bab dan
-- riwayat mock test. Materi tetap statis di repo; tabel ini hanya aktivitas user.

-- CreateTable
CREATE TABLE "GentsukiSoalProgress" (
    "userId" INTEGER NOT NULL,
    "soalId" VARCHAR(32) NOT NULL,
    "chapter" SMALLINT NOT NULL,
    "correctCount" INTEGER NOT NULL DEFAULT 0,
    "wrongCount" INTEGER NOT NULL DEFAULT 0,
    "lastCorrect" BOOLEAN NOT NULL,
    "lastAnsweredAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GentsukiSoalProgress_pkey" PRIMARY KEY ("userId","soalId"),
    CONSTRAINT "GentsukiSoalProgress_chapter_check" CHECK ("chapter" BETWEEN 1 AND 24),
    CONSTRAINT "GentsukiSoalProgress_counts_check" CHECK ("correctCount" >= 0 AND "wrongCount" >= 0)
);

-- CreateTable
CREATE TABLE "GentsukiMockAttempt" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "clientKey" UUID NOT NULL,
    "testNumber" SMALLINT NOT NULL,
    "score" SMALLINT NOT NULL,
    "maxScore" SMALLINT NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "correctQuestions" SMALLINT NOT NULL,
    "answeredQuestions" SMALLINT NOT NULL,
    "totalQuestions" SMALLINT NOT NULL,
    "durationSeconds" INTEGER NOT NULL,
    "answers" JSONB NOT NULL,
    "finishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GentsukiMockAttempt_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "GentsukiMockAttempt_score_check" CHECK ("score" BETWEEN 0 AND "maxScore"),
    CONSTRAINT "GentsukiMockAttempt_answers_check" CHECK (jsonb_typeof("answers") = 'object')
);

-- CreateIndex
CREATE INDEX "GentsukiSoalProgress_userId_chapter_idx" ON "GentsukiSoalProgress"("userId", "chapter");

-- CreateIndex
CREATE INDEX "GentsukiMockAttempt_userId_testNumber_finishedAt_idx" ON "GentsukiMockAttempt"("userId", "testNumber", "finishedAt");

-- CreateIndex
CREATE UNIQUE INDEX "GentsukiMockAttempt_userId_clientKey_key" ON "GentsukiMockAttempt"("userId", "clientKey");

-- AddForeignKey
ALTER TABLE "GentsukiSoalProgress" ADD CONSTRAINT "GentsukiSoalProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GentsukiMockAttempt" ADD CONSTRAINT "GentsukiMockAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Supabase Data API: akses hanya lewat Prisma server-side.
REVOKE ALL PRIVILEGES ON TABLE "GentsukiSoalProgress" FROM anon, authenticated, service_role;
ALTER TABLE "GentsukiSoalProgress" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE "GentsukiMockAttempt" FROM anon, authenticated, service_role;
ALTER TABLE "GentsukiMockAttempt" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON SEQUENCE "GentsukiMockAttempt_id_seq" FROM anon, authenticated, service_role;
