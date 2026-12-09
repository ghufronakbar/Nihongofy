import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";

// Konten buatan pengguna, diindeks mesin pencari sejak 2 Oktober 2026 (moderasi
// ada di /admin/moderation). Tiap halaman menentukan metadata dan `noindex`-nya
// sendiri lewat src/features/question-comment/seo.ts.

export default async function DiscussionLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const features = await getFeatures();
  if (!features.questionDiscussion) notFound();

  return children;
}
