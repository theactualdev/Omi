import type { Explanation, RiskResult } from "./types";

export type Lang = "en" | "pcm";

const FIREWORKS_URL = "https://api.fireworks.ai/inference/v1/chat/completions";
const DEFAULT_MODEL = "accounts/fireworks/models/deepseek-v4p1-flash-1214";

/** Hard deadline for the model call (ms). Overridable with EXPLAIN_TIMEOUT_MS. */
export function explainTimeoutMs(): number {
  const v = Number(process.env.EXPLAIN_TIMEOUT_MS);
  return Number.isFinite(v) && v > 0 ? v : 10_000;
}

/**
 * The AI layer. It only EXPLAINS a score that was already computed by scoreRisk().
 * The prompt gives the model the fixed score and forbids it from inventing or changing numbers.
 * Always resolves within the hard timeout: on timeout, error or bad output it falls back to the template.
 */
export async function generateExplanation(risk: RiskResult, lang: Lang): Promise<Explanation> {
  const key = process.env.FIREWORKS_API_KEY;
  if (!key) return templateExplanation(risk, lang);

  const model = process.env.FIREWORKS_MODEL || DEFAULT_MODEL;
  const timeoutMs = explainTimeoutMs();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<Explanation>((resolve) => {
    timer = setTimeout(() => {
      console.error(`Fireworks explanation timed out after ${timeoutMs} ms; using template.`);
      resolve(templateExplanation(risk, lang, model));
    }, timeoutMs);
  });
  try {
    return await Promise.race([callModel(risk, lang, key, model, timeoutMs), deadline]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function callModel(risk: RiskResult, lang: Lang, key: string, model: string, timeoutMs: number): Promise<Explanation> {
  const factorLines = risk.factors
    .map((f) => `- ${f.label}: ${f.detail} (factor score ${f.score}/100, weight ${f.weight}, contributed ${f.contribution} points)`)
    .join("\n");

  const languageInstruction =
    lang === "pcm"
      ? "Write in Nigerian Pidgin English (natural, respectful, easy to read aloud; not caricature)."
      : "Write in plain, simple English.";

  const system =
    `You are Omi, a flood-susceptibility explainer for Lagos, Nigeria. ` +
    `A deterministic rule-based engine has ALREADY calculated the risk score. You must never change, ` +
    `recalculate or contradict the score or the numbers given. Your only job is to explain them. ` +
    `${languageInstruction} ` +
    `Return ONLY a JSON object with keys "summary" (a string of exactly 3 short sentences) and ` +
    `"actions" (an array of exactly 3 short, practical things a household can do before the rainy season). ` +
    `Do not give evacuation orders or claim a flood is coming; this is a susceptibility screen, not a forecast.`;

  const user =
    `Place: lat ${risk.lat.toFixed(5)}, lng ${risk.lng.toFixed(5)} in Lagos.\n` +
    `Final risk score: ${risk.score}/100 (band: ${risk.band}).\n` +
    `Factor breakdown:\n${factorLines}\n` +
    (risk.hotspot
      ? `Hotspot flag: inside "${risk.hotspot.name}" (${risk.hotspot.status}), as reported by: ${risk.hotspot.authority}.\n`
      : `Hotspot flag: none.\n`) +
    `Explain why this place got this score and what to do.`;

  try {
    const res = await fetch(FIREWORKS_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        temperature: 0.4,
        max_tokens: 700,
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      console.error(`Fireworks error ${res.status}: ${(await res.text()).slice(0, 300)}`);
      return templateExplanation(risk, lang, model);
    }
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = json.choices?.[0]?.message?.content ?? "";
    const parsed = parseJsonLoose(content);
    const summary = typeof parsed?.summary === "string" ? parsed.summary.trim() : "";
    const actions = Array.isArray(parsed?.actions)
      ? parsed.actions.filter((a: unknown): a is string => typeof a === "string" && a.trim().length > 0).map((a: string) => a.trim()).slice(0, 3)
      : [];
    if (summary.length < 20 || actions.length < 3) {
      console.error("Fireworks returned unusable JSON; using template.");
      return templateExplanation(risk, lang, model);
    }
    return { summary, actions, language: lang, source: "model", model };
  } catch (err) {
    console.error("Fireworks request failed:", err);
    return templateExplanation(risk, lang, model);
  }
}

function parseJsonLoose(text: string): { summary?: unknown; actions?: unknown } | null {
  try {
    return JSON.parse(text);
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]);
    } catch {
      return null;
    }
  }
}

/** Fallback when no API key is configured or the model call fails. Deterministic, no model. */
export function templateExplanation(risk: RiskResult, lang: Lang, model?: string): Explanation {
  const f = Object.fromEntries(risk.factors.map((x) => [x.key, x]));
  const elev = f.elevation.raw;
  const dist = f.water.raw;
  const bld = f.density.raw;

  if (lang === "pcm") {
    const parts: string[] = [];
    parts.push(`Omi give this place ${risk.score} out of 100 — ${risk.band} risk.`);
    if (elev >= 0) parts.push(elev <= 10 ? `The ground low (about ${elev} m), so water no get far to climb.` : `The ground dey higher (about ${elev} m), so e dey better than low areas.`);
    else parts.push(`We no get elevation data for this point.`);
    if (dist >= 0 && dist <= 2000) parts.push(`Water dey about ${dist} m away${risk.hotspot ? `, and the area dey inside ${risk.hotspot.name}, wey government don warn about` : ""}.`);
    else if (risk.hotspot) parts.push(`The area dey inside ${risk.hotspot.name}, wey government don warn about.`);
    else parts.push(`No known flood hotspot dey near this point.`);
    const actions =
      risk.band === "Low"
        ? ["Make sure your gutter dey clear before rain start.", "Keep important documents and valuables up high, not for floor.", "Check the weather forecast every week when rainy season near."]
        : ["Clear your gutter and the drain in front of your house before June.", "Keep sandbags or boards ready to block water from entering your door.", "Move important documents and electronics up high, and agree with your family where una go go if water enter."];
    return { summary: parts.slice(0, 3).join(" "), actions, language: lang, source: "template", model };
  }

  const parts: string[] = [];
  parts.push(`Omi scores this place ${risk.score} out of 100, which is ${risk.band.toLowerCase()} risk.`);
  if (elev >= 0) {
    parts.push(
      elev <= 10
        ? `The ground is low, about ${elev} m above sea level, so rainwater has little height to drain away.`
        : `The ground is higher here, about ${elev} m above sea level, which helps water drain away.`,
    );
  } else {
    parts.push(`Elevation data was unavailable for this point.`);
  }
  if (dist >= 0 && dist <= 2000) {
    parts.push(`The nearest mapped water is about ${dist} m away${risk.hotspot ? `, and the area sits inside ${risk.hotspot.name}, which the authorities have named as flood-prone` : ""}.`);
  } else if (risk.hotspot) {
    parts.push(`The area sits inside ${risk.hotspot.name}, which the authorities have named as flood-prone.`);
  } else {
    parts.push(`No known flood hotspot lies within range of this point${bld >= 0 ? `, and there are about ${bld} mapped buildings within 300 m` : ""}.`);
  }
  const actions =
    risk.band === "Low"
      ? ["Keep the gutter and drain in front of your house clear before the rains.", "Store important documents and valuables above floor level.", "Check the weekly forecast as the rainy season approaches in June."]
      : ["Clear your gutters and the drain in front of your house before June.", "Keep sandbags or boards ready to block water at your door.", "Move important documents and electronics up high, and agree with your family where you would go if water enters."];
  return { summary: parts.slice(0, 3).join(" "), actions, language: lang, source: "template", model };
}
