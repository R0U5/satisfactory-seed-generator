/**
 * Basic topographical map: biome region grid + elevation shading
 *
 * Pieced together from:
 * - SCIM's biome lookup grid (13x13, biome cell = 512 units on a 100-unit grid)
 * - Node elevation (Z) values interpolated across the map
 */

import { MAP_BOUNDS } from './generator.js';
import { World } from './game-types.js';

/** Biome grid rows (13x13) from SCIM (index [y][x]) */
export const BIOME_GRID: string[][] = [
  ['', '', 'Dune Desert', 'Dune Desert', 'Dune Desert', 'Dune Desert', 'Dune Desert', 'Dune Desert', 'Dune Desert', 'Dune Desert', 'Dune Desert', 'Dune Desert', 'Dune Desert'],
  ['', '', 'Spire Coast', 'Spire Coast', 'Spire Coast', 'Spire Coast', 'Spire Coast', 'Dune Desert', 'Dune Desert', 'Dune Desert', 'Dune Desert', 'Dune Desert', 'Dune Desert'],
  ['', '', 'Desert Canyons', 'Spire Coast', 'Spire Coast', 'Spire Coast', 'Spire Coast', 'Spire Coast', 'Dune Desert', 'Dune Desert', 'Dune Desert', 'Dune Desert', 'Dune Desert'],
  ['', 'Rocky Desert', 'Rocky Desert', 'Rocky Desert', 'Rocky Desert', 'Rocky Desert', 'Desert Canyons', 'Spire Coast', 'Spire Coast', 'Spire Coast', 'Spire Coast', 'Dune Desert', 'Dune Desert'],
  ['', 'Rocky Desert', 'Rocky Desert', 'Rocky Desert', 'Rocky Desert', 'Rocky Desert', 'Northern Forest', 'Northern Forest', 'Northern Forest', 'Desert Canyons', 'Desert Canyons', 'Dune Desert', 'Dune Desert'],
  ['', 'Rocky Desert', 'Rocky Desert', 'Rocky Desert', 'Rocky Desert', 'Crater Lake', 'Crater Lake', 'Northern Forest', 'Northern Forest', 'Maze Canyon', 'Desert Canyons', 'Dune Desert', 'Dune Desert'],
  ['', 'Rocky Desert', 'Rocky Desert', 'Rocky Desert', 'Rocky Desert', 'Crater Lake', 'Crater Lake', 'Lake Forest', 'Lake Forest', 'Maze Canyon', 'Titan Forest', 'Titan Forest', 'Swamp'],
  ['', 'Red Jungle', 'Red Jungle', 'Red Jungle', 'Red Jungle', 'Red Bamboo Fields', 'Red Bamboo Fields', 'Titan Forest', 'Titan Forest', 'Titan Forest', 'Swamp', 'Swamp', ''],
  ['', 'Islands', 'Jungle Spires', 'Western Dune Forest', 'Red Jungle', 'Red Bamboo Fields', 'Red Bamboo Fields', 'Eastern Dune Forest', 'Titan Forest', 'Eastern Dune Forest', 'Swamp', 'Swamp', ''],
  ['', 'Islands', 'Jungle Spires', 'Jungle Spires', 'Western Dune Forest', 'Western Dune Forest', 'Eastern Dune Forest', 'Eastern Dune Forest', 'Eastern Dune Forest', 'Eastern Dune Forest', 'Abyss Cliffs', '', ''],
  ['', '', 'Jungle Spires', 'Jungle Spires', 'Snaketree Forest', 'Snaketree Forest', 'Grass Fields', 'Southern Forest', 'Blue Crater', 'Blue Crater', 'Abyss Cliffs', '', ''],
  ['', '', '', 'Grass Fields', 'Grass Fields', 'Grass Fields', 'Southern Forest', 'Southern Forest', 'Blue Crater', 'Blue Crater', 'Abyss Cliffs', '', ''],
  ['', 'Paradise Island', 'Paradise Island', 'Paradise Island', 'Grass Fields', 'Grass Fields', 'Grass Fields', '', 'Blue Crater', 'Blue Crater', '', '', ''],
];

/** Biome base colors (topographic tint) */
export const BIOME_COLORS: Record<string, string> = {
  'Rocky Desert': '#8a7a5c',
  'Desert Canyons': '#a07848',
  'Dune Desert': '#c9a45c',
  'Spire Coast': '#5a8a8a',
  'Crater Lake': '#4a6a8a',
  'Northern Forest': '#3a6a3a',
  'Lake Forest': '#2a5a4a',
  'Maze Canyon': '#7a6040',
  'Titan Forest': '#2d5a2d',
  'Swamp': '#3a4a2a',
  'Red Jungle': '#7a3a2a',
  'Red Bamboo Fields': '#8a5a2a',
  'Islands': '#3a6a7a',
  'Jungle Spires': '#2f6a3f',
  'Western Dune Forest': '#6a6a3a',
  'Eastern Dune Forest': '#5a5a3a',
  'Snaketree Forest': '#3d6a4d',
  'Grass Fields': '#5a7a3a',
  'Southern Forest': '#3a6a4a',
  'Paradise Island': '#4a8a6a',
  'Blue Crater': '#3a5a7a',
  'Abyss Cliffs': '#4a4a6a',
};

const GRID_OFFSET = 67800 * 2; // from SCIM biome coordinate math
const CELL = 512; // units per biome cell (in 100-unit space -> 51200 world units)

/** world coord -> biome cell index */
export function biomeCellAt(x: number, y: number): { bx: number; by: number } {
  const bx = Math.round(((x - MAP_BOUNDS.minX - GRID_OFFSET) / 100) / CELL);
  const by = Math.round(((-y - MAP_BOUNDS.minY - GRID_OFFSET) / 100) / CELL);
  return { bx, by };
}

/** biome name at world coords */
export function biomeAt(x: number, y: number): string {
  const { bx, by } = biomeCellAt(x, y);
  if (by >= 0 && by < BIOME_GRID.length && bx >= 0 && bx < BIOME_GRID[0].length) {
    return BIOME_GRID[by][bx] || '';
  }
  return '';
}

/** world coord -> biome-cell center world coord (for drawing filled cells) */
export function biomeCellCenter(bx: number, by: number): { x: number; y: number } {
  // inverse of biomeCellAt: bx = ((x - minX - OFF)/100)/CELL
  const x = (bx * CELL + GRID_OFFSET) * 100 + MAP_BOUNDS.minX;
  const y = -((by * CELL + GRID_OFFSET) * 100 + MAP_BOUNDS.minY);
  return { x, y };
}

export const BIOME_CELL_WORLD_SIZE = CELL * 100; // 51200 world units per cell

/** Elevation sampling points from world nodes */
export interface ElevPoint {
  x: number;
  y: number;
  z: number;
}

export function buildElevationPoints(world: World): ElevPoint[] {
  return world.resourceNodes.map((n) => ({ x: n.location[0], y: n.location[1], z: n.location[2] }));
}

/**
 * Inverse-distance-weighted elevation estimate at world coords.
 * Uses nearest 8 points for speed.
 */
export function elevationAt(points: ElevPoint[], x: number, y: number): number {
  if (points.length === 0) return 0;
  // nearest by distance (simple scan; 459 points is fine)
  const dists = points.map((p) => {
    const dx = p.x - x;
    const dy = p.y - y;
    return { d2: dx * dx + dy * dy, z: p.z };
  });
  dists.sort((a, b) => a.d2 - b.d2);
  const nearest = dists.slice(0, 8);
  let num = 0;
  let den = 0;
  for (const n of nearest) {
    const w = 1 / (n.d2 + 1);
    num += w * n.z;
    den += w;
  }
  return num / den;
}

/** Map elevation Z to a shaded color (low=dark blue-green, high=bright) */
export function elevationToColor(z: number, minZ: number, maxZ: number): string {
  const t = Math.max(0, Math.min(1, (z - minZ) / (maxZ - minZ || 1)));
  // dark teal -> green -> tan -> white
  const stops: [number, [number, number, number]][] = [
    [0.0, [24, 48, 64]],
    [0.25, [40, 90, 70]],
    [0.5, [110, 120, 60]],
    [0.75, [170, 140, 80]],
    [1.0, [240, 230, 200]],
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i];
    const [t1, c1] = stops[i + 1];
    if (t <= t1) {
      const f = (t - t0) / (t1 - t0 || 1);
      const r = Math.round(c0[0] + (c1[0] - c0[0]) * f);
      const g = Math.round(c0[1] + (c1[1] - c0[1]) * f);
      const b = Math.round(c0[2] + (c1[2] - c0[2]) * f);
      return `rgb(${r},${g},${b})`;
    }
  }
  return 'rgb(240,230,200)';
}

/** Real Satisfactory terrain map image (official biome map, 1024x1024) */
export interface TerrainImage {
  image: HTMLImageElement;
  loaded: boolean;
}

let terrainImageCache: TerrainImage | null = null;

/**
 * Load the real Satisfactory world map image.
 * Returns a cached handle; check `.loaded` before drawing.
 */
export function loadTerrainImage(onLoad?: () => void): TerrainImage {
  if (terrainImageCache) return terrainImageCache;
  const img = new Image();
  const handle: TerrainImage = { image: img, loaded: false };
  img.onload = () => {
    handle.loaded = true;
    if (onLoad) onLoad();
  };
  img.src = 'src/resources/terrain-map.jpg';
  terrainImageCache = handle;
  return handle;
}