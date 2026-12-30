import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  findBunpouPoints: vi.fn(),
  findQuestions: vi.fn(),
  after: vi.fn(),
  referer: null as string | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/server", () => ({ after: mocks.after }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(mocks.referer ? { referer: mocks.referer } : {}),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    bunpouPoint: { findMany: mocks.findBunpouPoints },
    question: { findMany: mocks.findQuestions },
  },
}));

const { revalidateDiscussionPages } = await import("./revalidate");

const NO_TARGET = { questionId: null, vocabId: null, bunpouPointId: null, postId: null, articleId: null };

function revalidatedPaths() {
  return mocks.revalidatePath.mock.calls.map(([path]) => path).sort();
}

/** Jalankan callback `after()` yang tertunda, seperti setelah respons terkirim. */
async function flushAfter() {
  for (const [callback] of mocks.after.mock.calls) await callback();
}

describe("revalidateDiscussionPages", () => {
  beforeEach(() => {
    mocks.revalidatePath.mockReset();
    mocks.findBunpouPoints.mockReset();
    mocks.findQuestions.mockReset().mockResolvedValue([]);
    mocks.after.mockReset();
    mocks.referer = null;
  });

  it("langsung membatalkan bila penulis sedang membuka halaman yang terdampak", async () => {
    mocks.referer = "https://example.test/discussion/question/5?x=1";
    await revalidateDiscussionPages([{ ...NO_TARGET, id: 10, parentId: null, questionId: 5 }]);
    expect(revalidatedPaths()).toEqual(["/discussion/10", "/discussion/question/5"]);
  });

  it("menunda halaman mode baca, juga saat penulis sedang membukanya", async () => {
    // Render ulang di respons action akan me-reset sheet diskusi yang terbuka.
    mocks.referer = "https://example.test/test-package/3/questions/mondai/9";
    mocks.findQuestions.mockResolvedValue([{ testPackageItem: { id: 9, testPackageId: 3 } }]);
    await revalidateDiscussionPages([{ ...NO_TARGET, id: 10, parentId: null, questionId: 5 }]);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    await flushAfter();
    expect(revalidatedPaths()).toEqual([
      "/discussion/10",
      "/discussion/question/5",
      "/test-package/3/questions",
      "/test-package/3/questions/mondai/9",
    ]);
  });

  it("menunda hanya mode baca bila penulis membuka halaman diskusi soalnya", async () => {
    mocks.referer = "https://example.test/discussion/question/5";
    mocks.findQuestions.mockResolvedValue([{ testPackageItem: { id: 9, testPackageId: 3 } }]);
    await revalidateDiscussionPages([{ ...NO_TARGET, id: 10, parentId: null, questionId: 5 }]);
    expect(revalidatedPaths()).toEqual(["/discussion/10", "/discussion/question/5"]);
    await flushAfter();
    expect(mocks.revalidatePath).toHaveBeenCalledTimes(4);
    expect(revalidatedPaths()).toContain("/test-package/3/questions/mondai/9");
  });

  it("membiarkan mode baca bila jumlah entri tidak berubah", async () => {
    await revalidateDiscussionPages(
      [{ ...NO_TARGET, id: 10, parentId: null, questionId: 5 }],
      { countsChanged: false },
    );
    await flushAfter();
    expect(mocks.findQuestions).not.toHaveBeenCalled();
    expect(revalidatedPaths()).toEqual(["/discussion/10", "/discussion/question/5"]);
  });

  it("menunda sampai respons terkirim bila ditulis dari halaman lain", async () => {
    // Mis. reviewer flashcard: render ulang di respons action akan me-reset sesinya.
    mocks.referer = "https://example.test/flashcard/deck/n5/study";
    await revalidateDiscussionPages([{ ...NO_TARGET, id: 1, parentId: null, vocabId: 7 }]);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expect(mocks.after).toHaveBeenCalledOnce();
    await flushAfter();
    expect(revalidatedPaths()).toEqual(["/flashcard/discussion/7"]);
  });

  it("membatalkan halaman soal dan permalink root-nya, juga untuk balasan", async () => {
    await revalidateDiscussionPages([
      { ...NO_TARGET, id: 10, parentId: null, questionId: 5 },
      { ...NO_TARGET, id: 11, parentId: 10, questionId: 5 },
      { ...NO_TARGET, id: 20, parentId: 12, questionId: 6 },
    ]);
    await flushAfter();
    expect(revalidatedPaths()).toEqual([
      "/discussion/10",
      "/discussion/12",
      "/discussion/question/5",
      "/discussion/question/6",
    ]);
  });

  it("membatalkan halaman kata", async () => {
    await revalidateDiscussionPages([{ ...NO_TARGET, id: 1, parentId: null, vocabId: 7 }]);
    await flushAfter();
    expect(revalidatedPaths()).toEqual(["/flashcard/discussion/7"]);
  });

  it("memakai key pola, bukan id, untuk halaman bunpou", async () => {
    mocks.findBunpouPoints.mockResolvedValue([{ key: "te-iru" }]);
    await revalidateDiscussionPages([
      { ...NO_TARGET, id: 1, parentId: null, bunpouPointId: 3 },
      { ...NO_TARGET, id: 2, parentId: 1, bunpouPointId: 3 },
    ]);
    expect(mocks.findBunpouPoints).toHaveBeenCalledWith({
      where: { id: { in: [3] } },
      select: { key: true },
    });
    await flushAfter();
    expect(revalidatedPaths()).toEqual(["/bunpou/te-iru"]);
  });

  it("tidak menyentuh apa pun untuk postingan dan artikel yang masih dirender per request", async () => {
    await revalidateDiscussionPages([
      { ...NO_TARGET, id: 1, parentId: null, postId: 4 },
      { ...NO_TARGET, id: 2, parentId: null, articleId: 9 },
    ]);
    expect(mocks.after).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expect(mocks.findBunpouPoints).not.toHaveBeenCalled();
  });
});

// `actions.ts` adalah modul "use server" yang mengimpor Prisma dan Redis, jadi
// yang diperiksa adalah sumbernya: setiap jalur tulis yang bisa mengubah thread
// publik harus membatalkan halaman statisnya setelah menulis.
const source = readFileSync(fileURLToPath(new URL("./actions.ts", import.meta.url)), "utf8");

function bodyOf(name: string) {
  const start = source.indexOf(`export async function ${name}(`);
  expect(start, name).toBeGreaterThanOrEqual(0);
  const next = source.indexOf("export async function ", start + 1);
  return source.slice(start, next < 0 ? undefined : next);
}

describe("aksi tulis diskusi", () => {
  it.each([
    "addQuestionCommentAction",
    "updateQuestionCommentAction",
    "deleteQuestionCommentAction",
    "setQuestionCommentVisibilityAction",
    "replyToQuestionCommentAction",
  ])("%s membatalkan halaman diskusi statis setelah menulis", (name) => {
    const body = bodyOf(name);
    const write = body.search(/prisma\.questionComment\.(create|update)\(/);
    const revalidate = body.indexOf("revalidateDiscussionPages(");
    expect(write).toBeGreaterThanOrEqual(0);
    expect(revalidate, `${name} tidak memanggil revalidateDiscussionPages`).toBeGreaterThan(write);
  });

  it("hanya menyunting tulisan yang melewati mode baca; sisanya mengubah jumlah entri", () => {
    expect(bodyOf("updateQuestionCommentAction")).toContain("countsChanged: false");
    for (const name of [
      "addQuestionCommentAction",
      "deleteQuestionCommentAction",
      "setQuestionCommentVisibilityAction",
      "replyToQuestionCommentAction",
    ]) {
      expect(bodyOf(name), name).not.toContain("countsChanged");
    }
  });

  it("suara tidak merender ulang halaman; jumlah terkini datang dari data viewer", () => {
    expect(bodyOf("voteQuestionCommentAction")).not.toContain("revalidateDiscussionPages(");
  });
});
