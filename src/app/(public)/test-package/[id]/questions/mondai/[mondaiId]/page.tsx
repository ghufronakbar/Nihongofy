import { notFound } from "next/navigation";
import {
  ReadingModeView,
  readingModeMetadata,
} from "@/features/test-package/components/reading-mode-view";

type Props = { params: Promise<{ id: string; mondaiId: string }> };

// Tujuan rewrite `/test-package/[id]/questions?mondai=<id>` (next.config.ts):
// satu halaman statis per mondai. URL publiknya tetap yang ber-query; canonical
// menunjuk ke halaman paket tanpa `?mondai=`.
export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props) {
  return readingModeMetadata((await params).id);
}

export default async function TestPackageMondaiPage({ params }: Props) {
  const { id, mondaiId } = await params;
  const testPackageId = Number(id);
  const selected = Number(mondaiId);
  if (!Number.isInteger(testPackageId) || !Number.isInteger(selected)) notFound();
  return <ReadingModeView testPackageId={testPackageId} mondaiId={selected} />;
}
