import { notFound } from "next/navigation";
import {
  ReadingModeMondai,
  readingModeMetadata,
} from "@/features/test-package/components/reading-mode-view";

type Props = { params: Promise<{ id: string }> };

// Mode baca dirender statis per paket saat pertama dikunjungi (ISR). Halaman ini
// menampilkan mondai pertama; mondai lain ada di ./mondai/[mondaiId].
//
// Umurnya sengaja panjang: satu pengunjung layar lebar mem-prefetch semua mondai
// paket (±18 halaman), dan dengan batas 1 jam semuanya dirender ulang setiap jam.
// Kesegarannya datang dari pembatalan: isi soal lewat tag paket, jumlah
// "Diskusi (n)" lewat `revalidateDiscussionPages`. Nilainya harus literal di sini
// (dijaga src/features/test-package/static-pages.test.ts).
export const revalidate = 604800;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props) {
  return readingModeMetadata((await params).id);
}

export default async function TestPackageQuestionsPage({ params }: Props) {
  const testPackageId = Number((await params).id);
  if (!Number.isInteger(testPackageId)) notFound();
  return <ReadingModeMondai testPackageId={testPackageId} mondaiId={null} />;
}
