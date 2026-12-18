/**
 * Main Satisfactory Seed Generator
 * High-level API for generating world maps from seeds
 */

import { RandomStream } from './random-stream.js';
import { applyRandomizationSettings, getExtractionRate } from './randomization.js';
import {
  World,
  ResourceDescriptor,
  ResourcePurity,
  NodeRandomizationMode,
  NodePuritySettings,
  ResourceNode,
  GeyserNode,
  FrackingCore,
  Vector3,
  ResourceNames,
  PurityNames,
} from './game-types.js';

export interface GeneratorOptions {
  seed: number;
  randomizationMode?: NodeRandomizationMode;
  puritySettings?: NodePuritySettings;
  globalFactor?: number;
  minerFactor?: number;
}

export interface GenerationResult {
  world: World;
  seed: number;
  options: GeneratorOptions;
  stats: GenerationStats;
}

export interface GenerationStats {
  resourceCounts: Record<string, { impure: number; normal: number; pure: number }>;
  totalNodes: number;
  totalGeysers: number;
  totalFrackingCores: number;
  extractionRates: Record<string, number>;
}

export interface MapBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
}

// Known map bounds from Satisfactory (from SCIM)
export const MAP_BOUNDS: MapBounds = {
  minX: -324698.832031,
  maxX: 425301.832031,
  minY: -375000,
  maxY: 375000,
  width: 750000.664062,
  height: 750000,
};

export class SatisfactorySeedGenerator {
  private baseWorld: World;

  constructor(baseWorld: World) {
    this.baseWorld = baseWorld;
  }

  /**
   * Generate a world from a seed with given options
   */
  generate(options: GeneratorOptions): GenerationResult {
    const {
      seed,
      randomizationMode = NodeRandomizationMode.Strict,
      puritySettings = NodePuritySettings.NoChange,
      globalFactor = 1.0,
      minerFactor = 1.0,
    } = options;

    const world = applyRandomizationSettings(
      this.baseWorld,
      seed,
      randomizationMode,
      puritySettings
    );

    const stats = this.computeStats(world, globalFactor, minerFactor);

    return {
      world,
      seed,
      options: { seed, randomizationMode, puritySettings, globalFactor, minerFactor },
      stats,
    };
  }

  /**
   * Generate multiple seeds for comparison/selection
   */
  generateBatch(seeds: number[], options: Omit<GeneratorOptions, 'seed'>): GenerationResult[] {
    return seeds.map((seed) => this.generate({ ...options, seed }));
  }

  /**
   * Find seeds matching criteria (for seed finder functionality)
   */
  findSeeds(
    criteria: SeedCriteria,
    searchRange: { start: number; end: number },
    options: Omit<GeneratorOptions, 'seed'>
  ): GenerationResult[] {
    const results: GenerationResult[] = [];

    for (let seed = searchRange.start; seed <= searchRange.end; seed++) {
      const result = this.generate({ ...options, seed });
      if (this.matchesCriteria(result, criteria)) {
        results.push(result);
      }
    }

    return results;
  }

  private computeStats(
    world: World,
    globalFactor: number,
    minerFactor: number
  ): GenerationStats {
    const resourceCounts: GenerationStats['resourceCounts'] = {};
    const allResources = Object.values(ResourceDescriptor);

    for (const resource of allResources) {
      resourceCounts[resource] = { impure: 0, normal: 0, pure: 0 };
    }

    for (const node of world.resourceNodes) {
      const key = node.resource; // internal name e.g. Desc_OreIron_C
      const counts = resourceCounts[key];
      if (!counts) continue;
      if (node.purity === ResourcePurity.Impure) counts.impure++;
      else if (node.purity === ResourcePurity.Normal) counts.normal++;
      else if (node.purity === ResourcePurity.Pure) counts.pure++;
    }

    const extractionRates: Record<string, number> = {};
    for (const resource of allResources) {
      extractionRates[resource] = getExtractionRate(world, resource, globalFactor, minerFactor);
    }

    return {
      resourceCounts,
      totalNodes: world.resourceNodes.length,
      totalGeysers: world.geysers.length,
      totalFrackingCores: world.frackingCores.length,
      extractionRates,
    };
  }

  private matchesCriteria(result: GenerationResult, criteria: SeedCriteria): boolean {
    // Check resource counts
    if (criteria.requiredResources) {
      for (const [resource, minCount] of Object.entries(criteria.requiredResources)) {
        const counts = result.stats.resourceCounts[resource];
        const total = counts.impure + counts.normal + counts.pure;
        if (total < minCount) return false;
      }
    }

    // Check purity requirements
    if (criteria.requiredPurity) {
      for (const [resource, purity] of Object.entries(criteria.requiredPurity)) {
        const counts = result.stats.resourceCounts[resource];
        const purityKey = purity.toLowerCase() as 'impure' | 'normal' | 'pure';
        if (counts[purityKey] === 0) return false;
      }
    }

    // Check extraction rate thresholds
    if (criteria.minExtractionRate) {
      for (const [resource, minRate] of Object.entries(criteria.minExtractionRate)) {
        if (result.stats.extractionRates[resource] < minRate) return false;
      }
    }

    return true;
  }

  /**
   * Convert world coordinates to map pixel coordinates
   */
  static worldToMapCoords(x: number, y: number, mapWidth: number, mapHeight: number): { x: number; y: number } {
    const normX = (x - MAP_BOUNDS.minX) / MAP_BOUNDS.width;
    const normY = (y - MAP_BOUNDS.minY) / MAP_BOUNDS.height;
    return {
      x: normX * mapWidth,
      y: normY * mapHeight,
    };
  }

  /**
   * Get biome at world coordinates (from SCIM biome grid)
   */
  static getBiomeAt(x: number, y: number): string {
    // Biome grid from SCIM (13x13, each cell = 512 units after offset)
    const biomeGrid: string[][] = [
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

    // Convert world coords to biome grid coords (matching SCIM logic)
    const biomeX = Math.round(((x - MAP_BOUNDS.minX - 67800 * 2) / 100) / 512);
    const biomeY = Math.round(((-y - MAP_BOUNDS.minY - 67800 * 2) / 100) / 512);

    if (biomeY >= 0 && biomeY < biomeGrid.length && biomeX >= 0 && biomeX < biomeGrid[0].length) {
      return biomeGrid[biomeY][biomeX] || 'Unknown';
    }
    return 'Ocean/Void';
  }
}

export interface SeedCriteria {
  requiredResources?: Record<string, number>; // resource -> min count
  requiredPurity?: Record<string, string>;    // resource -> 'impure'|'normal'|'pure'
  minExtractionRate?: Record<string, number>; // resource -> min rate
}