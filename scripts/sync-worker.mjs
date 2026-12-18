// Copy the MapLibre worker bundle into public/ so the map can load it as a static file
// in both dev (Turbopack) and production builds. Run after upgrading maplibre-gl.
// Usage: npm run sync:worker
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const src = path.join(root, "node_modules", "maplibre-gl", "dist", "maplibre-gl-worker.mjs");
const dest = path.join(root, "public", "maplibre-gl-worker.mjs");
fs.copyFileSync(src, dest);
console.log(`Copied ${path.relative(root, src)} -> ${path.relative(root, dest)}`);
