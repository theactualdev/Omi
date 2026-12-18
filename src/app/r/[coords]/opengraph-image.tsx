import { ImageResponse } from "next/og";
import { evaluateRisk } from "@/lib/evaluate";
import { inCoverage } from "@/lib/geo";
import { waterAt } from "@/lib/water";
import type { RiskResult } from "@/lib/types";

export const alt = "Omi flood susceptibility report card";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BAND: Record<RiskResult["band"], { bg: string; fg: string; accent: string }> = {
  Low: { bg: "#ecfdf5", fg: "#065f46", accent: "#059669" },
  Moderate: { bg: "#fffbeb", fg: "#92400e", accent: "#d97706" },
  High: { bg: "#fff7ed", fg: "#9a3412", accent: "#ea580c" },
  Severe: { bg: "#fef2f2", fg: "#991b1b", accent: "#dc2626" },
};

const FACTOR_COLORS: Record<string, string> = {
  elevation: "#0ea5e9",
  water: "#2563eb",
  density: "#8b5cf6",
  hotspot: "#f43f5e",
};

// Every div carries an explicit display so satori never has to guess.
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#ffffff",
        padding: "48px 56px",
        fontFamily: "sans-serif",
        color: "#18181b",
      }}
    >
      {children}
    </div>
  );
}

function Header() {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
      <div style={{ display: "flex", fontSize: 40, fontWeight: 700, color: "#134e4a" }}>Omi</div>
      <div style={{ display: "flex", fontSize: 26, color: "#71717a" }}>Lagos flood susceptibility</div>
    </div>
  );
}

function Text({ style, children }: { style: React.CSSProperties; children: React.ReactNode }) {
  return <div style={{ display: "flex", ...style }}>{children}</div>;
}

export default async function Image({ params }: { params: Promise<{ coords: string }> }) {
  const { coords } = await params;
  const [latStr, lngStr] = decodeURIComponent(coords).split(",");
  const lat = Number(latStr);
  const lng = Number(lngStr);

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inCoverage(lat, lng) || waterAt(lat, lng)) {
    return new ImageResponse(
      (
        <Shell>
          <Header />
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <Text style={{ fontSize: 56, fontWeight: 700, color: "#134e4a" }}>Flood susceptibility report card</Text>
            <Text style={{ fontSize: 30, color: "#52525b" }}>
              {inCoverage(lat, lng) ? "This pin is on water. Pick a point on land." : "Omi currently covers metropolitan Lagos only."}
            </Text>
          </div>
          <Text style={{ fontSize: 24, color: "#71717a" }}>Rule-based score · explained by an open-weight model</Text>
        </Shell>
      ),
      size,
    );
  }

  const risk = await evaluateRisk(lat, lng);
  const band = BAND[risk.band];

  return new ImageResponse(
    (
      <Shell>
        <Header />

        <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              background: band.bg,
              borderRadius: 28,
              padding: "24px 44px 28px 44px",
              border: `3px solid ${band.accent}`,
            }}
          >
            <Text style={{ fontSize: 190, fontWeight: 800, color: band.accent, lineHeight: 1 }}>{risk.score}</Text>
            <Text style={{ fontSize: 56, fontWeight: 600, color: "#71717a", marginTop: 18 }}>/100</Text>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14, flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <Text
                style={{
                  fontSize: 44,
                  fontWeight: 700,
                  color: band.fg,
                  background: band.bg,
                  borderRadius: 999,
                  padding: "8px 28px",
                }}
              >
                {`${risk.band} risk`}
              </Text>
              {risk.partial ? (
                <Text
                  style={{
                    fontSize: 26,
                    fontWeight: 600,
                    color: "#78350f",
                    background: "#fef3c7",
                    borderRadius: 999,
                    padding: "8px 22px",
                  }}
                >
                  Partial data
                </Text>
              ) : null}
            </div>
            {risk.hotspot ? (
              <Text style={{ fontSize: 26, color: "#3f3f46", lineHeight: 1.3 }}>
                {`Known hotspot: ${risk.hotspot.name} (${risk.hotspot.status})`}
              </Text>
            ) : (
              <Text style={{ fontSize: 26, color: "#71717a" }}>Not inside a known flood hotspot</Text>
            )}
            <Text style={{ fontSize: 24, color: "#71717a", fontFamily: "monospace" }}>
              {`${lat.toFixed(5)}, ${lng.toFixed(5)}`}
            </Text>
          </div>
        </div>

        <div style={{ display: "flex", gap: 16 }}>
          {risk.factors.map((f) => (
            <div
              key={f.key}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: 6,
                background: "#fafafa",
                borderRadius: 16,
                padding: "14px 18px",
                border: "1px solid #e4e4e7",
              }}
            >
              <Text style={{ fontSize: 20, color: "#52525b" }}>{f.label}</Text>
              <Text style={{ fontSize: 32, fontWeight: 700, color: "#18181b" }}>{`${f.score}/100`}</Text>
              <div style={{ display: "flex", height: 8, borderRadius: 4, background: "#e4e4e7" }}>
                <div
                  style={{
                    display: "flex",
                    width: `${Math.max(2, Math.min(100, f.score))}%`,
                    height: 8,
                    borderRadius: 4,
                    background: FACTOR_COLORS[f.key] ?? "#71717a",
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        <Text style={{ fontSize: 22, color: "#71717a" }}>
          Rule-based score from elevation, water, density and official warnings · not a flood forecast
        </Text>
      </Shell>
    ),
    size,
  );
}
