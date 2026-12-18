/**
 * Load the real default world data extracted from Satisfactory 1.2.0
 * Source: Konsl's satisfactory-world-generator release binary (embedded default-world.json)
 * 459 resource nodes, 31 geysers, 17 fracking cores
 *
 * Note: the JSON uses "RP_Inpure" (game's typo) for Impure purity.
 */

import worldJson from './resources/default-world.json' with { type: 'json' };
import {
  World,
  ResourceDescriptor,
  ResourcePurity,
  ResourceNode,
  GeyserNode,
  FrackingCore,
  FrackingSatellite,
  SpawnPoint,
} from './game-types.js';

function parsePurity(raw: string): ResourcePurity {
  switch (raw) {
    case 'RP_Inpure':
      return ResourcePurity.Impure;
    case 'RP_Normal':
      return ResourcePurity.Normal;
    case 'RP_Pure':
      return ResourcePurity.Pure;
    default:
      throw new Error(`Unknown purity: ${raw}`);
  }
}

function parseNode(raw: any): ResourceNode {
  return {
    name: raw.name,
    location: raw.location as [number, number, number],
    resource: raw.resource as ResourceDescriptor,
    purity: parsePurity(raw.purity),
  };
}

function parseGeyser(raw: any): GeyserNode {
  return {
    name: raw.name,
    location: raw.location as [number, number, number],
    purity: parsePurity(raw.purity),
  };
}

function parseCore(raw: any): FrackingCore {
  return {
    name: raw.name,
    location: raw.location as [number, number, number],
    resource: raw.resource as ResourceDescriptor,
    satellites: raw.satellites.map((s: any): FrackingSatellite => ({
      name: s.name,
      location: s.location as [number, number, number],
      purity: parsePurity(s.purity),
    })),
  };
}

export function loadDefaultWorld(): World {
  const raw = worldJson as any;
  const world: World = {
    gameVersion: raw.gameVersion,
    resourceNodes: raw.resourceNodes.map(parseNode),
    geysers: raw.geysers.map(parseGeyser),
    frackingCores: raw.frackingCores.map(parseCore),
    spawnPoints: [
      { name: 'Starting Location (Grass Fields)', location: [-60000, -165000, 0] },
    ],
  };
  return world;
}