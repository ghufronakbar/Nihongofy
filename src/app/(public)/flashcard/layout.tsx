import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";

export default async function FlashcardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const features = await getFeatures();
  if (!features.flashcard) notFound();

  return children;
}
