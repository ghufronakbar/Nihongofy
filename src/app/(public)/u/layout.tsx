import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";

export default async function PublicProfileLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const features = await getFeatures();
  if (!features.publicProfile) notFound();

  return children;
}
