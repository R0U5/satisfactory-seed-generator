/**
 * Core randomization algorithm - exact port from Konsl's randomization.rs
 * Handles node distribution, purity overrides, fracking core assignment
 */

import { RandomStream } from './random-stream.js';
import {
  ResourceDescriptor,
  ResourcePurity,
  GameplayTag,
  NodeRandomizationMode,
  NodePuritySettings,
  ResourceNode,
  GeyserNode,
  FrackingCore,
  FrackingSatellite,
  World,
  ResourceNodeInfo,
  ResourceTags,
} from './game-types.js';

const RESOURCE_ORDER: ResourceDescriptor[] = [
  'Desc_OreIron_C',
  'Desc_Coal_C',
  'Desc_OreCopper_C',
  'Desc_Stone_C',
  'Desc_RawQuartz_C',
  'Desc_LiquidOil_C',
  'Desc_Water_C',
  'Desc_SAM_C',
  'Desc_NitrogenGas_C',
  'Desc_OreBauxite_C',
  'Desc_OreGold_C',
  'Desc_Sulfur_C',
  'Desc_OreUranium_C',
] as ResourceDescriptor[];

/**
 * Rust `Ord` on ResourceNodeInfo:
 *   compare internal_name (string) -> purity (Option<ResourcePurity>) -> throughput
 * Option order: None < Some(_); and purity is an enum in declaration order
 * Impure(1) < Normal(2) < Pure(4)
 */
function compareNodeInfo(a: ResourceNodeInfo, b: ResourceNodeInfo): number {
  if (a.resource !== b.resource) {
    return RESOURCE_ORDER.indexOf(a.resource) - RESOURCE_ORDER.indexOf(b.resource);
  }
  if (a.purity !== b.purity) {
    if (a.purity === null) return -1;
    if (b.purity === null) return 1;
    return a.purity - b.purity;
  }
  return a.totalThroughput - b.totalThroughput;
}

/**
 * Fisher-Yates shuffle using the game's RNG
 */
function shuffle<T>(rng: RandomStream, array: T[]): void {
  for (let i = 0; i < array.length - 1; i++) {
    const swapIndex = i + Math.floor(rng.frandRange(0, array.length - i));
    [array[i], array[swapIndex]] = [array[swapIndex], array[i]];
  }
}

/**
 * Get purity override based on settings
 * Returns new purity or null if no change
 */
function getPurityOverride(
  rng: RandomStream,
  purity: ResourcePurity | null,
  settings: NodePuritySettings
): ResourcePurity | null {
  switch (settings) {
    case NodePuritySettings.NoChange:
      return null;
    case NodePuritySettings.AllPure:
      return ResourcePurity.Pure;
    case NodePuritySettings.AllNormal:
      return ResourcePurity.Normal;
    case NodePuritySettings.AllImpure:
      return ResourcePurity.Impure;
    case NodePuritySettings.AllRandom:
      return [ResourcePurity.Impure, ResourcePurity.Normal, ResourcePurity.Pure][
        rng.irandRange(0, 3)
      ];
    case NodePuritySettings.Increase:
      if (purity === ResourcePurity.Impure) return ResourcePurity.Normal;
      if (purity === ResourcePurity.Normal || purity === ResourcePurity.Pure)
        return ResourcePurity.Pure;
      return null;
    case NodePuritySettings.Decrease:
      if (purity === ResourcePurity.Impure || purity === ResourcePurity.Normal)
        return ResourcePurity.Impure;
      if (purity === ResourcePurity.Pure) return ResourcePurity.Normal;
      return null;
    default:
      return null;
  }
}

/**
 * Modify node distribution to favor certain resource types
 * multiplier >= 1.0 (cannot decrease node count)
 */
function modifyNodeDistribution(
  rng: RandomStream,
  nodePool: ResourceNodeInfo[],
  tag: GameplayTag,
  multiplier: number
): void {
  if (multiplier < 1.0) {
    throw new Error('Cannot decrease node count (multiplier < 1.0)');
  }

  let matchingCount = nodePool.filter((n) => ResourceTags[tag].includes(n.resource)).length;
  const targetCount = Math.round(matchingCount * multiplier);

  const resourceOptions = ResourceTags[tag].slice().sort((a, b) => a.localeCompare(b));
  shuffle(rng, nodePool);

  const seenResources = new Set<ResourceDescriptor>();
  for (const node of nodePool) {
    if (matchingCount >= targetCount) break;
    if (ResourceTags[tag].includes(node.resource)) continue;
    if (seenResources.has(node.resource)) continue;

    seenResources.add(node.resource);
    node.resource = resourceOptions[rng.irandRange(0, resourceOptions.length)];
    matchingCount += 1;
  }
}

/**
 * Distribute throughput among fracking satellites by adjusting purity
 */
function distributeThroughput(core: FrackingCore, throughput: number): void {
  // Start with all pure
  core.satellites.forEach((s) => (s.purity = ResourcePurity.Pure));

  let error = core.satellites.length * ResourcePurity.Pure - throughput;
  if (error < 2) return;

  // Convert some to normal (each conversion reduces by 2)
  const convertCount = Math.min(Math.floor(error / 2), core.satellites.length);
  core.satellites.slice(0, convertCount).forEach((s) => (s.purity = ResourcePurity.Normal));
  error += convertCount * (ResourcePurity.Normal - ResourcePurity.Pure);

  if (error < 1) return;

  // Convert remaining to impure (each reduces by 1)
  core.satellites.slice(0, error).forEach((s) => (s.purity = ResourcePurity.Impure));
}

/**
 * Main entry point: apply randomization settings to a world
 * This is the exact algorithm from Konsl's apply_randomization_settings
 */
export function applyRandomizationSettings(
  world: World,
  seed: number,
  randomizationMode: NodeRandomizationMode,
  puritySettings: NodePuritySettings
): World {
  const rng = new RandomStream(seed);

  // Create deep copy to avoid mutating original
  const result: World = {
    gameVersion: world.gameVersion,
    resourceNodes: world.resourceNodes.map((n) => ({ ...n })),
    geysers: world.geysers.map((g) => ({ ...g })),
    frackingCores: world.frackingCores.map((c) => ({
      ...c,
      satellites: c.satellites.map((s) => ({ ...s })),
    })),
    spawnPoints: world.spawnPoints ? [...world.spawnPoints] : [],
  };

  // Sort for deterministic ordering before randomization
  result.resourceNodes.sort((a, b) => a.name.localeCompare(b.name));
  result.geysers.sort((a, b) => a.name.localeCompare(b.name));
  result.frackingCores.sort((a, b) => a.name.localeCompare(b.name));
  result.frackingCores.forEach((c) =>
    c.satellites.sort((a, b) => a.name.localeCompare(b.name))
  );

  if (randomizationMode === NodeRandomizationMode.None) {
    // Only apply purity overrides to existing nodes
    for (const node of result.resourceNodes) {
      const newPurity = getPurityOverride(rng, node.purity, puritySettings);
      if (newPurity !== null) node.purity = newPurity;
    }
  } else {
    // Build node pool from current world
    const nodePool: ResourceNodeInfo[] = result.resourceNodes
      .map((n): ResourceNodeInfo => ({
        resource: n.resource,
        purity: n.purity,
        totalThroughput: 0,
      }))
      .sort(compareNodeInfo);

    // Apply mode-specific distribution changes
    switch (randomizationMode) {
      case NodeRandomizationMode.BasicRich:
        modifyNodeDistribution(rng, nodePool, GameplayTag.Basic, 1.1);
        break;
      case NodeRandomizationMode.AdvancedRich:
        modifyNodeDistribution(rng, nodePool, GameplayTag.Advanced, 3.0);
        break;
      case NodeRandomizationMode.FossilFuelRich:
        modifyNodeDistribution(rng, nodePool, GameplayTag.FossilFuel, 2.0);
        break;
      case NodeRandomizationMode.Strict:
        // No distribution changes, just full randomization
        break;
    }

    // Randomly assign each node a resource from the pool
    for (const node of result.resourceNodes) {
      const poolIndex = rng.irandRange(0, nodePool.length);
      const nodeInfo = nodePool.splice(poolIndex, 1)[0];

      node.resource = nodeInfo.resource;
      const newPurity = getPurityOverride(rng, nodeInfo.purity, puritySettings);
      if (newPurity !== null) node.purity = newPurity;
    }

    // Handle fracking cores
    const frackingPool: ResourceNodeInfo[] = result.frackingCores
      .map((c): ResourceNodeInfo => ({
        resource: c.resource,
        purity: null,
        totalThroughput: c.satellites.reduce((sum, s) => sum + s.purity, 0),
      }))
      .sort(compareNodeInfo);

    shuffle(rng, frackingPool);

    for (const core of result.frackingCores) {
      const poolIndex = rng.irandRange(0, frackingPool.length);
      const nodeInfo = frackingPool.splice(poolIndex, 1)[0];

      core.resource = nodeInfo.resource;
      distributeThroughput(core, nodeInfo.totalThroughput);
    }
  }

  // Apply purity settings to fracking satellites
  if (puritySettings !== NodePuritySettings.NoChange) {
    const satellites = result.frackingCores.flatMap((c) => c.satellites);
    satellites.sort((a, b) => a.name.localeCompare(b.name));

    for (const sat of satellites) {
      const newPurity = getPurityOverride(rng, sat.purity, puritySettings);
      if (newPurity !== null) sat.purity = newPurity;
    }
  }

  return result;
}

/**
 * Calculate total extraction rate for a resource
 */
export function getExtractionRate(
  world: World,
  resource: ResourceDescriptor,
  globalFactor: number,
  minerFactor: number
): number {
  const nodeRate = resource === ResourceDescriptor.LiquidOil ? 120.0 : minerFactor * 60.0;

  const nodesTotal = nodeRate *
    world.resourceNodes
      .filter((n) => n.resource === resource)
      .reduce((sum, n) => sum + (n.purity === ResourcePurity.Impure ? 0.5 : n.purity === ResourcePurity.Normal ? 1.0 : 2.0), 0);

  const frackingTotal = 60.0 *
    world.frackingCores
      .filter((c) => c.resource === resource)
      .flatMap((c) => c.satellites)
      .reduce((sum, s) => sum + (s.purity === ResourcePurity.Impure ? 0.5 : s.purity === ResourcePurity.Normal ? 1.0 : 2.0), 0);

  return globalFactor * (nodesTotal + frackingTotal);
}
