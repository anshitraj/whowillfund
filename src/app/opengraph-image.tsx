import { ImageResponse } from "next/og";
import { getIndexStats } from "@/lib/programs";
import { LOGO, NAME } from "@/lib/brand";
import { SITE } from "@/lib/site";

export const alt = `${SITE.name} — grants, fellowships and VC funds matched to your startup`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage() {
  const stats = await getIndexStats();
  const rows: [string, number][] = [
    ["Grants", stats.grants],
    ["Fellowships", stats.fellowships],
    ["Accelerators", stats.accelerators],
    ["VC funds", stats.venture],
  ];
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background: "#fff",
        borderTop: "16px solid #ed4b18",
        color: "#151514",
        fontFamily: "sans-serif",
      }}
    >
      <svg width={NAME.fullBox[2] * 1.6} height={NAME.fullBox[3] * 1.6} viewBox={NAME.fullBox.join(" ")} fill="none">
        {NAME.shapes.map(({ d, color = LOGO.ink, stroke = 0, filled, opacity = 1 }) => (
          <path
            key={d} d={d} fill={filled ? color : "none"} stroke={color} strokeWidth={stroke}
            strokeOpacity={opacity} strokeLinecap="round" strokeLinejoin="round"
          />
        ))}
      </svg>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ fontSize: 76, lineHeight: 1.04, letterSpacing: -2.5, fontWeight: 600, maxWidth: 960 }}>
          Find the funding your startup qualifies for.
        </div>
        <div style={{ fontSize: 30, color: "#50555e" }}>Enter your domain or describe your idea.</div>
      </div>
      <div style={{ display: "flex", gap: 16 }}>
        {rows.map(([label, n]) => (
          <div
            key={label}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "14px 22px",
              borderRadius: 6,
              border: "1px solid #deded9",
              background: "#ffffff",
              fontSize: 26,
            }}
          >
            <span style={{ color: "#151514" }}>{n}</span>
            <span style={{ color: "#50555e" }}>{label}</span>
          </div>
        ))}
      </div>
    </div>,
    size,
  );
}
