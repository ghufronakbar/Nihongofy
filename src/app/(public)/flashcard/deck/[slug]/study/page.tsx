import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getFeatures } from "@/lib/app-config";
import { getSession } from "@/lib/auth";
import { getStudySession } from "@/features/flashcard/data";
import { isPostingSuspended } from "@/features/question-comment/queries";
import { FlashcardReviewer } from "@/features/flashcard/components/flashcard-reviewer";
import { FlashcardDeckSlugSchema } from "@/features/flashcard/schemas";
import { privateMetadata } from "@/lib/seo";
import { DictionaryBoundary } from "@/features/dictionary/components/dictionary-boundary";

type Props = { params: Promise<{ slug: string }> };

export const metadata: Metadata = privateMetadata(
  "Sesi belajar flashcard",
  "Sesi review flashcard dengan penjadwalan FSRS.",
);

export default async function StudyPage({ params }: Props) {
  const features = await getFeatures();
  const { slug: rawSlug } = await params;
  const parsedSlug = FlashcardDeckSlugSchema.safeParse(rawSlug);
  if (!parsedSlug.success) notFound();
  const slug = parsedSlug.data;

  const session = await getSession();
  if (!session) redirect(`/login?next=/flashcard/deck/${slug}`);

  const [study, postingSuspended] = await Promise.all([
    getStudySession(session.userId, slug),
    features.flashcardDiscussion ? isPostingSuspended(session.userId) : false,
  ]);
  if (!study) notFound();
  // Belajar hanya untuk deck yang sudah ditambahkan; halaman deck menawarkan
  // tombol tambahnya.
  if (!study.subscribed) redirect(`/flashcard/deck/${slug}`);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <DictionaryBoundary contextKey={`flashcard-study:${slug}`} scope={false}>
      <FlashcardReviewer
        // Kunci baru setiap kali server membangun antrean ("Lanjutkan" memanggil
        // router.refresh), supaya state sesi dimulai ulang dari antrean baru.
        key={`${study.cards.map((card) => card.vocabId).join(",")}|${study.pendingLearning.length}`}
        deckSlug={slug}
        deckName={study.deck.name}
        back={{ href: `/flashcard/deck/${slug}`, label: "Kembali ke deck" }}
        cards={study.cards}
        pendingLearning={study.pendingLearning}
        unloadedCounts={study.unloadedCounts}
        tomorrow={study.tomorrow}
        hasMore={study.hasMore}
        generatedAt={study.generatedAt}
        display={study.display}
        isGuest={false}
        reportEnabled={features.report}
        discussion={study.discussion}
        currentUserId={session.userId}
        postingSuspended={postingSuspended}
      />
      </DictionaryBoundary>
    </main>
  );
}
