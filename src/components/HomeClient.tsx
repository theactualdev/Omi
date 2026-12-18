"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import RiskCard from "./RiskCard";
import type { RiskResponse } from "@/lib/types";

const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <div className="flex h-full w-full items-center justify-center bg-zinc-100 text-sm text-zinc-500">Loading map…</div>,
});

interface Suggestion {
  lat: number;
  lng: number;
  displayName: string;
}

export default function HomeClient() {
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [place, setPlace] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [lang, setLang] = useState<"en" | "pcm">("en");
  const [data, setData] = useState<RiskResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const justPickedRef = useRef(false);
  const resultRef = useRef<HTMLDivElement | null>(null);

  const loadRisk = useCallback(async (lat: number, lng: number, language: "en" | "pcm", placeName: string | null) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ lat: String(lat), lng: String(lng), lang: language });
      if (placeName) params.set("place", placeName);
      const res = await fetch(`/api/risk?${params.toString()}`, { signal: ctrl.signal });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `Request failed (${res.status})`);
      setData(json as RiskResponse);
      // On narrow screens the result sits below the map; bring it into view.
      if (window.matchMedia("(max-width: 767px)").matches) {
        requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setError((err as Error).message || "Something went wrong. Try again.");
    } finally {
      if (!ctrl.signal.aborted) setLoading(false);
    }
  }, []);

  const handlePin = useCallback(
    (lat: number, lng: number, placeName: string | null = null) => {
      setPin({ lat, lng });
      setPlace(placeName);
      void loadRisk(lat, lng, lang, placeName);
    },
    [lang, loadRisk],
  );

  // Debounced search as the user types.
  useEffect(() => {
    // Don't re-open the dropdown when `query` was set by picking a suggestion.
    if (justPickedRef.current) {
      justPickedRef.current = false;
      setSearching(false);
      return;
    }
    const q = query.trim();
    if (q.length < 3) {
      setSuggestions([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      searchAbortRef.current?.abort();
      const ctrl = new AbortController();
      searchAbortRef.current = ctrl;
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        const json = await res.json();
        setSuggestions(json.results ?? []);
        setShowSuggestions(true);
      } catch (err) {
        if ((err as Error).name !== "AbortError") setSuggestions([]);
      } finally {
        if (!ctrl.signal.aborted) setSearching(false);
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [query]);

  function choose(s: Suggestion) {
    justPickedRef.current = true;
    searchAbortRef.current?.abort();
    setQuery(s.displayName.split(",").slice(0, 2).join(","));
    setSuggestions([]);
    setSearching(false);
    setShowSuggestions(false);
    handlePin(s.lat, s.lng, s.displayName);
  }

  function switchLang(next: "en" | "pcm") {
    if (next === lang) return;
    setLang(next);
    if (pin) void loadRisk(pin.lat, pin.lng, next, place);
  }

  const shareUrl =
    pin && typeof window !== "undefined"
      ? `${window.location.origin}/r/${pin.lat.toFixed(5)},${pin.lng.toFixed(5)}${lang === "pcm" ? "?lang=pcm" : ""}`
      : null;

  async function copyShare() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-teal-900">
            Omi <span className="text-base font-normal text-zinc-500">— metropolitan Lagos flood susceptibility</span>
          </h1>
          <p className="text-sm text-zinc-600">Type an address or drop a pin. See how exposed this place is, and why.</p>
        </div>
        <div className="flex items-center gap-1 rounded-full bg-zinc-100 p-1 text-sm">
          {(["en", "pcm"] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => switchLang(l)}
              className={`rounded-full px-3 py-1 text-sm font-medium transition ${
                lang === l ? "bg-white text-teal-900 shadow-sm" : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              {l === "en" ? "English" : "Pidgin"}
            </button>
          ))}
        </div>
      </header>

      <div className="grid gap-5 md:grid-cols-[1.05fr_1fr]">
        <div className="relative">
          <div className="relative z-20">
            <label htmlFor="search" className="sr-only">
              Search a metropolitan Lagos address
            </label>
            <input
              id="search"
              type="text"
              value={query}
              onChange={(e) => {
                justPickedRef.current = false;
                setQuery(e.target.value);
              }}
              onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
              placeholder="Search a metropolitan Lagos address or area (e.g. Admiralty Way, Lekki)"
              autoComplete="off"
              className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-[15px] text-zinc-900 shadow-sm outline-none placeholder:text-zinc-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            />
            {showSuggestions && (suggestions.length > 0 || searching) ? (
              <ul className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-xl border border-zinc-200 bg-white py-1 shadow-lg">
                {searching && suggestions.length === 0 ? (
                  <li className="px-3 py-2 text-sm text-zinc-500">Searching…</li>
                ) : null}
                {suggestions.map((s, i) => (
                  <li key={`${s.lat}-${s.lng}-${i}`}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => choose(s)}
                      className="block w-full px-3 py-2 text-left text-sm text-zinc-800 hover:bg-teal-50"
                    >
                      {s.displayName}
                    </button>
                  </li>
                ))}
                {!searching && suggestions.length === 0 ? (
                  <li className="px-3 py-2 text-sm text-zinc-500">No match in metropolitan Lagos. Try a nearby landmark or drop a pin.</li>
                ) : null}
              </ul>
            ) : null}
          </div>

          <div className="mt-2 h-[42vh] max-h-[340px] min-h-[240px] overflow-hidden rounded-2xl border border-zinc-200 shadow-sm md:h-[calc(100vh-14rem)] md:max-h-none md:min-h-[420px]">
            <MapView lat={pin?.lat ?? null} lng={pin?.lng ?? null} onPin={(lat, lng) => handlePin(lat, lng, null)} />
          </div>
          <p className="mt-1.5 text-[11px] text-zinc-500">
            Click the map or drag the pin to adjust. © OpenStreetMap contributors · Open-Meteo · Nominatim · OpenFreeMap
          </p>
        </div>

        <div className="min-w-0 scroll-mt-3" ref={resultRef}>
          {!pin ? (
            <div className="flex h-full min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center">
              <p className="text-lg font-medium text-zinc-700">Where do you want to check?</p>
              <p className="mt-1 max-w-sm text-sm text-zinc-500">
                Search for a street, estate or landmark in metropolitan Lagos, or click the map to drop a pin. You get a
                0–100 score, the four things behind it, and what to do before the rains.
              </p>
            </div>
          ) : (
            <>
              {loading ? (
                <div className="mb-3 flex items-center gap-2 rounded-xl bg-teal-50 px-4 py-2 text-sm text-teal-800">
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-teal-700 border-t-transparent" />
                  Checking this place…
                </div>
              ) : null}
              {error ? (
                <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  {error}
                </div>
              ) : null}
              {data ? (
                <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
                  <RiskCard data={data} />
                  {shareUrl ? (
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={copyShare}
                        className="rounded-lg bg-teal-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-900"
                      >
                        {copied ? "Link copied" : "Copy report card link"}
                      </button>
                      <a href={shareUrl} target="_blank" rel="noreferrer" className="text-sm text-teal-800 underline underline-offset-2">
                        Open report card
                      </a>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
