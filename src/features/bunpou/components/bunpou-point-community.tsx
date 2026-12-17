import Link from "next/link";
import { MessagesSquare, NotebookPen } from "lucide-react";
import { SignedInSwitch } from "@/components/marketing/signed-in-switch";
import {
  ViewerDiscussionComposer,
  ViewerDiscussionThreads,
  ViewerOwnNotes,
} from "@/features/question-comment/components/discussion-viewer";
import type { DiscussionRoot } from "@/features/question-comment/queries";

/**
 * Catatan pribadi dan diskusi publik untuk satu pola, memakai modul catatan soal
 * (`QuestionComment` dengan target `bunpouPointId`). Halaman pola dirender
 * statis: thread publik ikut di HTML supaya terindeks bersama isi polanya,
 * sedangkan catatan pribadi dan form-nya dimuat dari browser untuk user login
 * (`DiscussionViewerProvider` di halaman).
 */
export type BunpouCommunity = {
  pointId: number;
  pointKey: string;
  roots: DiscussionRoot[];
  entryCount: number;
  reportEnabled: boolean;
};

function loginHref(pointKey: string, anchor: string) {
  return `/login?next=${encodeURIComponent(`/bunpou/${pointKey}#${anchor}`)}`;
}

export function BunpouOwnNotes({ community }: { community: BunpouCommunity }) {
  const target = { type: "bunpou" as const, bunpouPointId: community.pointId };

  return (
    <section id="catatanku" className="neo-surface flex scroll-mt-24 flex-col gap-3 p-5" aria-labelledby="catatanku-title">
      <h2 id="catatanku-title" className="inline-flex items-center gap-1.5 text-lg font-black">
        <NotebookPen className="size-5" aria-hidden /> Catatanku
      </h2>
      <SignedInSwitch
        guest={
          <p className="text-sm font-semibold text-muted-foreground">
            Simpan catatan pribadi untuk pola ini, mis. contoh kalimat buatanmu atau cara mengingatnya.{" "}
            <Link href={loginHref(community.pointKey, "catatanku")} prefetch={false} className="font-black underline">
              Masuk untuk menulis catatan
            </Link>
          </p>
        }
        member={
          <>
            <p className="text-xs font-semibold text-muted-foreground">
              Catatan privat hanya terlihat olehmu; bagikan ke diskusi bila ingin dibaca orang lain.
            </p>
            <ViewerOwnNotes
              target={target}
              placeholder="Catatan untuk pola ini, mis. contoh kalimat buatanmu..."
            />
          </>
        }
      />
    </section>
  );
}

export function BunpouDiscussion({ community }: { community: BunpouCommunity }) {
  return (
    <section
      id="diskusi"
      className="neo-surface flex scroll-mt-24 flex-col gap-4 p-5"
      aria-labelledby="diskusi-title"
    >
      <h2 id="diskusi-title" className="inline-flex items-center gap-1.5 text-lg font-black">
        <MessagesSquare className="size-5" aria-hidden /> Diskusi ({community.entryCount})
      </h2>
      <p className="-mt-2 text-xs font-semibold text-muted-foreground">
        Contoh lain, nuansa, dan pertanyaan dari pengguna lain. Isi pola keliru? Pakai tombol
        Laporkan pola ini.
      </p>
      <ViewerDiscussionThreads
        roots={community.roots}
        reportEnabled={community.reportEnabled}
        emptyText="Belum ada diskusi untuk pola ini. Jadilah yang pertama."
      />
      <div className="border-t-2 border-neo-ink/15 pt-4">
        <SignedInSwitch
          guest={
            <Link href={loginHref(community.pointKey, "diskusi")} prefetch={false} className="text-sm font-bold underline">
              Masuk untuk ikut berdiskusi
            </Link>
          }
          member={
            <ViewerDiscussionComposer
              target={{ type: "bunpou", bunpouPointId: community.pointId }}
              placeholder="Bagikan contoh kalimat, tips mengingat, atau pertanyaan tentang pola ini..."
            />
          }
        />
      </div>
    </section>
  );
}
