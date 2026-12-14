import { notFound } from "next/navigation";
import { ReadingModeShell } from "@/features/test-package/components/reading-mode-view";

type Props = {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
};

// Header paket dan Daftar Mondai mode baca. Sengaja di layout: layout tidak
// dipasang ulang saat pindah mondai, jadi posisi scroll sidebar tetap dan hanya
// konten utama yang berganti.
export default async function TestPackageQuestionsLayout({ children, params }: Props) {
  const testPackageId = Number((await params).id);
  if (!Number.isInteger(testPackageId)) notFound();
  return <ReadingModeShell testPackageId={testPackageId}>{children}</ReadingModeShell>;
}
