import { NextResponse } from "next/server";
import { clientKey, ExplanationCache, RateLimiter } from "@/lib/cache";
import { evaluateRisk, fetchForecast, rainContext } from "@/lib/evaluate";
import { generateExplanation, type Lang } from "@/lib/explain";
import { inLagos } from "@/lib/geo";
import { parseLatLng } from "@/lib/params";
import { onWaterMessage, waterAt } from "@/lib/water";

// In-memory per server instance: caches model explanations and rate-limits clients.
const explanations = new ExplanationCache();
const limiter = new RateLimiter(Number(process.env.RISK_RATE_LIMIT || 30), 60_000);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const parsed = parseLatLng(searchParams);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }
  const { lat, lng } = parsed;
  const lang: Lang = searchParams.get("lang") === "pcm" ? "pcm" : "en";
  const place = searchParams.get("place")?.slice(0, 200) || undefined;

  const limited = limiter.check(clientKey(request.headers));
  if (!limited.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Please wait ${limited.retryAfterSec} seconds and try again.` },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
    );
  }

  if (!inLagos(lat, lng)) {
    return NextResponse.json({ error: "Omi only covers Lagos State. Drop the pin inside Lagos." }, { status: 400 });
  }

  const water = waterAt(lat, lng);
  if (water) {
    return NextResponse.json({ error: onWaterMessage(water), code: "ON_WATER", water: water.name }, { status: 422 });
  }

  const [risk, forecast] = await Promise.all([evaluateRisk(lat, lng), fetchForecast(lat, lng)]);

  const cached = explanations.get(lat, lng, lang, risk.score);
  const explanation = cached ?? (await generateExplanation(risk, lang));
  // Cache model-written explanations only; a template fallback (timeout/error) should be retried next time.
  if (!cached && explanation.source === "model") explanations.set(lat, lng, lang, risk.score, explanation);

  return NextResponse.json({
    risk,
    explanation,
    explanationCached: Boolean(cached),
    rain: rainContext(forecast),
    place,
  });
}
