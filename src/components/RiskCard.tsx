import { uiText } from "@/lib/i18n";
import type { RiskResponse } from "@/lib/types";

const BAND_STYLES: Record<string, { bg: string; text: string; bar: string; ring: string }> = {
  Low: { bg: "bg-emerald-50", text: "text-emerald-800", bar: "bg-emerald-500", ring: "ring-emerald-200" },
  Moderate: { bg: "bg-amber-50", text: "text-amber-800", bar: "bg-amber-500", ring: "ring-amber-200" },
  High: { bg: "bg-orange-50", text: "text-orange-800", bar: "bg-orange-500", ring: "ring-orange-200" },
  Severe: { bg: "bg-red-50", text: "text-red-800", bar: "bg-red-600", ring: "ring-red-200" },
};

const FACTOR_COLORS: Record<string, string> = {
  elevation: "bg-sky-500",
  water: "bg-blue-600",
  density: "bg-violet-500",
  hotspot: "bg-rose-500",
};

export default function RiskCard({ data }: { data: RiskResponse }) {
  const { risk, explanation, rain, place } = data;
  const style = BAND_STYLES[risk.band] ?? BAND_STYLES.Moderate;
  const t = uiText(explanation.language);

  return (
    <div className="flex flex-col gap-5">
      <section className={`rounded-2xl p-5 ring-1 ${style.bg} ${style.ring}`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{t.floodSusceptibility}</p>
            <p className={`mt-1 text-5xl font-bold tabular-nums ${style.text}`}>
              {risk.score}
              <span className="text-2xl font-medium text-zinc-500">/100</span>
            </p>
            <p className={`mt-1 inline-block rounded-full px-3 py-0.5 text-sm font-semibold ${style.text} bg-white/70`}>
              {t.bandRisk(risk.band)}
            </p>
            {risk.partial ? (
              <p className="mt-2 inline-block rounded-full bg-amber-100 px-3 py-0.5 text-xs font-semibold text-amber-900">
                {t.partialData}
              </p>
            ) : null}
          </div>
          <div className="text-right text-xs text-zinc-500">
            <p className="font-mono">
              {risk.lat.toFixed(5)}, {risk.lng.toFixed(5)}
            </p>
            {place ? <p className="mt-1 max-w-[16rem] text-right leading-snug">{place}</p> : null}
          </div>
        </div>
        {risk.hotspot ? (
          <p className="mt-3 rounded-lg bg-white/70 px-3 py-2 text-sm text-zinc-700">
            <span className="font-semibold">{t.knownHotspot}:</span> {risk.hotspot.name} —{" "}
            {risk.hotspot.status === "flooded" ? t.hotspotReportedFlooded : t.hotspotReportedProne} ({risk.hotspot.authority}).
          </p>
        ) : null}
        {risk.partial ? (
          <p className="mt-2 rounded-lg bg-white/70 px-3 py-2 text-xs text-amber-900">{t.partialNote}</p>
        ) : null}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500">{t.whyThisScore}</h2>
        <ul className="flex flex-col gap-3">
          {risk.factors.map((f) => (
            <li key={f.key}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium text-zinc-800">{t.factorLabel[f.key]}</span>
                <span className="tabular-nums text-zinc-500">
                  {f.score}/100 × {Math.round(f.weight * 100)}% = {f.contribution} {t.pointsSuffix}
                </span>
              </div>
              <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-zinc-200">
                <div
                  className={`h-full rounded-full ${FACTOR_COLORS[f.key] ?? "bg-zinc-500"}`}
                  style={{ width: `${Math.max(2, Math.min(100, f.score))}%` }}
                />
              </div>
              <p className="mt-1 text-xs leading-snug text-zinc-600">{f.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl bg-zinc-50 p-4 ring-1 ring-zinc-200">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500">{t.whatThisMeans}</h2>
        <p className="text-[15px] leading-relaxed text-zinc-800">{explanation.summary}</p>
        <h3 className="mt-4 mb-1 text-sm font-semibold text-zinc-700">{t.beforeTheRains}</h3>
        <ol className="list-decimal space-y-1 pl-5 text-[15px] leading-relaxed text-zinc-800">
          {explanation.actions.map((a, i) => (
            <li key={i}>{a}</li>
          ))}
        </ol>
        <p className="mt-3 text-[11px] text-zinc-500">
          {explanation.source === "model" ? t.modelNote(explanation.model ?? "Fireworks") : t.templateNote}
        </p>
      </section>

      {rain ? (
        <section className="rounded-2xl border border-sky-200 bg-sky-50 p-4">
          <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-sky-700">{t.next7Days}</h2>
          <p className="text-[15px] leading-relaxed text-sky-950">{rain.line}</p>
        </section>
      ) : null}

      {risk.notes.length > 0 ? (
        <ul className="list-disc space-y-1 pl-5 text-xs text-zinc-500">
          {risk.notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
