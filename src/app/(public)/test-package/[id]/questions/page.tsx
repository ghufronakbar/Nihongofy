import { notFound } from "next/navigation";
import {
  ReadingModeView,
  readingModeMetadata,
} from "@/features/test-package/components/reading-mode-view";

type Props = { params: Promise<{ id: string }> };

// Mode baca dirender statis per paket saat pertama dikunjungi (ISR). Halaman ini
// menampilkan mondai pertama; `?mondai=<id>` di-rewrite ke ./mondai/[mondaiId]
// (lihat next.config.ts) supaya tetap statis. Tulisan diskusi tidak membatalkan
// halaman ini: jumlah "Diskusi (n)" boleh tertinggal paling lama 1 jam, dan
// angka terkininya tampil begitu sheet dibuka.
export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props) {
  return readingModeMetadata((await params).id);
}

export default async function TestPackageQuestionsPage({ params }: Props) {
  const testPackageId = Number((await params).id);
  if (!Number.isInteger(testPackageId)) notFound();
  return <ReadingModeView testPackageId={testPackageId} mondaiId={null} />;
}
