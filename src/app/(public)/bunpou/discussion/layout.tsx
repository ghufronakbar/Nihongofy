import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";

// Segmen /bunpou sendiri sudah 404 saat modul bunpou mati; flag ini menutup
// permukaan diskusinya saja.
export default async function BunpouDiscussionLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const features = await getFeatures();
  if (!features.bunpouDiscussion) notFound();

  return children;
}
