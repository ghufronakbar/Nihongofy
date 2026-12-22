import { LOGO_PRESETS, logoSvg } from "@/lib/brand-logo";

const LEVELS = ["N5", "N4", "N3", "N2", "N1"];

/** Preview share /jlpt-meter. Dirender satori: setiap elemen butuh `display` eksplisit. */
export function MeterOgCard() {
  const logo = `data:image/svg+xml;base64,${Buffer.from(logoSvg(LOGO_PRESETS.mark)).toString("base64")}`;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        backgroundColor: "#facc00",
        color: "#111111",
        fontFamily: "sans-serif",
        padding: "56px 64px",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", width: 660 }}>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 800 }}>JLPT Meter</div>
        <div style={{ display: "flex", marginTop: 14, fontSize: 92, lineHeight: 1, fontWeight: 900, letterSpacing: "-0.04em" }}>
          Kamu level JLPT berapa?
        </div>
        <div style={{ display: "flex", marginTop: 40, gap: 14 }}>
          {LEVELS.map((level) => (
            <div
              key={level}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 104,
                height: 84,
                border: "6px solid #111111",
                borderRadius: 14,
                backgroundColor: "#ffffff",
                fontSize: 42,
                fontWeight: 900,
              }}
            >
              {level}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", marginTop: 34, fontSize: 30, fontWeight: 700 }}>nihongofy.id/jlpt-meter</div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse merender <img>, bukan halaman. */}
      <img src={logo} width={390} height={390} alt="" />
    </div>
  );
}
