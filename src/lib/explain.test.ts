import { afterEach, describe, expect, it, vi } from "vitest";
import { generateExplanation } from "./explain";
import { scoreRisk } from "./scoring";

const risk = scoreRisk(6.4478, 3.4723, {
  elevation_m: 5,
  water_dist_m: 625,
  buildings_300m: 403,
  hotspot: null,
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete process.env.FIREWORKS_API_KEY;
  delete process.env.FIREWORKS_MODEL;
  delete process.env.EXPLAIN_TIMEOUT_MS;
});

describe("AI explanation layer", () => {
  it("uses the template without calling the network when no key is configured", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const e = await generateExplanation(risk, "en");
    expect(e.source).toBe("template");
    expect(e.actions).toHaveLength(3);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("falls back to the template when the Fireworks call fails (401)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    process.env.FIREWORKS_API_KEY = "invalid-key-for-test";
    const fetchMock = vi.fn(async () => new Response('{"error":"UNAUTHORIZED"}', { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);
    const e = await generateExplanation(risk, "pcm");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(e.source).toBe("template");
    expect(e.language).toBe("pcm");
    expect(e.actions).toHaveLength(3);
  });

  it("falls back to the template when the model returns unusable JSON", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    process.env.FIREWORKS_API_KEY = "test-key";
    const body = JSON.stringify({ choices: [{ message: { content: "Sorry, I cannot help with that." } }] });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status: 200 })));
    const e = await generateExplanation(risk, "en");
    expect(e.source).toBe("template");
  });

  it("falls back to the template when the model call hangs past the hard timeout", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    process.env.FIREWORKS_API_KEY = "test-key";
    process.env.EXPLAIN_TIMEOUT_MS = "40";
    // A fetch that never resolves on its own, only rejects when the abort signal fires.
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init?: { signal?: AbortSignal }) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
          }),
      ),
    );
    const started = Date.now();
    const e = await generateExplanation(risk, "en");
    const elapsed = Date.now() - started;
    expect(e.source).toBe("template");
    expect(e.actions).toHaveLength(3);
    expect(elapsed).toBeLessThan(2000);
  });

  it("uses the model output when Fireworks returns valid JSON", async () => {
    process.env.FIREWORKS_API_KEY = "test-key";
    const content = JSON.stringify({
      summary: "Sentence one. Sentence two. Sentence three.",
      actions: ["Action one.", "Action two.", "Action three."],
    });
    const body = JSON.stringify({ choices: [{ message: { content } }] });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status: 200 })));
    const e = await generateExplanation(risk, "en");
    expect(e.source).toBe("model");
    expect(e.summary).toBe("Sentence one. Sentence two. Sentence three.");
    expect(e.actions).toEqual(["Action one.", "Action two.", "Action three."]);
  });
});
