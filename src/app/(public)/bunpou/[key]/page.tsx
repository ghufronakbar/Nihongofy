import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/json-ld";
import { getFeatures } from "@/lib/app-config";
import { BunpouPointView } from "@/features/bunpou/components/bunpou-point-view";
import { getBunpouPointDetail } from "@/features/bunpou/queries";
import type { BunpouCommunity } from "@/features/bunpou/components/bunpou-point-community";
import {
  countDiscussionEntries,
  getDiscussion,
  votableIds,
} from "@/features/question-comment/queries";
import { DiscussionViewerProvider } from "@/features/question-comment/components/discussion-viewer";
import { BunpouKeySchema } from "@/features/bunpou/schemas";
import { breadcrumbJsonLd, learningResourceJsonLd } from "@/lib/json-ld";
import { pageMetadata, privateMetadata } from "@/lib/seo";
import { DictionaryBoundary } from "@/features/dictionary/components/dictionary-boundary";

type Props = { params: Promise<{ key: string }> };

// Dirender statis per pola saat pertama dikunjungi (ISR), bukan saat build:
// sekitar 760 pola. Data viewer (catatan pribadi, suara, form) dimuat dari
// browser. Tulisan dan moderasi diskusi membatalkan cache halaman ini lewat
// `revalidateDiscussionPages`, begitu juga perubahan nama, username, dan avatar
// penulisnya. Umurnya sengaja panjang: crawler menyapu seluruh pola beberapa kali
// sehari, dan dengan batas 1 jam setiap sapuan merender ulang semuanya. Yang boleh
// tertinggal sampai batas ini hanya jumlah suara yang dilihat tamu. Nilainya
// mengikuti BUNPOU_REVALIDATE_SECONDS (harus literal di sini).
export const revalidate = 604800;

export function generateStaticParams() {
  return [];
}

async function detailFromParams(params: Props["params"]) {
  const parsed = BunpouKeySchema.safeParse((await params).key);
  return parsed.success ? getBunpouPointDetail(parsed.data) : null;
}

// `meaningId` ditulis sebagai lanjutan kalimat ("menyoroti …"); sebagai awal
// snippet hasil pencarian ia perlu huruf kapital.
function capitalizeFirst(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const detail = await detailFromParams(params);
  if (!detail) {
    return privateMetadata("Pola tidak ditemukan", "Pola yang kamu cari belum atau tidak lagi tersedia.");
  }

  const { point, content } = detail;
  const sense = content.senseLabel ? ` (${content.senseLabel})` : "";
  return pageMetadata({
    // "Arti" dan "contoh kalimat" adalah kata yang paling sering menyertai
    // pencarian pola kalimat. Romaji sengaja tidak dipakai: `titleRomaji`
    // dibuat mekanis per kana (mis. "hamotoyori" untuk 〜はもとより).
    title: `${point.titlePlain}${sense}: Arti & Contoh Kalimat – Bunpou JLPT ${point.level}`,
    description: `${capitalizeFirst(content.meaningId.trim().replace(/[.。]?$/, "."))} Arti, sambungan, penjelasan, dan contoh kalimat pola ${point.titlePlain} untuk JLPT ${point.level}.`,
    path: `/bunpou/${point.key}`,
    keywords: [point.titlePlain, point.titleReading, point.titleRomaji, `JLPT ${point.level}`, "bunpou", "文法"],
  });
}

/**
 * Diskusi publik pola ini. Thread ikut dirender server supaya terindeks bersama
 * isi polanya; tidak ada data viewer di sini.
 */
async function loadCommunity(pointId: number, pointKey: string): Promise<BunpouCommunity | null> {
  const features = await getFeatures();
  if (!features.bunpouDiscussion) return null;
  const roots = await getDiscussion({ type: "bunpou", bunpouPointId: pointId });
  return {
    pointId,
    pointKey,
    roots,
    entryCount: countDiscussionEntries(roots),
    reportEnabled: features.report,
  };
}

export default async function BunpouPointPage({ params }: Props) {
  const features = await getFeatures();
  const detail = await detailFromParams(params);
  if (!detail) notFound();

  const { point, content } = detail;
  const community = await loadCommunity(detail.id, point.key);
  const path = `/bunpou/${point.key}`;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <JsonLd
        data={[
          learningResourceJsonLd({
            path,
            name: `${point.titlePlain}${content.senseLabel ? ` (${content.senseLabel})` : ""}`,
            description: content.meaningId,
            resourceType: "Reference",
            educationalLevel: `JLPT ${point.level}`,
          }),
          breadcrumbJsonLd([
            { name: "Beranda", path: "/" },
            { name: "Bunpou", path: "/bunpou" },
            { name: point.titlePlain, path },
          ]),
        ]}
      />
      <DictionaryBoundary contextKey={`bunpou:${point.key}`}>
        {community ? (
          <DiscussionViewerProvider
            target={{ type: "bunpou", bunpouPointId: community.pointId }}
            commentIds={votableIds(community.roots)}
            ownNotes
          >
            <BunpouPointView detail={detail} reportEnabled={features.report} community={community} />
          </DiscussionViewerProvider>
        ) : (
          <BunpouPointView detail={detail} reportEnabled={features.report} community={null} />
        )}
      </DictionaryBoundary>
    </div>
  );
}
