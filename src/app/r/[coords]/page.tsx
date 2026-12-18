import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, cache } from "react";
import RiskCard from "@/components/RiskCard";
import { evaluateRisk, fetchForecast, rainContext } from "@/lib/evaluate";
import { generateExplanation, type Lang } from "@/lib/explain";
import { COVERAGE_ERROR, inCoverage } from "@/lib/geo";
import { onWaterMessage, waterAt } from "@/lib/water";

type Props = {
  params: Promise<{ coords: string }>;
  searchParams: Promise<{ lang?: string; place?: string }>;
};

function parseCoords(coords: string): { lat: number; lng: number } | null {
  const [latStr, lngStr] = decodeURIComponent(coords).split(",");
  const lat = Number(latStr);
  const lng = Number(lngStr);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inCoverage(lat, lng)) return null;
  return { lat, lng };
}

// Dedupe the elevation fetch between generateMetadata and the page render.
const getRisk = cache((lat: number, lng: number) => evaluateRisk(lat, lng));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { coords } = await params;
  const point = parseCoords(coords);
  if (!point) {
    return { title: "Omi report card", description: "Flood susceptibility report card for Lagos addresses." };
  }
  const water = waterAt(point.lat, point.lng);
  if (water) {
    return {
      title: "Pin is on water — Omi",
      description: onWaterMessage(water),
    };
  }
  const risk = await getRisk(point.lat, point.lng);
  const title = `${risk.score}/100 ${risk.band} flood risk — Omi report card`;
  const description =
    `Flood susceptibility at ${point.lat.toFixed(4)}, ${point.lng.toFixed(4)} in metropolitan Lagos: ${risk.band} (${risk.score}/100)${risk.partial ? ", partial data" : ""}. ` +
    (risk.hotspot ? `Inside known hotspot ${risk.hotspot.name}. ` : "") +
    "See the factors behind the score and what to do before the rains.";
  const ogImage = `/r/${point.lat.toFixed(5)},${point.lng.toFixed(5)}/opengraph-image`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: ogImage, width: 1200, height: 630, alt: `Omi flood susceptibility: ${risk.score}/100 ${risk.band} risk` }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default function Page({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<ReportSkeleton />}>
      <Report params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function ReportSkeleton() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 sm:px-6">
      <p className="text-sm text-zinc-500">Building report card…</p>
    </main>
  );
}

async function Report({ params, searchParams }: Props) {
  const { coords } = await params;
  const sp = await searchParams;
  const lang: Lang = sp.lang === "pcm" ? "pcm" : "en";
  const point = parseCoords(coords);

  if (!point) {
    return (
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold text-teal-900">Omi report card</h1>
        <p className="mt-3 text-zinc-700">
          That link does not point to a place inside metropolitan Lagos. {COVERAGE_ERROR}
        </p>
        <Link href="/" className="mt-5 inline-block rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white">
          Check a Lagos address
        </Link>
      </main>
    );
  }

  const water = waterAt(point.lat, point.lng);
  if (water) {
    return (
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold text-teal-900">Omi report card</h1>
        <p className="mt-3 text-zinc-700">{onWaterMessage(water)}</p>
        <Link href="/" className="mt-5 inline-block rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white">
          Pick a point on land
        </Link>
      </main>
    );
  }

  const [risk, forecast] = await Promise.all([getRisk(point.lat, point.lng), fetchForecast(point.lat, point.lng)]);
  const explanation = await generateExplanation(risk, lang);
  const rain = rainContext(forecast, lang);
  const place = sp.place?.slice(0, 200);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-teal-700">Omi · Lagos flood susceptibility</p>
          <h1 className="text-2xl font-bold tracking-tight text-teal-950">Report card</h1>
        </div>
        <Link href="/" className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50">
          Check another place
        </Link>
      </header>

      <RiskCard data={{ risk, explanation, rain, place }} />

      <footer className="mt-8 border-t border-zinc-200 pt-4 text-xs leading-relaxed text-zinc-500">
        <p>
          Omi is a susceptibility screen, not a flood forecast and not a survey of a property. Hotspot flags come from
          places named by government officials or press reports (2022–2026), not an official LASEMA/NIHSA dataset. Data:
          © OpenStreetMap contributors (ODbL), Open-Meteo, Nominatim.
        </p>
        <p className="mt-2">
          Share this card:{" "}
          <span className="break-all font-mono text-zinc-600">
            /r/{point.lat.toFixed(5)},{point.lng.toFixed(5)}
            {lang === "pcm" ? "?lang=pcm" : ""}
          </span>
        </p>
      </footer>
    </main>
  );
}
