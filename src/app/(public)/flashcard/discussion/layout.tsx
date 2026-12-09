import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";

// Konten buatan pengguna, diindeks seperti /discussion. Segmen /flashcard
// sendiri sudah 404 saat modul flashcard mati; flag ini menutup permukaan
// diskusinya saja.

export default async function FlashcardDiscussionLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const features = await getFeatures();
  if (!features.flashcardDiscussion) notFound();

  return children;
}
