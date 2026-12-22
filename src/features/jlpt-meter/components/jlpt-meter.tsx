"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Undo2, X } from "lucide-react";
import { JapaneseText } from "@/components/japanese-text";
import { LogoMark } from "@/components/logo-mark";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import {
  canUndoMeterAnswer,
  getMeterQuestion,
  METER_QUESTION_COUNT,
  meterOptionText,
  type MeterChoice,
  type MeterSession,
} from "../engine";
import { METER_INSTRUCTIONS } from "../labels";
import { useJlptMeter } from "../use-jlpt-meter";
import { useMeterViewer } from "../use-meter-viewer";
import { MeterHistoryPanel } from "./meter-history";
import { MeterResult, type MeterNextSteps } from "./meter-result";

function MeterIntro({ ready, onStart }: { ready: boolean; onStart: () => void }) {
  return (
    <section className="neo-surface overflow-hidden bg-neo-yellow text-neo-ink shadow-neo-lg">
      <div className="grid items-center gap-8 p-6 sm:p-10 md:grid-cols-[1.2fr_0.8fr]">
        <div>
          <h1 className="text-5xl leading-[0.95] font-black tracking-tighter sm:text-7xl">Kamu level JLPT berapa?</h1>
          <p className="mt-5 max-w-prose text-lg leading-8 font-semibold">
            Jawab {METER_QUESTION_COUNT} soal acak kosakata, tata bahasa, dan bacaan, lalu lihat perkiraan levelmu.
          </p>
          <button type="button" onClick={onStart} disabled={!ready} className="neo-button mt-7 w-full bg-neo-blue px-8 py-3.5 text-lg text-neo-ink sm:w-auto">
            Mulai tes<ArrowRight className="size-5" aria-hidden="true" />
          </button>
          <p className="mt-4 text-sm font-semibold">Sekitar 10 menit, tanpa login.</p>
        </div>
        <LogoMark className="mx-auto hidden w-full max-w-72 md:block" />
      </div>
    </section>
  );
}

function MeterRound({
  session,
  onAnswer,
  onUndo,
  onReset,
}: {
  session: MeterSession;
  onAnswer: (questionId: string, choice: MeterChoice) => void;
  onUndo: () => void;
  onReset: () => void;
}) {
  const index = session.answers.length;
  const { id, order } = session.questions[index];
  const question = getMeterQuestion(id);
  const number = index + 1;
  const [exitOpen, setExitOpen] = useState(false);
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    card.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [id]);

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (exitOpen || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      const option = ["1", "2", "3", "4"].indexOf(event.key);
      if (option >= 0) onAnswer(id, order[option] as MeterChoice);
      else return;
      event.preventDefault();
    }
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [exitOpen, id, onAnswer, order]);

  return (
    <div className="mx-auto max-w-3xl pb-8">
      <div className="flex items-center gap-4">
        <AlertDialog open={exitOpen} onOpenChange={setExitOpen}>
          <AlertDialogTrigger render={<button type="button" className="neo-button min-h-10 bg-white px-2.5 py-1.5 text-neo-ink" aria-label="Keluar dari tes" />}>
            <X className="size-5" aria-hidden="true" />
          </AlertDialogTrigger>
          <AlertDialogContent className="border-[3px] border-neo-ink">
            <AlertDialogHeader>
              <AlertDialogTitle>Keluar dari tes?</AlertDialogTitle>
              <AlertDialogDescription>Jawaban di tes ini akan dihapus dan tidak masuk riwayat.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Lanjutkan tes</AlertDialogCancel>
              <AlertDialogAction onClick={onReset}>Keluar</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <div
          role="progressbar"
          aria-label="Progres tes"
          aria-valuemin={0}
          aria-valuemax={METER_QUESTION_COUNT}
          aria-valuenow={number}
          aria-valuetext={`Soal ${number} dari ${METER_QUESTION_COUNT}`}
          className="h-5 flex-1 overflow-hidden rounded-full border-[3px] border-neo-ink bg-white"
        >
          <div className="h-full bg-neo-green transition-[width] duration-200" style={{ width: `${(number / METER_QUESTION_COUNT) * 100}%` }} />
        </div>
        <p className="min-w-16 text-right text-xl font-black tabular-nums">{number}/{METER_QUESTION_COUNT}</p>
      </div>

      <div ref={card} key={id} tabIndex={-1} className="neo-surface mt-6 bg-white p-5 text-neo-ink outline-none sm:p-8">
        <p className="text-sm font-bold text-slate-700">{METER_INSTRUCTIONS[question.kind]}</p>
        {question.passage && (
          <p lang="ja" className="font-japanese mt-4 rounded-lg border-2 border-neo-ink bg-[#eef5ff] p-4 text-base leading-8 whitespace-pre-line sm:p-5 sm:text-lg sm:leading-9">{question.passage}</p>
        )}
        <p lang="ja" className="font-japanese mt-4 text-xl leading-10 font-bold whitespace-pre-line sm:text-2xl sm:leading-[2.75rem]">
          <JapaneseText text={question.text} underlineClassName="underline decoration-neo-coral decoration-[3px] underline-offset-8" />
        </p>
      </div>

      <div key={`${id}-options`} className={cn("mt-6 grid gap-3", question.kind !== "dokkai" && "sm:grid-cols-2")} role="group" aria-label="Pilihan jawaban">
        {order.map((choice, option) => (
          <button
            key={choice}
            type="button"
            onClick={() => onAnswer(id, choice as MeterChoice)}
            className="neo-button justify-start bg-white px-4 py-3 text-left whitespace-normal text-neo-ink"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-neo-ink bg-neo-yellow font-mono text-xs" aria-hidden="true">{option + 1}</span>
            <span lang="ja" className="font-japanese text-base leading-7 font-bold sm:text-lg">{meterOptionText(question, choice)}</span>
          </button>
        ))}
      </div>

      <div className="mt-5 flex min-h-11 flex-wrap items-center justify-between gap-3">
        <p className="hidden text-xs text-muted-foreground md:block">Keyboard: 1–4 untuk menjawab.</p>
        {canUndoMeterAnswer(session) && (
          <button type="button" onClick={onUndo} className="ml-auto inline-flex min-h-11 items-center gap-2 text-sm font-bold underline-offset-4 hover:underline"><Undo2 className="size-4" aria-hidden="true" />Ubah jawaban sebelumnya</button>
        )}
      </div>
    </div>
  );
}

export function JlptMeter({ nextSteps }: { nextSteps: MeterNextSteps }) {
  const meter = useJlptMeter();
  const viewer = useMeterViewer(meter.session);

  if (meter.session?.finishedAt != null) {
    return <MeterResult key={meter.session.clientKey} session={meter.session} viewer={viewer} nextSteps={nextSteps} onRetry={meter.start} />;
  }
  if (meter.session) {
    return <MeterRound session={meter.session} onAnswer={meter.answer} onUndo={meter.undo} onReset={meter.reset} />;
  }
  return (
    <div className="space-y-10 pb-8">
      <MeterIntro ready={meter.ready} onStart={meter.start} />
      <MeterHistoryPanel viewer={viewer} />
      <p className="max-w-prose text-sm leading-6 text-muted-foreground">
        Hasilnya perkiraan dari soal latihan buatan Nihongofy, bukan skor resmi JLPT, dan belum mencakup choukai (mendengarkan). Untuk simulasi lengkap, kerjakan Mock JLPT.
      </p>
    </div>
  );
}
