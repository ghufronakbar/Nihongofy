import "server-only";
import { getGentsukiChapter, getGentsukiChapterSummaries, getGentsukiSimulationTest } from "../content";
import { groupMockQuestions, type GentsukiAnswer, type MockQuestion } from "../mock-test";

/**
 * Kunci jawaban dan jumlah soal untuk progres user. Materi statis tidak berubah selama
 * instance hidup, jadi hasil parse disimpan di memori modul: setiap jawaban yang
 * direkam tidak perlu mem-parse ulang JSON bab.
 */
const chapterKeys = new Map<number, Promise<ReadonlyMap<string, GentsukiAnswer>>>();
const mockQuestions = new Map<number, Promise<MockQuestion[]>>();

function memoize<T>(store: Map<number, Promise<T>>, key: number, load: () => Promise<T>): Promise<T> {
  const existing = store.get(key);
  if (existing) return existing;
  const created = load();
  store.set(key, created);
  // Gagal memuat tidak boleh tersimpan permanen.
  created.catch(() => store.delete(key));
  return created;
}

/** Kunci per id soal untuk satu bab; `null` bila bab tidak ada. */
export function getChapterAnswerKey(chapter: number): Promise<ReadonlyMap<string, GentsukiAnswer> | null> {
  return memoize(chapterKeys, chapter, async () => {
    const data = await getGentsukiChapter(chapter);
    return new Map(data?.soal.map((soal) => [soal.id, soal.answer]) ?? []);
  }).then((keys) => (keys.size ? keys : null));
}

let soalCounts: Promise<number[]> | null = null;

/** Jumlah soal per bab (indeks 0 = Bab 1), untuk ringkasan progres di dashboard dan /profile. */
export function getChapterSoalCounts(): Promise<number[]> {
  if (!soalCounts) {
    const created = getGentsukiChapterSummaries().then((chapters) => chapters.map((chapter) => chapter.soalCount));
    created.catch(() => {
      soalCounts = null;
    });
    soalCounts = created;
  }
  return soalCounts;
}

/** Soal mock test (urut buku) untuk dinilai ulang di server; `null` bila tes tidak ada. */
export function getMockTestQuestions(test: number): Promise<MockQuestion[] | null> {
  return memoize(mockQuestions, test, async () => {
    const data = await getGentsukiSimulationTest(test);
    return data ? groupMockQuestions(data.items) : [];
  }).then((questions) => (questions.length ? questions : null));
}
