import { ImageResponse } from "next/og";
import { LOGO_PRESETS, logoSvgDataUri } from "@/lib/brand-logo";

export const size = {
  width: 32,
  height: 32,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <img src={logoSvgDataUri(LOGO_PRESETS.favicon)} width={size.width} height={size.height} alt="" />,
    {
      ...size,
    }
  );
}
