import { ImageResponse } from "next/og";
import { MeterOgCard } from "@/components/seo/og-jlpt-meter-card";
import { OG_CONTENT_TYPE, OG_SIZE } from "@/lib/seo";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = "JLPT Meter Nihongofy: kamu level JLPT berapa?";

export default function OpenGraphImage() {
  return new ImageResponse(<MeterOgCard />, { ...size });
}
