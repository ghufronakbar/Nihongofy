import { ImageResponse } from "next/og";
import { LOGO_PRESETS, logoSvgDataUri } from "@/lib/brand-logo";

export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

// iOS memotong sudutnya sendiri, jadi latar kuning dibuat penuh.
export default function AppleIcon() {
  return new ImageResponse(
    <img src={logoSvgDataUri(LOGO_PRESETS.profile)} width={size.width} height={size.height} alt="" />,
    {
      ...size,
    }
  );
}
