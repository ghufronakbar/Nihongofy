import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Eye,
  History,
  PlayCircle,
  Trophy,
} from "lucide-react";
import { getPublicTestPackageDetail } from "@/features/test-package/actions";
import {
  TestPackageViewerProvider,
  ViewerAttemptCount,
  ViewerAttemptList,
} from "@/features/test-package/components/package-viewer-history";
import { getTestPackageMetadata } from "@/features/test-package/queries";
import { StartAttemptActions } from "@/features/test-package/components/start-attempt-actions";
import { JLPT_SESSION_TIMING } from "@/constants/jlpt";
import type { JlptLevel } from "@prisma/client";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbJsonLd, testPackageJsonLd } from "@/lib/json-ld";
import { pageMetadata, privateMetadata } from "@/lib/seo";
import { testPackageSearchName } from "@/features/test-package/seo";

const LEVEL_BADGE_STYLES: Record<JlptLevel, string> = {
  N5: "bg-neo-green text-black",
  N4: "bg-neo-blue text-white",
  N3: "bg-neo-yellow text-black",
  N2: "bg-neo-coral text-white",
  N1: "bg-purple-400 text-white",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const testPackageId = Number(id);
  const testPackage = Number.isInteger(testPackageId)
    ? await getTestPackageMetadata(testPackageId)
    : null;

  if (!testPackage) {
    return privateMetadata(
      "Paket ujian tidak ditemukan",
      "Paket simulasi JLPT yang kamu cari sudah tidak tersedia.",
    );
  }

  const { label, officialName } = testPackageSearchName(testPackage.name, testPackage.jlptLevel);
  return pageMetadata({
    title: `Mock Test ${label}: Simulasi Online`,
    description: `Kerjakan soal ${label}${officialName ? ` (${officialName})` : ""} sebagai simulasi ujian berstandar resmi: ${testPackage.questionCount} soal dalam ${testPackage.sessionCount} sesi, total ${testPackage.totalMinutes} menit. Bisa mock test penuh, latihan per seksi, atau dibaca bersama kunci jawaban dan pembahasannya.`,
    path: `/test-package/${testPackage.id}`,
    ogTitle: `Mock Test ${label}`,
    ogDescription: `${testPackage.questionCount} soal, ${testPackage.sessionCount} sesi, durasi resmi ${testPackage.totalMinutes} menit. Kerjakan gratis di Nihongofy.`,
    ownSegmentImage: true,
  });
}

// Tidak ada path yang dirender saat build; tiap paket dirender saat pertama
// dikunjungi lalu di-cache (ISR). Perubahan admin memanggil
// updateTag(testPackageDetail), yang ikut membatalkan cache halaman ini.
export function generateStaticParams() {
  return [];
}

export default async function TestPackageDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const testPackageId = Number(id);

  if (!Number.isInteger(testPackageId)) {
    notFound();
  }

  const testPackage = await getPublicTestPackageDetail(testPackageId);

  const availableSections = Array.from(
    new Set(testPackage.testPackageItems.map((item) => item.section)),
  );

  const timing = JLPT_SESSION_TIMING[testPackage.jlptLevel];
  const levelStyle =
    LEVEL_BADGE_STYLES[testPackage.jlptLevel] || "bg-neo-blue text-white";

  const totalMinutes = timing.reduce(
    (total, session) => total + session.durationMinutes,
    0,
  );
  const searchLabel = testPackageSearchName(testPackage.name, testPackage.jlptLevel).label;

  return (
    <TestPackageViewerProvider testPackageId={testPackage.id}>
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
        <JsonLd
          data={[
            testPackageJsonLd({
              id: testPackage.id,
              name: searchLabel,
              jlptLevel: testPackage.jlptLevel,
              sessionCount: timing.length,
              totalMinutes,
            }),
            breadcrumbJsonLd([
              { name: "Beranda", path: "/" },
              { name: "Mock Test JLPT", path: "/test-package" },
              { name: searchLabel, path: `/test-package/${testPackage.id}` },
            ]),
          ]}
        />

        {/* Back link */}
        <div>
          <Link
            href="/test-package"
            className="neo-button bg-white text-black font-extrabold w-fit text-sm"
          >
            <ArrowLeft className="size-4" />
            Daftar Paket Ujian
          </Link>
        </div>

        {/* Hero Package Info */}
        <section className="neo-surface neo-grid-paper relative overflow-hidden bg-white p-6 sm:p-8 md:p-10 border-[3px] border-neo-ink shadow-neo-lg">
          <div
            className="absolute -top-10 -right-8 hidden size-36 rotate-12 border-[3px] border-neo-ink bg-neo-yellow shadow-neo sm:block"
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-3xl">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`border-[3px] border-neo-ink ${levelStyle} px-3.5 py-1 font-mono text-base font-black shadow-neo-sm`}
              >
                JLPT {testPackage.jlptLevel}
              </span>
              <span className="border-2 border-neo-ink bg-neo-paper px-3 py-1 font-mono text-xs font-bold shadow-neo-sm">
                STANDAR RESMI
              </span>
            </div>

            <h1 className="mt-4 text-3xl sm:text-5xl font-black uppercase text-neo-ink leading-tight tracking-tight">
              {testPackage.name}
            </h1>

            <p className="mt-3 text-base sm:text-lg font-semibold text-foreground/75">
              Latihan ujian berstandar JLPT resmi. Kerjakan full mock test dengan durasi waktu asli atau fokus latihan pada seksi tertentu.
            </p>

            <div className="mt-6 flex flex-wrap gap-3 font-mono text-xs font-black">
              <span className="flex items-center gap-1.5 border-2 border-neo-ink bg-white px-3 py-1.5 shadow-neo-sm">
                <BookOpen className="size-4 text-neo-blue" />
                {testPackage.testPackageItems.length} SESI UJIAN
              </span>
              <span className="flex items-center gap-1.5 border-2 border-neo-ink bg-neo-green px-3 py-1.5 shadow-neo-sm">
                <Trophy className="size-4 text-black" />
                SKALA 180 POIN
              </span>
              <span className="flex items-center gap-1.5 border-2 border-neo-ink bg-neo-yellow px-3 py-1.5 shadow-neo-sm">
                <History className="size-4 text-black" />
                <ViewerAttemptCount /> ATTEMPT SELESAI/BERJALAN
              </span>
            </div>
          </div>
        </section>

        {/* Official JLPT Timing */}
        <section className="neo-surface bg-neo-yellow/20 p-6 sm:p-7 border-[3px] border-neo-ink shadow-neo">
          <div className="flex items-center gap-3 mb-4">
            <div className="grid size-10 place-items-center rounded border-2 border-neo-ink bg-neo-yellow shadow-neo-sm shrink-0">
              <Clock className="size-5 text-black" strokeWidth={2.5} />
            </div>
            <div>
              <h2 className="text-xl font-black uppercase text-neo-ink">
                Waktu Ujian Resmi JLPT {testPackage.jlptLevel}
              </h2>
              <p className="text-xs font-semibold text-foreground/70">
                Acuan batas waktu resmi (pasang timer mandiri saat mengerjakan mock test).
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 mt-4">
            {timing.map((t) => (
              <div
                key={t.session}
                className="flex items-center justify-between border-2 border-neo-ink bg-white p-4 shadow-neo-sm rounded-lg"
              >
                <div>
                  <span className="font-mono text-xs font-black text-foreground/60 uppercase">
                    SESI {t.session}
                  </span>
                  <p className="font-black text-sm text-neo-ink mt-0.5">{t.label}</p>
                </div>
                <span className="border-2 border-neo-ink bg-neo-paper px-3 py-1 font-mono text-sm font-black shadow-neo-sm">
                  {t.durationMinutes} Menit
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Start Attempt Section */}
        <section className="neo-surface bg-white p-6 sm:p-8 border-[3px] border-neo-ink shadow-neo">
          <div className="flex items-center gap-3 mb-6">
            <div className="grid size-10 place-items-center rounded border-2 border-neo-ink bg-neo-blue text-white shadow-neo-sm shrink-0">
              <PlayCircle className="size-5" strokeWidth={2.5} />
            </div>
            <div>
              <h2 className="text-2xl font-black uppercase text-neo-ink">Mulai Mengerjakan</h2>
              <p className="text-xs font-semibold text-foreground/70">
                Pilih mode simulasi lengkap atau latihan fokus per seksi.
              </p>
            </div>
          </div>

          {availableSections.length === 0 ? (
            <p className="text-sm font-semibold text-muted-foreground">Belum ada soal di paket ini.</p>
          ) : (
            <StartAttemptActions
              testPackageId={testPackage.id}
              availableSections={availableSections}
            />
          )}
        </section>

        {/* History of Attempts on this Package */}
        <section className="neo-surface bg-white p-6 sm:p-8 border-[3px] border-neo-ink shadow-neo">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded border-2 border-neo-ink bg-neo-green text-black shadow-neo-sm shrink-0">
                <History className="size-5" strokeWidth={2.5} />
              </div>
              <div>
                <h2 className="text-2xl font-black uppercase text-neo-ink">Riwayat Paket Ini</h2>
                <p className="text-xs font-semibold text-foreground/70">
                  Attempt yang sudah pernah kamu kerjakan pada paket ini.
                </p>
              </div>
            </div>
            <span className="font-mono text-xs font-black border-2 border-neo-ink bg-neo-paper px-2.5 py-1 shadow-neo-sm">
              <ViewerAttemptCount /> ATTEMPT
            </span>
          </div>

          <ViewerAttemptList />
        </section>

        {/* Reading Mode Option Card */}
        <section className="neo-surface bg-neo-paper p-6 sm:p-8 border-[3px] border-neo-ink shadow-neo flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <span className="neo-kicker bg-white mb-2">MODE EKSPLORASI SOAL</span>
            <h3 className="text-2xl font-black text-neo-ink">Mau mempelajari bank soal tanpa ujian?</h3>
            <p className="mt-1 text-sm font-semibold text-foreground/70 max-w-xl">
              Buka mode baca untuk melihat seluruh stimulus, pilihan jawaban, kunci jawaban, dan pembahasan secara langsung.
            </p>
          </div>
          <Link
            href={`/test-package/${testPackage.id}/questions`}
            className="neo-button bg-white text-black font-black text-sm shrink-0 hover:bg-neo-yellow"
          >
            <Eye className="size-4" />
            Lihat Semua Soal (Mode Baca)
          </Link>
        </section>
      </div>
    </TestPackageViewerProvider>
  );
}
