import gridData from "../../data/water-grid.json";

export interface WaterGrid {
  meta: {
    generated: string;
    bbox: { latMin: number; latMax: number; lngMin: number; lngMax: number };
    cell_deg: number;
    rows: number;
    cols: number;
    [k: string]: unknown;
  };
  /** row-major, row 0 = south; each entry [waterDistM (2001 = none within 2 km), buildingsWithin300m (-1 = unknown)] */
  cells: [number, number][];
}

const grid = gridData as unknown as WaterGrid;

export interface GridCell {
  row: number;
  col: number;
  lat: number;
  lng: number;
  water_dist_m: number;
  buildings_300m: number;
}

export function hasGridData(): boolean {
  return Array.isArray(grid.cells) && grid.cells.length === grid.meta.rows * grid.meta.cols;
}

/** Nearest grid cell centre to (lat, lng); null if outside the precomputed box. */
export function lookupCell(lat: number, lng: number): GridCell | null {
  if (!hasGridData()) return null;
  const { bbox, cell_deg, rows, cols } = grid.meta;
  if (lat < bbox.latMin || lat >= bbox.latMax || lng < bbox.lngMin || lng >= bbox.lngMax) return null;
  const r = Math.floor((lat - bbox.latMin) / cell_deg);
  const c = Math.floor((lng - bbox.lngMin) / cell_deg);
  if (r < 0 || r >= rows || c < 0 || c >= cols) return null;
  const cell = grid.cells[r * cols + c];
  if (!cell) return null;
  return {
    row: r,
    col: c,
    lat: bbox.latMin + (r + 0.5) * cell_deg,
    lng: bbox.lngMin + (c + 0.5) * cell_deg,
    water_dist_m: cell[0],
    buildings_300m: cell[1],
  };
}
