import { notFound } from "next/navigation";
import {
  ReadingModeMondai,
  readingModeMetadata,
} from "@/features/test-package/components/reading-mode-view";

type Props = { params: Promise<{ id: string; mondaiId: string }> };

// Satu halaman statis per mondai: `/test-package/[id]/questions/mondai/[mondaiId]`.
// URL lama `?mondai=<id>` diarahkan ke sini (redirect di next.config.ts).
// Canonical menunjuk ke halaman paket.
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
  return <ReadingModeMondai testPackageId={testPackageId} mondaiId={selected} />;
}
