"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Download, RotateCcw, Share2, X } from "lucide-react";
import { JapaneseText } from "@/components/japanese-text";
import { Input } from "@/components/ui/input";
import { getMeterQuestion, meterAnswers, meterOptionText, scoreMeterAnswers, type MeterSession } from "../engine";
import { clipMeterName, METER_NAME_MAX, METER_PATH, METER_RESULT_COPY } from "../labels";
import type { MeterViewerState } from "../use-meter-viewer";
import { MeterHistoryPanel } from "./meter-history";
import { MeterLevelBoxes } from "./meter-level-boxes";
import type { MeterImageKind } from "../image-export";

const NAME_KEY = "nihongofy:jlpt-meter:name";
const IMAGE_DELAY_MS = 350;

export type MeterNextSteps = { flashcard: boolean; bunpou: boolean; testPackage: boolean };
type MeterImage = { file: File; url: string };
type MeterImages = Record<MeterImageKind, MeterImage>;

function readName(): string | null {
  try { return window.sessionStorage.getItem(NAME_KEY); } catch { return null; }
}

function SaveStatus({ viewer }: { viewer: MeterViewerState }) {
  const { save, retrySave } = viewer;
  if (save.status === "guest") {
    return (
      <p className="text-sm font-semibold">
        <Link href={{ pathname: "/login", query: { next: METER_PATH } }} prefetch={false} className="underline underline-offset-4">Masuk</Link>{" "}
        di tab ini untuk menyimpan hasilnya ke akunmu.
      </p>
    );
  }
  if (save.status === "error") {
    return (
      <p role="alert" className="flex flex-wrap items-center gap-3 text-sm font-semibold">
        {save.message}
        <button type="button" onClick={retrySave} className="underline underline-offset-4">Simpan lagi</button>
      </p>
    );
  }
  return <p role="status" className="text-sm font-semibold">{save.status === "saved" ? "Hasil tersimpan di akunmu." : "Menyimpan hasil…"}</p>;
}

export function MeterResult({
  session,
  viewer,
  nextSteps,
  onRetry,
}: {
  session: MeterSession;
  viewer: MeterViewerState;
  nextSteps: MeterNextSteps;
  onRetry: () => void;
}) {
  const answers = useMemo(() => meterAnswers(session), [session]);
  const score = useMemo(() => scoreMeterAnswers(answers), [answers]);
  const copy = METER_RESULT_COPY[score.level ?? "none"];
  // null = belum diketik; nama akun dipakai sampai user mengubahnya.
  const [typedName, setTypedName] = useState<string | null>(readName);
  const name = typedName ?? clipMeterName(viewer.displayName ?? "");
  const [images, setImages] = useState<MeterImages | null>(null);
  const [imageError, setImageError] = useState(false);
  const [message, setMessage] = useState("");
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  // Gambar disiapkan lebih dulu: menu share iOS menolak dibuka bila file baru
  // dibuat setelah tombol ditekan.
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const { createMeterImage } = await import("../image-export");
        const data = { name, level: score.level, levels: score.levels, finishedAt: session.finishedAt ?? session.startedAt };
        const [certificate, story] = await Promise.all([createMeterImage("certificate", data), createMeterImage("story", data)]);
        if (!active) return;
        setImages({
          certificate: { file: certificate, url: URL.createObjectURL(certificate) },
          story: { file: story, url: URL.createObjectURL(story) },
        });
        setImageError(false);
      } catch {
        if (active) setImageError(true);
      }
    }, IMAGE_DELAY_MS);
    return () => { active = false; window.clearTimeout(timer); };
  }, [name, score, session]);

  useEffect(() => () => {
    if (!images) return;
    URL.revokeObjectURL(images.certificate.url);
    URL.revokeObjectURL(images.story.url);
  }, [images]);

  function rename(value: string) {
    setTypedName(value);
    try { window.sessionStorage.setItem(NAME_KEY, value); } catch { /* nama tetap dipakai di halaman ini */ }
  }

  async function download(kind: MeterImageKind, note = "") {
    if (!images) return;
    const { downloadMeterImage } = await import("../image-export");
    downloadMeterImage(images[kind].file);
    setMessage(`${note}${kind === "story" ? "Gambar Story" : "Sertifikat"} diunduh.`);
  }

  async function share(kind: MeterImageKind) {
    if (!images) return;
    const { file } = images[kind];
    setMessage("");
    if (!navigator.canShare?.({ files: [file] })) {
      await download(kind, "Browser ini tidak punya menu share. ");
      return;
    }
    try {
      // Hanya file: teks tambahan membuat Instagram hilang dari menu share iOS.
      await navigator.share({ files: [file] });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      await download(kind, "Menu share gagal dibuka. ");
    }
  }

  const steps = [
    nextSteps.flashcard && { href: `/flashcard/deck/${copy.target.toLowerCase()}`, label: `Kosakata ${copy.target}`, prefetch: false as const },
    nextSteps.bunpou && { href: `/bunpou?level=${copy.target}`, label: `Bunpou ${copy.target}` },
    nextSteps.testPackage && { href: "/test-package", label: "Mock JLPT" },
  ].filter((step) => step !== false);

  const previews: { kind: MeterImageKind; title: string; alt: string; frame: string; shareLabel: string }[] = [
    { kind: "certificate", title: "Sertifikat", alt: "Pratinjau sertifikat perkiraan level", frame: "aspect-[1600/1131]", shareLabel: "Bagikan" },
    { kind: "story", title: "Story", alt: "Pratinjau gambar untuk Instagram Story", frame: "aspect-[9/16]", shareLabel: "Bagikan ke Story" },
  ];

  return (
    <div className="space-y-10 pb-8">
      <section className="neo-surface overflow-hidden bg-neo-yellow text-neo-ink shadow-neo-lg">
        <div className="grid gap-6 p-6 sm:p-9 md:grid-cols-[auto_1fr] md:items-center md:gap-10">
          <h1 ref={title} tabIndex={-1} className="outline-none">
            <span className="block text-base font-extrabold">Perkiraan levelmu</span>
            <span className="mt-1 block text-7xl leading-none font-black tracking-tighter sm:text-9xl">
              {score.level ?? <span className="block text-5xl sm:text-7xl">Menuju N5</span>}
            </span>
          </h1>
          <div>
            <p className="max-w-prose text-lg leading-8 font-semibold">{copy.summary}</p>
            <p className="mt-2 text-sm font-semibold">{score.correct} dari {answers.length} soal benar. Tiap level lulus dengan minimal 4 dari 6, dihitung berurutan dari N5.</p>
          </div>
        </div>
        <div className="border-t-[3px] border-neo-ink bg-white p-5 sm:p-7">
          <MeterLevelBoxes levels={score.levels} />
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <SaveStatus viewer={viewer} />
            <button type="button" onClick={onRetry} className="neo-button bg-white text-neo-ink"><RotateCcw className="size-4" aria-hidden="true" />Tes lagi</button>
          </div>
        </div>
      </section>

      <section aria-labelledby="meter-share-title">
        <h2 id="meter-share-title" className="text-3xl font-black sm:text-4xl">Bagikan hasilmu</h2>
        <div className="mt-5 max-w-md">
          <label htmlFor="meter-name" className="text-sm font-extrabold">Nama di gambar</label>
          <Input
            id="meter-name"
            className="neo-input mt-2 h-12 bg-white text-black dark:bg-white md:text-base"
            placeholder="Ketik namamu"
            autoComplete="name"
            maxLength={METER_NAME_MAX}
            value={name}
            onChange={(event) => rename(event.target.value)}
          />
        </div>
        <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1fr_18rem]">
          {previews.map((preview) => (
            <div key={preview.kind} className={preview.kind === "story" ? "mx-auto w-full max-w-72" : undefined}>
              <h3 className="sr-only">{preview.title}</h3>
              <div className={`${preview.frame} overflow-hidden rounded-lg border-[3px] border-neo-ink bg-white shadow-neo`}>
                {images
                  // eslint-disable-next-line @next/next/no-img-element -- blob lokal, bukan aset yang bisa dioptimalkan.
                  ? <img src={images[preview.kind].url} alt={preview.alt} className="size-full object-cover" />
                  : <div className="grid size-full place-items-center p-6 text-center text-sm font-bold text-slate-600">{imageError ? "Gambar gagal dibuat di browser ini. Ambil screenshot hasil di atas sebagai gantinya." : "Menyiapkan gambar…"}</div>}
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" disabled={!images} onClick={() => void share(preview.kind)} className="neo-button flex-1 bg-neo-blue text-neo-ink"><Share2 className="size-4" aria-hidden="true" />{preview.shareLabel}</button>
                <button type="button" disabled={!images} onClick={() => void download(preview.kind)} className="neo-button flex-1 bg-white text-neo-ink"><Download className="size-4" aria-hidden="true" />Unduh</button>
              </div>
            </div>
          ))}
        </div>
        <p role="status" className="mt-4 min-h-6 text-sm font-semibold">{message}</p>
        <p className="max-w-prose text-sm leading-6 text-muted-foreground">
          Di HP, pilih Instagram dari menu share. Kalau tombolnya tidak bereaksi, tekan lama gambarnya untuk menyimpan.
        </p>
      </section>

      {steps.length > 0 && (
        <section aria-labelledby="meter-next-title" className="neo-surface bg-neo-green p-6 text-neo-ink sm:p-8">
          <h2 id="meter-next-title" className="text-2xl font-black sm:text-3xl">
            {score.level === "N1" ? "Uji lagi di level N1" : `Lanjut ke ${copy.target}`}
          </h2>
          <div className="mt-5 flex flex-wrap gap-3">
            {steps.map((step) => (
              <Link key={step.href} href={step.href} prefetch={"prefetch" in step ? step.prefetch : undefined} className="neo-button bg-white text-neo-ink">{step.label}<ArrowRight className="size-4" aria-hidden="true" /></Link>
            ))}
          </div>
        </section>
      )}

      <details className="neo-surface group bg-white text-neo-ink">
        <summary className="cursor-pointer px-5 py-4 text-lg font-black sm:px-7">Cek jawabanmu</summary>
        <ol className="divide-y-2 divide-neo-ink/10 border-t-[3px] border-neo-ink">
          {answers.map((answer, index) => {
            const question = getMeterQuestion(answer.questionId);
            const correct = answer.choice === 0;
            return (
              <li key={answer.questionId} className="grid grid-cols-[auto_1fr] gap-x-4 px-5 py-4 sm:px-7">
                {correct ? <Check className="mt-1 size-5 text-green-800" aria-label="Benar" /> : <X className="mt-1 size-5 text-red-700" aria-label="Salah" />}
                <div className="min-w-0">
                  <p className="font-mono text-xs font-bold text-slate-600">{question.level} · soal {index + 1}</p>
                  {question.passage && <p lang="ja" className="font-japanese mt-2 text-sm leading-7 whitespace-pre-line text-slate-700">{question.passage}</p>}
                  <p lang="ja" className="font-japanese mt-1 text-base leading-8 whitespace-pre-line"><JapaneseText text={question.text} /></p>
                  <p className="mt-1 text-sm leading-6">Jawaban: <strong lang="ja" className="font-japanese">{question.correct}</strong></p>
                  {!correct && (
                    <p className="text-sm leading-6 text-slate-700">
                      Pilihanmu: <span lang="ja" className="font-japanese">{meterOptionText(question, answer.choice)}</span>
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </details>

      <MeterHistoryPanel viewer={viewer} />
    </div>
  );
}
