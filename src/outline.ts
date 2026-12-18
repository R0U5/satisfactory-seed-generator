/**
 * World outline (map silhouette) data
 *
 * Extracted from Konsl's web WASM bundle: 42 polylines, 2591 points,
 * normalized 0..1 coords. Same data Konsl draws as "World Outline".
 *
 * Konsl maps normalized coords into WORLD_REGION:
 *   x: -324698.16 .. 425301.8
 *   y: -375000 .. 375000
 */
import outlineJson from './resources/world-outline.json' with { type: 'json' };
import { MAP_BOUNDS } from './generator.js';

// Region used for the outline normalization (from Konsl's outline.rs)
export const OUTLINE_REGION = {
  minX: -324698.16,
  maxX: 425301.8,
  minY: -375000,
  maxY: 375000,
};

export type Polyline = [number, number][];

let cachedOutline: Polyline[] | null = null;

/** Returns outline polylines in normalized 0..1 coords */
export function getNormalizedOutline(): Polyline[] {
  if (!cachedOutline) {
    cachedOutline = outlineJson as Polyline[];
  }
  return cachedOutline;
}

/** Returns outline polylines in world coordinates */
export function getWorldOutline(): Polyline[] {
  const norm = getNormalizedOutline();
  return norm.map((line) =>
    line.map(([nx, ny]): [number, number] => [
      OUTLINE_REGION.minX + nx * (OUTLINE_REGION.maxX - OUTLINE_REGION.minX),
      OUTLINE_REGION.minY + ny * (OUTLINE_REGION.maxY - OUTLINE_REGION.minY),
    ])
  );
}

/** Returns outline polylines in screen (canvas) pixel coordinates */
export function getScreenOutline(
  toScreen: (wx: number, wy: number) => { x: number; y: number }
): { x: number; y: number }[][] {
  return getWorldOutline().map((line) => line.map(([wx, wy]) => toScreen(wx, wy)));
}