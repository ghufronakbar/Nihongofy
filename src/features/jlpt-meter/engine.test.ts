import { describe, expect, it } from "vitest";
import { METER_LEVELS, type MeterLevel } from "./data";
import {
  answerMeterQuestion,
  canUndoMeterAnswer,
  createMeterSession,
  getMeterQuestion,
  isCompleteMeterRun,
  METER_BLUEPRINT,
  METER_QUESTION_COUNT,
  meterAnswers,
  restoreMeterSession,
  SaveMeterAttemptSchema,
  scoreMeterAnswers,
  toSaveMeterInput,
  undoMeterAnswer,
  type MeterSession,
} from "./engine";
import { meterImageFileName } from "./image-export";
import { clipMeterName } from "./labels";

const CLIENT_KEY = "3f0d1f0a-6a51-4d0e-9a55-0b8d0a3c7e11";

function seeded(seed = 7) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

const create = (seen?: ReadonlySet<string>, seed?: number) =>
  createMeterSession({ clientKey: CLIENT_KEY, now: 1_000, seen, random: seeded(seed) });
const levelsOf = (session: MeterSession) => session.questions.map((question) => getMeterQuestion(question.id).level);

/** Menjawab benar sebanyak `target[level]` soal di tiap level, sisanya salah. */
function play(target: Partial<Record<MeterLevel, number>>, session = create()): MeterSession {
  const left = { ...target };
  let current = session;
  for (const { id } of session.questions) {
    const { level } = getMeterQuestion(id);
    const correct = (left[level] ?? 0) > 0;
    if (correct) left[level] = left[level]! - 1;
    current = answerMeterQuestion(current, id, correct ? 0 : 2, 61_000);
  }
  return current;
}

const score = (target: Partial<Record<MeterLevel, number>>) => scoreMeterAnswers(meterAnswers(play(target)));

describe("JLPT Meter", () => {
  it("menyusun 30 soal unik dengan jumlah per level dan jenis yang tetap", () => {
    const questions = create().questions.map((question) => getMeterQuestion(question.id));
    expect(new Set(questions).size).toBe(30);
    for (const level of METER_LEVELS) {
      for (const { kind, count } of METER_BLUEPRINT) {
        expect(questions.filter((question) => question.level === level && question.kind === kind)).toHaveLength(count);
      }
    }
    expect(create().questions.every((question) => [...question.order].sort().join() === "0,1,2,3")).toBe(true);
  });

  it("mengacak urutan level, tidak selalu mulai dari N5", () => {
    const runs = Array.from({ length: 60 }, (_, index) => levelsOf(create(undefined, index * 7919 + 1)));
    expect(new Set(runs.map((levels) => levels[0]))).toEqual(new Set(METER_LEVELS));
    const sorted = METER_LEVELS.flatMap((level) => Array(6).fill(level)).join();
    expect(runs.some((levels) => levels.join() === sorted)).toBe(false);
  });

  it("mendahulukan soal yang belum pernah muncul", () => {
    const first = new Set(create().questions.map((question) => question.id));
    expect(create(first, 99).questions.some((question) => first.has(question.id))).toBe(false);
  });

  it("selesai tepat setelah soal ke-30, apa pun hasilnya", () => {
    const session = play({});
    expect(session.answers).toHaveLength(METER_QUESTION_COUNT);
    expect(session.finishedAt).toBe(61_000);
    const almost = undoMeterAnswer({ ...session, finishedAt: null });
    expect(almost.answers).toHaveLength(29);
  });

  it("menghitung level berurutan dari N5", () => {
    expect(score({ N5: 3, N4: 6, N3: 6 }).level).toBeNull();
    expect(score({ N5: 4 }).level).toBe("N5");
    expect(score({ N5: 6, N4: 5, N3: 3, N2: 5 }).level).toBe("N4");
    expect(score({ N5: 4, N4: 4, N3: 4, N2: 4, N1: 4 }).level).toBe("N1");
    const { levels, correct } = score({ N5: 6, N4: 5, N3: 3, N2: 5 });
    expect(correct).toBe(19);
    expect(levels.map((item) => item.passed)).toEqual([true, true, false, true, false]);
  });

  it("bisa mengubah jawaban sebelumnya sampai tes selesai", () => {
    const session = create();
    expect(canUndoMeterAnswer(session)).toBe(false);
    const one = answerMeterQuestion(session, session.questions[0].id, 1, 2_000);
    expect(undoMeterAnswer(one).answers).toEqual([]);
    const finished = play({ N5: 6 });
    expect(undoMeterAnswer(finished)).toBe(finished);
  });

  it("mengabaikan jawaban untuk soal yang bukan gilirannya", () => {
    const session = create();
    expect(answerMeterQuestion(session, session.questions[1].id, 0, 2_000)).toBe(session);
  });

  it("menerima hasil lengkap dan menolak hasil yang tidak mungkin", () => {
    const input = toSaveMeterInput(play({ N5: 6, N4: 5 }));
    expect(input.durationSeconds).toBe(60);
    expect(SaveMeterAttemptSchema.safeParse(input).success).toBe(true);

    const { answers } = input;
    const n5 = answers.find((answer) => answer.questionId.startsWith("n5-g"))!;
    const unused = Array.from({ length: 12 }, (_, index) => `n1-g${String(index + 1).padStart(2, "0")}`)
      .find((id) => answers.every((answer) => answer.questionId !== id))!;
    const replace = (questionId: string) => answers.map((answer) => (answer === n5 ? { ...answer, questionId } : answer));
    // Belum selesai, soal ganda, jumlah per level salah, dan soal tak dikenal.
    expect(isCompleteMeterRun(answers.slice(0, 29))).toBe(false);
    expect(isCompleteMeterRun(replace(answers.find((answer) => answer !== n5)!.questionId))).toBe(false);
    expect(isCompleteMeterRun(replace(unused))).toBe(false);
    expect(isCompleteMeterRun(replace("n5-g99"))).toBe(false);
    expect(SaveMeterAttemptSchema.safeParse({ ...input, answers: answers.map((answer) => ({ ...answer, choice: null })) }).success).toBe(false);
  });

  it("memulihkan sesi yang sah dan membuang yang rusak", () => {
    const running = answerMeterQuestion(create(), create().questions[0].id, 0, 2_000);
    expect(restoreMeterSession(JSON.parse(JSON.stringify(running)))).toEqual(running);
    const finished = play({ N5: 1 });
    expect(restoreMeterSession(finished)).toEqual(finished);
    expect(restoreMeterSession({ ...finished, finishedAt: null })).toBeNull();
    expect(restoreMeterSession({ ...running, finishedAt: 3_000 })).toBeNull();
    expect(restoreMeterSession({ ...running, questions: running.questions.slice(1) })).toBeNull();
    expect(restoreMeterSession(null)).toBeNull();
  });
});

describe("nama di gambar", () => {
  it("menerima huruf Jepang dan huruf lain, juga di nama file", () => {
    for (const name of ["山田 さくら", "ラン・プラタマ", "محمد", "นภา", "Zoë"]) expect(clipMeterName(name)).toBe(name);
    expect(meterImageFileName("story", { level: "N3", name: "山田 さくら" })).toBe("jlpt-meter-story-n3-山田-さくら.png");
    expect(meterImageFileName("certificate", { level: null, name: "นภา" })).toBe("jlpt-meter-sertifikat-menuju-n5-นภา.png");
  });

  it("memotong per karakter tanpa membelah emoji atau kanji langka", () => {
    expect(clipMeterName("𠮷".repeat(40))).toBe("𠮷".repeat(32));
  });
});
