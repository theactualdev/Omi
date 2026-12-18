"use client";

import { useEffect, useRef } from "react";
import { Map as MlMap, Marker, NavigationControl, setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { LAGOS_BBOX } from "@/lib/geo";

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

// Serve the MapLibre worker as a plain static file from /public. Letting the bundler
// resolve it produces a dev URL that returns HTML, which makes the map render blank.
// Keep public/maplibre-gl-worker.mjs in sync with node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs.
setWorkerUrl("/maplibre-gl-worker.mjs");

interface Props {
  lat: number | null;
  lng: number | null;
  onPin: (lat: number, lng: number) => void;
}

export default function MapView({ lat, lng, onPin }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MlMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const onPinRef = useRef(onPin);
  useEffect(() => {
    onPinRef.current = onPin;
  }, [onPin]);

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new MlMap({
      container: containerRef.current,
      style: STYLE_URL,
      center: [3.40, 6.50],
      zoom: 10.2,
      minZoom: 8,
      maxZoom: 17,
      maxBounds: [
        [LAGOS_BBOX.lngMin - 0.05, LAGOS_BBOX.latMin - 0.05],
        [LAGOS_BBOX.lngMax + 0.05, LAGOS_BBOX.latMax + 0.05],
      ],
      attributionControl: { compact: true },
    });
    map.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
    map.on("click", (e) => {
      onPinRef.current(Number(e.lngLat.lat.toFixed(6)), Number(e.lngLat.lng.toFixed(6)));
    });
    mapRef.current = map;
    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Move / create the pin marker when props change.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (lat === null || lng === null) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    if (!markerRef.current) {
      const marker = new Marker({ draggable: true, color: "#0f766e" })
        .setLngLat([lng, lat])
        .addTo(map);
      marker.on("dragend", () => {
        const p = marker.getLngLat();
        onPinRef.current(Number(p.lat.toFixed(6)), Number(p.lng.toFixed(6)));
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLngLat([lng, lat]);
    }
  }, [lat, lng]);

  // Fly to a newly chosen point (not on every tiny drag).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || lat === null || lng === null) return;
    const c = map.getCenter();
    const far = Math.abs(c.lat - lat) > 0.03 || Math.abs(c.lng - lng) > 0.03;
    if (far) map.flyTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 13), duration: 900 });
  }, [lat, lng]);

  return <div ref={containerRef} className="h-full w-full" aria-label="Map of Lagos" />;
}
