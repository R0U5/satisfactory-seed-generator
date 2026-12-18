/**
 * Demo world data - placeholder until extracted from game
 * Real data comes from extracting GameLevel01/Persistent_Level.umap
 * via Konsl's scripts/extract.cs (CUE4Parse)
 *
 * This creates a synthetic grid of nodes for testing the algorithm.
 */
import {
  World,
  ResourceDescriptor,
  ResourcePurity,
  ResourceNode,
  GeyserNode,
  FrackingCore,
} from './game-types.js';

export function createDemoWorld(): World {
  const nodes: ResourceNode[] = [];
  const geysers: GeyserNode[] = [];
  const frackingCores: FrackingCore[] = [];

  // Generate a deterministic grid of ~400 nodes across the map
  const resources = Object.values(ResourceDescriptor);
  const purities = [ResourcePurity.Impure, ResourcePurity.Normal, ResourcePurity.Pure];
  let idx = 0;

  for (let gx = 0; gx < 20; gx++) {
    for (let gy = 0; gy < 20; gy++) {
      const resource = resources[(gx * 20 + gy) % resources.length];
      const purity = purities[(gx + gy) % 3];
      const x = -300000 + gx * 35000;
      const y = -350000 + gy * 35000;
      nodes.push({
        name: `Node_${idx++}`,
        location: [x, y, 0],
        resource,
        purity,
      });
    }
  }

  // A few geysers
  for (let i = 0; i < 10; i++) {
    geysers.push({
      name: `Geyser_${i}`,
      location: [-200000 + i * 40000, -100000 + i * 20000, 0],
      purity: ResourcePurity.Normal,
    });
  }

  // A few fracking cores with satellites
  for (let i = 0; i < 5; i++) {
    frackingCores.push({
      name: `FrackingCore_${i}`,
      location: [-150000 + i * 50000, 150000, 0],
      resource: ResourceDescriptor.LiquidOil,
      satellites: Array.from({ length: 3 }, (_, j) => ({
        name: `FrackingSat_${i}_${j}`,
        location: [-150000 + i * 50000 + (j - 1) * 3000, 150000, 0],
        purity: ResourcePurity.Normal,
      })),
    });
  }

  return {
    gameVersion: 'demo',
    resourceNodes: nodes,
    geysers,
    frackingCores,
    spawnPoints: [],
  };
}