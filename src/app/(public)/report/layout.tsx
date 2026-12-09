import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";

export default async function ReportLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const features = await getFeatures();
  if (!features.report) notFound();

  return children;
}
