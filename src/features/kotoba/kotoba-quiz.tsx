"use client";

import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import Link from "next/link";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Check, Clock3, Eye, RefreshCw, RotateCcw, SkipForward, Timer, TimerOff, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { speakJapanese } from "@/features/study/lib/tts";
import { cn } from "@/lib/utils";
import { formatQuizDuration } from "@/features/kana/quiz/engine";
import { getKotoba, getKotobaByBabs, KOTOBA_BABS, KOTOBA_BOOKS, KOTOBA_ENTRIES, type KotobaEntry, type KotobaScope } from "./data";
import { countKotobaQuestions, formatBabs, formatKotobaLength, KOTOBA_TIME_LIMIT, kotobaFront, kotobaLengthLimit, KotobaQuizSetupSchema, type KotobaFront, type KotobaQuizSession, type KotobaQuizSetup, type KotobaVerdict } from "./engine";
import { KotobaResults } from "./kotoba-results";
import { useKotobaQuiz } from "./use-kotoba-quiz";

const LENGTH_OPTION = "flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border-2 border-neo-ink bg-white px-1.5 py-3 text-xs font-extrabold sm:gap-2 sm:px-2 sm:text-sm has-checked:bg-neo-yellow has-checked:shadow-neo-sm focus-within:outline-3 focus-within:outline-offset-3";
const SCOPE_OPTIONS = [
  ["semua", "Semua kata", "Kosakata utama bab beserta kata tambahan."],
  ["inti", "Inti saja", "Hanya kosakata utama bab, termasuk ungkapan percakapannya."],
] as const;

function extraLabel(entry: KotobaEntry): string {
  return entry.kind === "referensi" ? `Kata tambahan · referensi: ${entry.topic}` : "Kata tambahan · nama diri";
}

// `check`: mode balik kartu, kartu sudah dibalik dan menunggu penilaianmu sendiri.
type Outcome = "correct" | "wrong" | "skipped" | "timeout" | "check";

const OUTCOME_STYLES: Record<Outcome, { back: string; label: string }> = {
  correct: { back: "bg-emerald-100", label: "Benar" },
  wrong: { back: "bg-red-100", label: "Belum tepat" },
  skipped: { back: "bg-amber-100", label: "Dilewati" },
  timeout: { back: "bg-orange-100", label: "Waktu habis" },
  check: { back: "bg-sky-100", label: "Cek tebakanmu" },
};

const OUTCOME_STATUS: Record<Outcome, string> = { correct: "Benar!", wrong: "Belum tepat.", skipped: "Dilewati.", timeout: "Waktu habis.", check: "Kartu dibalik." };
const OUTCOME_ICONS: Record<Outcome, ReactNode> = {
  correct: <Check className="size-3.5" />,
  wrong: <X className="size-3.5 text-red-700" />,
  skipped: <SkipForward className="size-3.5" />,
  timeout: <TimerOff className="size-3.5" />,
  check: <Eye className="size-3.5" />,
};

function frontSize(text: string): string {
  const length = Array.from(text).length;
  if (length <= 2) return "text-8xl sm:text-9xl";
  if (length <= 4) return "text-7xl sm:text-8xl";
  if (length <= 7) return "text-5xl sm:text-7xl";
  if (length <= 11) return "text-4xl sm:text-5xl";
  return "text-2xl sm:text-4xl";
}

function backSize(text: string): string {
  const length = Array.from(text).length;
  if (length <= 4) return "text-6xl sm:text-7xl";
  if (length <= 7) return "text-4xl sm:text-5xl";
  if (length <= 11) return "text-3xl sm:text-4xl";
  return "text-xl sm:text-3xl";
}

function speakableKana(entry: KotobaEntry): string {
  return entry.kana.replace(/[〜（）「」？／…]/g, " ").trim();
}

const TIMER_OPTION = "relative flex min-h-16 cursor-pointer items-center gap-2 rounded-lg border-2 border-neo-ink bg-white px-3 py-2 text-sm font-extrabold has-checked:bg-neo-yellow has-checked:shadow-neo-sm focus-within:outline-3 focus-within:outline-offset-3";

function TimerField({ value, onChange, onBlur, error }: { value: number | null; onChange: (value: number | null) => void; onBlur: () => void; error?: string }) {
  const [text, setText] = useState(String(value ?? KOTOBA_TIME_LIMIT.default));
  // Teks kosong menjadi NaN supaya schema menampilkan pesan, bukan diam-diam kembali ke nol.
  const seconds = (raw: string) => (raw.trim() === "" ? Number.NaN : Number(raw));

  return <fieldset aria-describedby={error ? "kotoba-timer-error" : "kotoba-timer-help"}>
    <legend className="mb-3 text-sm font-extrabold">Timer per kata</legend>
    <div className="grid grid-cols-2 gap-3">
      <label className={TIMER_OPTION}>
        <input type="radio" name="kotoba-timer" className="size-4 shrink-0 accent-black" checked={value === null} onChange={() => onChange(null)} onBlur={onBlur} />Tanpa batas
      </label>
      <label className={TIMER_OPTION}>
        <input type="radio" name="kotoba-timer" className="size-4 shrink-0 accent-black" checked={value !== null} onChange={() => onChange(seconds(text))} onBlur={onBlur} />
        <Input type="number" inputMode="numeric" min={KOTOBA_TIME_LIMIT.min} max={KOTOBA_TIME_LIMIT.max} step={1} value={text} aria-label="Batas waktu per kata dalam detik" aria-invalid={Boolean(error)}
          className="h-10 w-18 border-2 border-neo-ink bg-white px-2 text-center text-base font-extrabold text-black dark:bg-white"
          onFocus={() => { if (value === null) onChange(seconds(text)); }}
          onChange={(event) => { setText(event.target.value); onChange(seconds(event.target.value)); }} onBlur={onBlur} />
        detik
      </label>
    </div>
    {error ? <p id="kotoba-timer-error" role="alert" className="mt-2 text-sm font-bold text-red-700">{error}</p> : <p id="kotoba-timer-help" className="mt-2 text-xs leading-5 text-slate-600">{KOTOBA_TIME_LIMIT.min}–{KOTOBA_TIME_LIMIT.max} detik. Bila waktu habis, kartu langsung dibalik dan kata dicatat &ldquo;waktu habis&rdquo;.</p>}
  </fieldset>;
}

function KotobaSetupForm({ defaults, ready, onStart }: { defaults: KotobaQuizSetup; ready: boolean; onStart: (setup: KotobaQuizSetup) => void }) {
  const { register, control, handleSubmit, formState: { errors } } = useForm<KotobaQuizSetup>({ resolver: zodResolver(KotobaQuizSetupSchema), defaultValues: defaults });
  const babs = useWatch({ control, name: "babs" });
  const scope = useWatch({ control, name: "scope" });
  const mode = useWatch({ control, name: "mode" });
  const length = useWatch({ control, name: "length" });
  const poolSize = getKotobaByBabs(babs, scope).length;
  const perBabLimit = kotobaLengthLimit(length);
  // Bab yang katanya kurang dari jumlah per bab memakai semua katanya; beri tahu sebelum mulai.
  const shortBabs = perBabLimit?.perBab ? babs.filter((bab) => getKotobaByBabs([bab], scope).length < perBabLimit.count) : [];

  return <div className="grid items-center gap-10 py-5 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:py-12">
    <div>
      <span className="neo-kicker">Kana lab / Tebak kotoba</span>
      <h1 className="mt-6 text-5xl leading-[1.02] tracking-tighter sm:text-7xl">Kotoba per bab.<br />Masih ingat artinya?</h1>
      <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground">Kosakata Minna no Nihongo I dan II, Bab 1–50. Lihat katanya, tebak artinya dari empat pilihan atau cukup di kepala, lalu balik kartunya untuk melihat tulisan lengkap.</p>
      <dl className="mt-8 grid max-w-md grid-cols-3 border-y-2 border-neo-ink py-5">
        {[[String(KOTOBA_BABS.length), "bab tersedia"], [String(KOTOBA_ENTRIES.length), "kotoba"], ["2", "mode tebak"]].map(([value, label]) => <div key={label}><dt className="text-2xl font-black sm:text-3xl">{value}</dt><dd className="mt-1 text-xs text-muted-foreground">{label}</dd></div>)}
      </dl>
      <p className="mt-5 max-w-md text-sm leading-6 text-muted-foreground">Tanpa login. Kata yang salah bisa langsung diulang setelah selesai.</p>
    </div>
    <section className="relative rounded-lg border-[3px] border-neo-ink bg-white text-neo-ink shadow-neo-lg" aria-labelledby="kotoba-setup-title">
      <div className="flex items-center justify-between gap-4 border-b-[3px] border-neo-ink bg-neo-blue px-5 py-4 sm:px-7">
        <h2 id="kotoba-setup-title" className="text-2xl">Atur kartumu</h2><span lang="ja" className="font-japanese text-4xl" aria-hidden="true">語</span>
      </div>
      <form noValidate className="space-y-6 p-5 sm:p-7" onSubmit={handleSubmit(onStart)}>
        <div>
          <label htmlFor="kotoba-nickname" className="block text-sm font-extrabold">Nickname kamu</label>
          <Input id="kotoba-nickname" className="neo-input mt-2 h-12 bg-white text-black dark:bg-white md:text-base" placeholder="Nama yang akan tampil di hasil" autoComplete="nickname" maxLength={32} aria-invalid={Boolean(errors.nickname)} aria-describedby={errors.nickname ? "kotoba-nickname-error" : undefined} {...register("nickname")} />
          {errors.nickname && <p id="kotoba-nickname-error" role="alert" className="mt-2 text-sm font-bold text-red-700">{errors.nickname.message}</p>}
        </div>
        <Controller control={control} name="babs" render={({ field }) => <fieldset aria-describedby={errors.babs ? "kotoba-babs-error" : undefined}>
          <legend className="mb-3 text-sm font-extrabold">Bab Minna no Nihongo</legend>
          <div className="space-y-5">
            {KOTOBA_BOOKS.map((book) => {
              const allChosen = book.babs.every((bab) => field.value.includes(bab));
              return <div key={book.title} role="group" aria-labelledby={`kotoba-book-${book.short}`}>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <p id={`kotoba-book-${book.short}`} className="text-xs font-extrabold">{book.title} <span className="font-semibold text-slate-600">· Bab {book.babs[0]}–{book.babs[book.babs.length - 1]}</span></p>
                  <Button type="button" variant="ghost" className="min-h-9 px-2 text-xs font-bold underline underline-offset-4" onClick={() => field.onChange(allChosen
                    ? field.value.filter((bab) => !book.babs.includes(bab))
                    : [...new Set([...field.value, ...book.babs])].sort((a, b) => a - b))}>{allChosen ? "Kosongkan" : `Pilih semua ${book.short}`}</Button>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {book.babs.map((bab) => <label key={bab} className="relative flex cursor-pointer flex-col items-center rounded-lg border-2 border-neo-ink bg-white px-1 py-3 has-checked:bg-neo-yellow has-checked:shadow-neo-sm focus-within:outline-3 focus-within:outline-offset-3">
                    <input type="checkbox" className="sr-only" checked={field.value.includes(bab)} onBlur={field.onBlur} onChange={(event) => field.onChange(event.target.checked ? [...field.value, bab].sort((a, b) => a - b) : field.value.filter((item) => item !== bab))} />
                    <span className="text-2xl font-black">{bab}</span>
                    <span className="mt-0.5 text-[10px] font-bold text-slate-600">{getKotobaByBabs([bab], scope).length} kata</span>
                  </label>)}
                </div>
              </div>;
            })}
          </div>
          {errors.babs ? <p id="kotoba-babs-error" role="alert" className="mt-2 text-sm font-bold text-red-700">{errors.babs.message}</p> : <p className="mt-2 text-xs text-slate-600">Boleh pilih lebih dari satu bab.</p>}
        </fieldset>} />
        <fieldset aria-describedby="kotoba-scope-help">
          <legend className="mb-3 text-sm font-extrabold">Kata yang diuji</legend>
          <div className="grid grid-cols-2 gap-3">
            {SCOPE_OPTIONS.map(([value, label, hint]) => <label key={value} className="relative flex cursor-pointer items-start gap-2 rounded-lg border-2 border-neo-ink bg-white px-3 py-3 has-checked:bg-neo-yellow has-checked:shadow-neo-sm focus-within:outline-3 focus-within:outline-offset-3 sm:gap-3">
              <input type="radio" value={value} className="mt-0.5 size-4 shrink-0 accent-black" {...register("scope")} /><span><span className="block text-sm font-extrabold">{label}</span><span className="mt-1 block text-[11px] leading-4 text-slate-600">{hint}</span></span>
            </label>)}
          </div>
          <p id="kotoba-scope-help" className="mt-2 text-xs leading-5 text-slate-600">Kata tambahan adalah kosakata referensi bertema di akhir Bab 13–25 (tempat di kota, stasiun, pekerjaan, tubuh, dan lainnya) serta nama diri: nama kota, negara, tempat, orang, dan produk yang hanya muncul di latihan, percakapan, atau bacaan.</p>
        </fieldset>
        <fieldset>
          <legend className="mb-3 text-sm font-extrabold">Tampilan depan kartu</legend>
          <div className="grid grid-cols-2 gap-3">
            {([["kana", "わたし", "Hiragana / katakana"], ["kanji", "私", "Kanji"]] as const).map(([value, sample, label]) => <label key={value} className="relative flex cursor-pointer items-center gap-2 rounded-lg border-2 border-neo-ink bg-white px-3 py-4 has-checked:bg-neo-yellow has-checked:shadow-neo-sm focus-within:outline-3 focus-within:outline-offset-3 sm:gap-3">
              <input type="radio" value={value} className="size-4 shrink-0 accent-black" {...register("front")} /><span><span lang="ja" className="font-japanese block text-2xl">{sample}</span><span className="mt-1 block text-xs font-extrabold sm:text-sm">{label}</span></span>
            </label>)}
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-600">Bagian belakang selalu lengkap: kana, kanji, dan arti. Kata tanpa kanji tetap tampil dalam kana.</p>
        </fieldset>
        <fieldset>
          <legend className="mb-3 text-sm font-extrabold">Cara menebak</legend>
          <div className="grid grid-cols-2 gap-3">
            {([["choice", "4 pilihan", "Pilih arti yang tepat"], ["flip", "Balik kartu", "Tebak sendiri, nilai benar/salah"]] as const).map(([value, label, help]) => <label key={value} className="relative flex cursor-pointer items-center gap-2 rounded-lg border-2 border-neo-ink bg-white px-3 py-3 has-checked:bg-neo-yellow has-checked:shadow-neo-sm focus-within:outline-3 focus-within:outline-offset-3 sm:gap-3">
              <input type="radio" value={value} className="size-4 shrink-0 accent-black" {...register("mode")} /><span><span className="block text-sm font-extrabold">{label}</span><span className="mt-0.5 block text-[11px] leading-4 text-slate-600 sm:text-xs">{help}</span></span>
            </label>)}
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-600">{mode === "flip" ? "Tebak artinya dalam hati, balik kartu, lalu tandai benar atau salah. Setiap kata muncul sekali saja, tanpa diulang." : "Setiap kata punya empat pilihan arti. Kata yang belum tahu boleh dilewati."}</p>
        </fieldset>
        <fieldset aria-describedby="kotoba-length-help">
          <legend className="mb-3 text-sm font-extrabold">Jumlah soal</legend>
          <div className="grid grid-cols-3 gap-3">
            {(["10", "20", "all"] as const).map((value) => <label key={value} className={LENGTH_OPTION}>
              <input type="radio" value={value} className="size-4 accent-black" {...register("length")} />{value === "all" ? `Semua (${poolSize})` : formatKotobaLength(value)}
            </label>)}
          </div>
          <p className="mt-3 mb-2 text-xs font-bold text-slate-700">Atau ambil sama rata dari setiap bab</p>
          <div className="grid grid-cols-2 gap-3">
            {(["10-bab", "20-bab"] as const).map((value) => <label key={value} className={LENGTH_OPTION}>
              <input type="radio" value={value} className="size-4 accent-black" {...register("length")} /><span>{formatKotobaLength(value)} <span className="font-semibold text-slate-600">({countKotobaQuestions(babs, scope, value)})</span></span>
            </label>)}
          </div>
          <p id="kotoba-length-help" className="mt-2 text-xs leading-5 text-slate-600">{perBabLimit?.perBab
            ? `${babs.length} bab × ${perBabLimit.count} kata = ${countKotobaQuestions(babs, scope, length)} soal, diacak lintas bab. Hasilnya dirinci per bab.${shortBabs.length ? ` ${formatBabs(shortBabs)} memakai semua katanya karena kurang dari ${perBabLimit.count}.` : ""}`
            : "Pilihan per bab mengambil jumlah kata yang sama dari setiap bab, cocok untuk ulangan beberapa bab sekaligus."}</p>
        </fieldset>
        <Controller control={control} name="timeLimit" render={({ field }) => <TimerField value={field.value} onChange={field.onChange} onBlur={field.onBlur} error={errors.timeLimit?.message} />} />
        <Button type="submit" disabled={!ready} className="neo-button h-13 w-full border-[3px] border-neo-ink bg-neo-yellow text-base font-extrabold text-neo-ink">{ready ? "Mulai tebak kotoba" : "Menyiapkan kartu…"}<ArrowRight className="size-5" /></Button>
        <p className="text-[11px] leading-5 text-slate-500">{mode === "flip" ? "Urutan kata diacak. Waktu dihitung sampai kartu dibalik; menilai benar/salah tidak ikut dihitung." : "Urutan kata dan pilihan diacak. Pengecoh diambil dari kata sejenis di bab yang dipilih, misalnya sesama nama hari atau tanggal."}</p>
      </form>
    </section>
  </div>;
}

function KotobaCard({ entry, front, flipped, outcome, title, onFlip }: { entry: KotobaEntry; front: KotobaFront; flipped: boolean; outcome: Outcome | null; title: Ref<HTMLHeadingElement>; onFlip?: () => void }) {
  const [speech, setSpeech] = useState("");
  const shown = kotobaFront(entry, front);
  const other = shown === entry.kana ? entry.kanji : entry.kana;

  return <div className={cn("kana-flip-card h-72 sm:h-80", flipped && "is-flipped")}>
    <div className="kana-flip-card-inner motion-reduce:transition-none">
      {/* Klik kartu hanya jalan pintas; tombol "Balik kartu" tetap menjadi kontrol yang bisa difokus. */}
      <section inert={flipped} aria-hidden={flipped} onClick={onFlip} className={cn("kana-flip-face flex flex-col items-center justify-center rounded-lg border-[3px] border-neo-ink bg-white px-6 py-6 text-neo-ink shadow-neo", onFlip && "cursor-pointer")}>
        <p className="absolute top-4 left-4 font-mono text-[10px] font-bold tracking-widest uppercase text-slate-500">Bab {entry.bab}</p>
        <p className="absolute top-4 right-4 font-mono text-[10px] font-bold tracking-widest uppercase text-slate-500">{shown === entry.kana ? "Kana" : "Kanji"}</p>
        <h1 ref={flipped ? undefined : title} tabIndex={-1} className={cn("font-japanese max-w-full text-center leading-tight font-normal break-words outline-none", frontSize(shown))}><span lang="ja">{shown}</span></h1>
        <p className="mt-4 text-xs font-semibold text-slate-500">{onFlip ? "Ingat artinya? Balik kartu untuk cek." : "Apa artinya?"}</p>
      </section>
      <section inert={!flipped} aria-hidden={!flipped} className={cn("kana-flip-face kana-flip-back flex flex-col items-center justify-center rounded-lg border-[3px] border-neo-ink px-6 py-6 text-neo-ink shadow-neo", OUTCOME_STYLES[outcome ?? "correct"].back)}>
        <p className="absolute top-4 left-4 flex items-center gap-1 border-2 border-neo-ink bg-white px-2 py-0.5 text-xs font-black uppercase">{OUTCOME_ICONS[outcome ?? "correct"]}{OUTCOME_STYLES[outcome ?? "correct"].label}</p>
        <Button type="button" variant="ghost" className="absolute top-2.5 right-2.5 min-h-10 text-xs font-bold" onClick={() => { const result = speakJapanese(speakableKana(entry)); setSpeech(result.ok ? "" : result.message); }}><Volume2 className="size-4" />Dengar</Button>
        <p lang="ja" className={cn("font-japanese max-w-full text-center leading-tight break-words", backSize(shown))}>{shown}</p>
        {other && <p lang="ja" className="font-japanese mt-2 max-w-full text-center text-xl break-words text-slate-700 sm:text-2xl">{other}</p>}
        <p className="mt-4 max-w-md text-center text-lg leading-snug font-extrabold sm:text-xl">{entry.meaning}</p>
        {entry.note && <p className="mt-2 max-w-md text-center text-xs leading-5 text-slate-700 sm:text-sm">{entry.note}</p>}
        {entry.kind !== "inti" && <p className="mt-2 text-[10px] font-bold tracking-wider text-slate-600 uppercase">{extraLabel(entry)}</p>}
        {speech && <p role="status" className="absolute bottom-3 px-4 text-center text-[11px] text-slate-700">{speech}</p>}
      </section>
    </div>
  </div>;
}

function KotobaRound({ session, onAnswer, onReveal, onJudge, onAdvance, onReset }: { session: KotobaQuizSession; onAnswer: (key: string, selectedKey: string | null) => void; onReveal: (key: string) => void; onJudge: (key: string, verdict: KotobaVerdict) => void; onAdvance: () => void; onReset: () => void }) {
  const flipMode = session.mode === "flip";
  const pending = session.questionStartedAt === null;
  const revealing = pending && session.answers.length > 0;
  // Mode balik kartu: kartu sudah dibalik dan menunggu penilaian benar/salah.
  const judging = flipMode && !pending && session.revealedMs !== null;
  const index = revealing ? session.answers.length - 1 : session.answers.length;
  const question = session.questions[index];
  const entry = getKotoba(question.key);
  const answer = revealing ? session.answers[index] : undefined;
  const isLast = index === session.questions.length - 1;
  const title = useRef<HTMLHeadingElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const verdicts = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => Date.now());
  const [resetOpen, setResetOpen] = useState(false);
  const elapsedMs = judging ? (session.revealedMs ?? 0) : pending ? (answer?.elapsedMs ?? 0) : Math.max(0, now - (session.questionStartedAt ?? now));
  const limitMs = session.timeLimit === null ? null : session.timeLimit * 1000;
  const leftMs = limitMs === null ? null : Math.max(0, limitMs - elapsedMs);
  // Peringatan merah di 3 detik terakhir, atau 30% terakhir untuk timer yang sangat pendek.
  const lowTime = leftMs !== null && limitMs !== null && !pending && !judging && leftMs <= Math.min(3000, limitMs * 0.3);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (revealing) next.current?.focus({ preventScroll: true });
    else if (judging) verdicts.current?.focus({ preventScroll: true });
    else title.current?.focus({ preventScroll: true });
  }, [index, revealing, judging]);

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || resetOpen || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return;
      // A focused button already turns Enter and Space into its own click.
      const onButton = event.target instanceof HTMLButtonElement;
      const key = event.key.toLowerCase();
      if (flipMode && !pending && !judging && (key === "f" || ((key === " " || key === "enter") && !onButton))) {
        event.preventDefault();
        onReveal(question.key);
      } else if (judging && (key === "1" || key === "b")) {
        event.preventDefault();
        onJudge(question.key, "correct");
      } else if (judging && (key === "2" || key === "s")) {
        event.preventDefault();
        onJudge(question.key, "wrong");
      } else if (!flipMode && !pending && ["1", "2", "3", "4"].includes(key)) {
        event.preventDefault();
        onAnswer(question.key, question.options[Number(key) - 1]);
      } else if (!flipMode && !pending && key === "l") {
        event.preventDefault();
        onAnswer(question.key, null);
      } else if (revealing && key === "enter" && !onButton) {
        event.preventDefault();
        onAdvance();
      }
    }
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [onAnswer, onReveal, onJudge, onAdvance, flipMode, judging, pending, question, resetOpen, revealing]);

  if (!entry) return null;
  const outcome: Outcome | null = judging ? "check" : !answer ? null
    : answer.verdict ? answer.verdict
    : answer.selectedKey === null ? (limitMs !== null && answer.elapsedMs >= limitMs ? "timeout" : "skipped")
    : answer.selectedKey === answer.key ? "correct" : "wrong";
  const hint = flipMode
    ? (judging ? "Tekan 1 atau B bila tebakanmu benar, 2 atau S bila salah." : "Tebak artinya dalam hati, lalu tekan Spasi untuk membalik kartu.")
    : "Pilih arti yang tepat dengan tombol 1–4, atau tekan L untuk melewati.";

  return <div className="mx-auto max-w-2xl pb-8">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0"><p className="text-xs font-extrabold tracking-wider uppercase">Tebak kotoba · {flipMode ? "Balik kartu · " : ""}{formatBabs(session.babs)}{session.scope === "inti" && " · Inti"}</p><p className="mt-1 max-w-56 truncate text-sm text-muted-foreground" title={session.nickname}>{session.nickname}</p></div>
      <AlertDialog open={resetOpen} onOpenChange={setResetOpen}><AlertDialogTrigger render={<Button variant="ghost" className="min-h-10 text-xs font-bold" />}><RotateCcw className="size-3.5" />Ubah pengaturan</AlertDialogTrigger>
        <AlertDialogContent className="border-[3px] border-neo-ink"><AlertDialogHeader><AlertDialogTitle>Hentikan sesi ini?</AlertDialogTitle><AlertDialogDescription>Jawaban sesi ini akan dihapus. Kamu bisa memilih bab dan tampilan kartu lagi.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Lanjutkan sesi</AlertDialogCancel><AlertDialogAction onClick={onReset}>Ubah pengaturan</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </div>
    <div className="mb-3 flex items-center justify-between font-mono text-xs font-bold"><span>KATA {String(index + 1).padStart(2, "0")} / {session.questions.length}</span>{leftMs === null
      ? <span className="flex items-center gap-1.5 tabular-nums" aria-label={`Waktu soal ${formatQuizDuration(elapsedMs)}`}><Clock3 className="size-3.5" />{formatQuizDuration(elapsedMs)}</span>
      : <span className={cn("flex items-center gap-1.5 tabular-nums", lowTime && "text-red-700")} aria-label={`Sisa waktu ${Math.ceil(leftMs / 1000)} detik dari ${session.timeLimit}`}><Timer className="size-3.5" />{Math.ceil(leftMs / 1000)} / {session.timeLimit} dtk</span>}</div>
    <div role="progressbar" aria-label="Progres tebak kotoba" aria-valuemin={0} aria-valuemax={session.questions.length} aria-valuenow={session.answers.length} className={cn("h-2.5 overflow-hidden rounded-full border-2 border-neo-ink bg-card", limitMs === null ? "mb-5" : "mb-2")}><div className="h-full bg-neo-blue" style={{ width: `${session.answers.length / session.questions.length * 100}%` }} /></div>
    {leftMs !== null && limitMs !== null && <div aria-hidden="true" className="mb-5 h-1.5 overflow-hidden rounded-full bg-neo-ink/10"><div className={cn("h-full transition-[width] duration-200 ease-linear motion-reduce:transition-none", lowTime ? "bg-neo-coral" : "bg-neo-green")} style={{ width: `${leftMs / limitMs * 100}%` }} /></div>}
    <KotobaCard key={entry.key} entry={entry} front={session.front} flipped={revealing || judging} outcome={outcome} title={title} onFlip={flipMode && !pending && !judging ? () => onReveal(question.key) : undefined} />
    {flipMode
      ? <>
        {!pending && !judging && <Button onClick={() => onReveal(question.key)} className="neo-button mt-6 h-13 w-full border-[3px] border-neo-ink bg-neo-yellow text-base font-extrabold text-neo-ink"><RefreshCw className="size-5" />Balik kartu<kbd className="ml-1 rounded-sm border border-neo-ink/40 px-1.5 font-mono text-[10px]">Spasi</kbd></Button>}
        {judging && <div ref={verdicts} tabIndex={-1} role="group" aria-label="Apakah tebakanmu benar?" className="mt-6 outline-none">
          <p className="mb-3 text-center text-sm font-extrabold">Apakah tebakanmu benar?</p>
          <div className="grid grid-cols-2 gap-3">
            <Button onClick={() => onJudge(question.key, "correct")} className="neo-button relative h-auto min-h-16 border-[3px] border-neo-ink bg-emerald-200 py-3 text-base font-extrabold text-neo-ink hover:bg-emerald-300"><span className="absolute top-2 left-2.5 font-mono text-[10px] text-slate-600" aria-hidden="true">1</span><Check className="size-5" />Benar</Button>
            <Button onClick={() => onJudge(question.key, "wrong")} className="neo-button relative h-auto min-h-16 border-[3px] border-neo-ink bg-red-200 py-3 text-base font-extrabold text-neo-ink hover:bg-red-300"><span className="absolute top-2 left-2.5 font-mono text-[10px] text-slate-600" aria-hidden="true">2</span><X className="size-5" />Salah</Button>
          </div>
        </div>}
      </>
      : <>
        <div className="mt-6 grid gap-3 sm:grid-cols-2" role="group" aria-label="Pilihan arti">
          {question.options.map((optionKey, option) => {
            const meaning = getKotoba(optionKey)?.meaning ?? "";
            const isKey = optionKey === question.key;
            const isChosen = answer?.selectedKey === optionKey;
            return <Button key={`${question.key}-${optionKey}`} disabled={pending} onClick={() => onAnswer(question.key, optionKey)} className={cn("neo-button relative h-auto min-h-16 justify-start border-[3px] border-neo-ink bg-white py-3 pr-9 pl-9 text-left text-sm leading-snug font-extrabold whitespace-normal text-neo-ink disabled:opacity-70 sm:text-base", revealing && isKey && "bg-emerald-200 disabled:opacity-100", revealing && isChosen && !isKey && "bg-red-200 disabled:opacity-100")}>
              <span className="absolute top-2 left-2.5 font-mono text-[10px] text-slate-500" aria-hidden="true">{option + 1}</span>
              {meaning}
              {revealing && isKey && <Check className="absolute right-3 size-4" aria-label="Kunci jawaban" />}
              {revealing && isChosen && !isKey && <X className="absolute right-3 size-4 text-red-700" aria-label="Pilihanmu" />}
            </Button>;
          })}
        </div>
        {!revealing && <Button variant="outline" disabled={pending} onClick={() => onAnswer(question.key, null)} className="mt-3 min-h-11 w-full border-2 border-dashed border-neo-ink bg-transparent font-bold"><SkipForward className="size-4" />Lewati, saya belum tahu<kbd className="ml-1 rounded-sm border border-neo-ink/40 px-1.5 font-mono text-[10px]">L</kbd></Button>}
      </>}
    {revealing && <Button ref={next} onClick={onAdvance} className="neo-button mt-5 h-13 w-full border-[3px] border-neo-ink bg-neo-yellow text-base font-extrabold text-neo-ink">{isLast ? "Lihat hasil" : "Lanjut"}<ArrowRight className="size-5" /></Button>}
    <p role="status" aria-live="polite" className="mt-4 min-h-5 text-center text-xs text-muted-foreground">
      {revealing ? `${OUTCOME_STATUS[outcome ?? "correct"]} ${entry.kana} artinya “${entry.meaning}”. Tekan Enter untuk ${isLast ? "melihat hasil" : "lanjut"}.`
        : judging ? `${OUTCOME_STATUS.check} ${entry.kana} artinya “${entry.meaning}”. ${hint}` : hint}
    </p>
  </div>;
}

export function KotobaQuiz({ initialBabs, initialScope, quizUrl, kanaEnabled }: { initialBabs: number[]; initialScope: KotobaScope; quizUrl: string; kanaEnabled: boolean }) {
  const quiz = useKotobaQuiz();
  const [defaults, setDefaults] = useState<KotobaQuizSetup>({ nickname: "", babs: initialBabs, front: "kana", scope: initialScope, mode: "choice", length: "all", timeLimit: null });

  function setupOf(session: KotobaQuizSession): KotobaQuizSetup {
    return { nickname: session.nickname, babs: session.babs, front: session.front, scope: session.scope, mode: session.mode, length: session.length, timeLimit: session.timeLimit };
  }

  function changeSettings() {
    if (quiz.session) setDefaults(setupOf(quiz.session));
    quiz.reset();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function restart(onlyKeys?: string[]) {
    if (!quiz.session) return;
    const setup = setupOf(quiz.session);
    quiz.start(onlyKeys ? { ...setup, length: "all" } : setup, onlyKeys);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  const active = quiz.session && quiz.session.finishedAt === null;

  return <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-8 lg:px-8">
    <nav aria-label="Navigasi tebak kotoba" className="mb-6 flex items-center justify-between gap-3">
      <Link href="/" className="inline-flex min-h-10 items-center gap-2 text-sm font-bold"><ArrowLeft className="size-4" />Beranda</Link>
      <span className="font-mono text-[10px] font-bold tracking-widest text-muted-foreground uppercase">Lihat. Tebak. Balik.</span>
    </nav>
    {quiz.storageWarning && <p role="status" className="mx-auto mb-5 max-w-4xl border-2 border-neo-ink bg-neo-yellow px-4 py-3 text-sm text-neo-ink">Penyimpanan tab tidak tersedia. Kartu tetap bisa dimainkan; hindari refresh sebelum selesai.</p>}
    {quiz.restored && active && <p role="status" className="mx-auto mb-5 max-w-2xl text-xs leading-5 text-muted-foreground">Sesi sebelumnya dipulihkan. Waktu soal tetap berjalan saat refresh.</p>}
    {quiz.session
      ? (quiz.session.finishedAt !== null
        ? <KotobaResults session={quiz.session} quizUrl={quizUrl} kanaEnabled={kanaEnabled} onRetry={() => restart()} onRetryMistakes={(keys) => restart(keys)} onChangeSettings={changeSettings} />
        : <KotobaRound session={quiz.session} onAnswer={quiz.answer} onReveal={quiz.reveal} onJudge={quiz.judge} onAdvance={quiz.advance} onReset={changeSettings} />)
      : <KotobaSetupForm key={JSON.stringify(defaults)} defaults={defaults} ready={quiz.ready} onStart={(setup) => { quiz.start(setup); window.scrollTo({ top: 0, behavior: "instant" }); }} />}
  </div>;
}
