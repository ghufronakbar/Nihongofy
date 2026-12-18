import {
  LOGO_COLORS,
  LOGO_NI_PATHS,
  LOGO_NI_TRANSFORM,
  LOGO_PETALS_PATH,
  LOGO_PRESETS,
  LOGO_VIEWBOX,
  logoMarkTransform,
  logoStrokeWidths,
} from "@/lib/brand-logo";

/** Logo hanamaru + に tanpa latar. Dekoratif: beri label pada elemen pembungkusnya. */
export function LogoMark({ className }: { className?: string }) {
  const stroke = logoStrokeWidths();

  return (
    <svg viewBox={LOGO_VIEWBOX} className={className} aria-hidden="true" focusable="false">
      <g transform={logoMarkTransform(LOGO_PRESETS.mark.scale)}>
        <path
          d={LOGO_PETALS_PATH}
          fill={LOGO_COLORS.paper}
          stroke={LOGO_COLORS.ink}
          strokeWidth={stroke.outline}
          strokeLinejoin="round"
        />
        <g
          transform={LOGO_NI_TRANSFORM}
          fill="none"
          stroke={LOGO_COLORS.ink}
          strokeWidth={stroke.ni}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {LOGO_NI_PATHS.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
      </g>
    </svg>
  );
}
