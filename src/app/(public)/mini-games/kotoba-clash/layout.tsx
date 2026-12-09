import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";
import "@/features/kotoba-clash/components/clash.css";

export default async function KotobaClashLayout({ children }: { children: React.ReactNode }) {
  const features = await getFeatures();
  if (!features.kotobaClash) notFound();
  return <div className="clash-ui">{children}</div>;
}
