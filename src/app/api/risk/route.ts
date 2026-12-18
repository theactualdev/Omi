import { NextResponse } from "next/server";
import { evaluateRisk, fetchForecast, rainContext } from "@/lib/evaluate";
import { generateExplanation, type Lang } from "@/lib/explain";
import { inLagos } from "@/lib/geo";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const lang: Lang = searchParams.get("lang") === "pcm" ? "pcm" : "en";
  const place = searchParams.get("place")?.slice(0, 200) || undefined;

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: "lat and lng are required numbers" }, { status: 400 });
  }
  if (!inLagos(lat, lng)) {
    return NextResponse.json({ error: "Omi only covers Lagos State. Drop the pin inside Lagos." }, { status: 400 });
  }

  const [risk, forecast] = await Promise.all([evaluateRisk(lat, lng), fetchForecast(lat, lng)]);
  const explanation = await generateExplanation(risk, lang);
  return NextResponse.json({
    risk,
    explanation,
    rain: rainContext(forecast),
    place,
  });
}
