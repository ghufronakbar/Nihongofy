import { notFound } from "next/navigation";
import { getFeatures } from "@/lib/app-config";
import "@/features/kana-word-race/components/race.css";

export default async function KanaRaceLayout({ children }: { children: React.ReactNode }) {
  const features = await getFeatures();
  if (!features.kanaWordRace) notFound();
  return <div className="race-ui">{children}</div>;
}
