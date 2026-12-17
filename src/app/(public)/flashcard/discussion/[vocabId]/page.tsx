import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NotebookPen } from "lucide-react";
import { getFeatures } from "@/lib/app-config";
import { SignedInSwitch } from "@/components/marketing/signed-in-switch";
import { getVocabForDiscussion } from "@/features/flashcard/data";
import { VocabDiscussionCard } from "@/features/flashcard/components/vocab-discussion-card";
import { cache } from "react";
import {
  countDiscussionEntries,
  getDiscussion,
  votableIds,
} from "@/features/question-comment/queries";
import { vocabDiscussionMetadata } from "@/features/question-comment/seo";
import {
  DiscussionViewerProvider,
  ViewerDiscussionComposer,
  ViewerDiscussionThreads,
  ViewerOwnNotes,
} from "@/features/question-comment/components/discussion-viewer";
import { ReportButton } from "@/features/report/components/report-button";
import { privateMetadata } from "@/lib/seo";
import { DictionaryBoundary } from "@/features/dictionary/components/dictionary-boundary";

type Props = { params: Promise<{ vocabId: string }> };

// Statis per kata saat pertama dikunjungi (ISR). Catatan pribadi, suara, form,
// dan tampilan kartu milik user login dimuat dari browser. Tulisan dan moderasi
// membatalkan cache-nya lewat `revalidateDiscussionPages`; 1 jam menjaga sisanya
// (nama penulis, isi kartu).
export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

// Dipakai metadata dan halaman dalam satu request; `cache` mencegah query ganda.
const loadVocab = cache(async (rawVocabId: string) => {
  const vocabId = Number(rawVocabId);
  if (!Number.isInteger(vocabId) || vocabId <= 0) return null;
  const vocab = await getVocabForDiscussion(vocabId);
  if (!vocab) return null;
  const roots = await getDiscussion({ type: "vocab", vocabId });
  return { vocab, roots };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const loaded = await loadVocab((await params).vocabId);
  if (!loaded) return privateMetadata("Diskusi kata", "Kata yang dicari tidak ditemukan.");
  const { vocab, roots } = loaded;
  return vocabDiscussionMetadata(
    {
      id: vocab.vocabId,
      level: vocab.content.level,
      wordPlain: vocab.content.wordPlain,
      reading: vocab.content.reading,
      meaningsId: vocab.content.meaningsId,
    },
    countDiscussionEntries(roots),
  );
}

/**
 * Satu kata: isi kartu lengkap, catatan pribadi user, dan seluruh thread
 * publiknya. Jawaban kartu memang ditampilkan — halaman ini dibuka sengaja,
 * bukan di tengah sesi belajar.
 */
export default async function VocabDiscussionPage({ params }: Props) {
  const features = await getFeatures();
  const { vocabId: rawVocabId } = await params;
  const loaded = await loadVocab(rawVocabId);
  if (!loaded) notFound();
  const { vocab, roots } = loaded;
  const vocabId = vocab.vocabId;

  const target = { type: "vocab" as const, vocabId };
  const entryCount = countDiscussionEntries(roots);

  return (
    <DiscussionViewerProvider
      target={target}
      commentIds={votableIds(roots)}
      ownNotes
      flashcardDisplay
    >
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <Link href="/flashcard/discussion" className="text-sm font-black underline">
        ← Semua diskusi kosakata
      </Link>

      <DictionaryBoundary contextKey={`vocab-discussion:${vocabId}`} className="space-y-6">
      <VocabDiscussionCard content={vocab.content} />

      {features.report ? (
        <div className="flex justify-end">
          <ReportButton
            target={{ targetType: "FLASHCARD_VOCAB", vocabId }}
            variant="neo"
            label="Laporkan kartu"
            subject={
              <span lang="ja" className="font-japanese">
                {vocab.content.wordPlain}
              </span>
            }
            className="px-3 py-2 text-xs"
          />
        </div>
      ) : null}

      {vocab.retired ? (
        <p className="neo-surface p-4 text-sm font-bold text-muted-foreground">
          Kata ini sudah tidak ada di katalog. Catatan dan diskusinya tetap dapat dibaca, tetapi
          tidak menerima tulisan baru.
        </p>
      ) : null}

      <SignedInSwitch
        guest={null}
        member={
          <section className="neo-surface flex flex-col gap-3 p-5" aria-labelledby="own-notes">
            <h2 id="own-notes" className="inline-flex items-center gap-1.5 text-lg font-black">
              <NotebookPen className="size-5" aria-hidden /> Catatanku
            </h2>
            <p className="text-xs font-semibold text-muted-foreground">
              Tampil di sisi belakang kartu ini di deck mana pun. Catatan privat hanya terlihat
              olehmu; bagikan ke diskusi bila ingin dibaca orang lain.
            </p>
            <ViewerOwnNotes
              target={target}
              placeholder="Catatan untuk kata ini, mis. jembatan keledai..."
              allowNew={!vocab.retired}
            />
          </section>
        }
      />

      <section className="neo-surface flex flex-col gap-4 p-5" aria-labelledby="public-discussion">
        <h2 id="public-discussion" className="text-lg font-black">
          Diskusi ({entryCount})
        </h2>
        <ViewerDiscussionThreads
          roots={roots}
          reportEnabled={features.report}
          emptyText="Belum ada diskusi untuk kata ini."
        />
        <div className="border-t-2 border-neo-ink/15 pt-4">
          <SignedInSwitch
            guest={
              <Link
                href={`/login?next=/flashcard/discussion/${vocabId}`}
                prefetch={false}
                className="text-sm font-bold underline"
              >
                Masuk untuk ikut berdiskusi
              </Link>
            }
            member={
              !vocab.retired ? (
                <ViewerDiscussionComposer
                  target={target}
                  placeholder="Bagikan jembatan keledai, nuansa, atau pertanyaan tentang kata ini..."
                />
              ) : null
            }
          />
        </div>
      </section>
      </DictionaryBoundary>
    </main>
    </DiscussionViewerProvider>
  );
}
