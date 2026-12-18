// src/random-stream.ts
var RandomStream = class {
  // uint32
  constructor(seed) {
    this.seed = seed >>> 0;
  }
  /**
   * Mutates the internal seed using LCG formula
   * seed = seed * 196314165 + 907633515 (mod 2^32)
   */
  mutateSeed() {
    this.seed = Math.imul(this.seed, 196314165) + 907633515 >>> 0;
  }
  /**
   * Returns a float in [0, 1) by interpreting top 23 bits of seed as IEEE 754 mantissa
   * Equivalent to: f32::from_bits(0x3F800000 | (seed >> 9)) - 1.0
   */
  getFraction() {
    this.mutateSeed();
    const bits = this.seed >>> 9 | 1065353216;
    const view = new DataView(new ArrayBuffer(4));
    view.setUint32(0, bits, false);
    return view.getFloat32(0, false) - 1;
  }
  /** Returns random float in [0, 1) */
  frand() {
    return this.getFraction();
  }
  /** Returns random float in [min, max) */
  frandRange(min, max) {
    return min + (max - min) * this.frand();
  }
  /** Returns random integer in [min, max) */
  irandRange(min, max) {
    return min + Math.floor(this.frand() * (max - min));
  }
  /** Returns random boolean */
  randBool() {
    return this.frand() < 0.5;
  }
  /** Get current seed (for debugging) */
  getSeed() {
    return this.seed;
  }
};

// src/game-types.ts
var ResourceDescriptor = /* @__PURE__ */ ((ResourceDescriptor2) => {
  ResourceDescriptor2["OreIron"] = "Desc_OreIron_C";
  ResourceDescriptor2["Coal"] = "Desc_Coal_C";
  ResourceDescriptor2["OreCopper"] = "Desc_OreCopper_C";
  ResourceDescriptor2["Stone"] = "Desc_Stone_C";
  ResourceDescriptor2["RawQuartz"] = "Desc_RawQuartz_C";
  ResourceDescriptor2["LiquidOil"] = "Desc_LiquidOil_C";
  ResourceDescriptor2["Water"] = "Desc_Water_C";
  ResourceDescriptor2["SAM"] = "Desc_SAM_C";
  ResourceDescriptor2["NitrogenGas"] = "Desc_NitrogenGas_C";
  ResourceDescriptor2["OreBauxite"] = "Desc_OreBauxite_C";
  ResourceDescriptor2["OreGold"] = "Desc_OreGold_C";
  ResourceDescriptor2["Sulfur"] = "Desc_Sulfur_C";
  ResourceDescriptor2["OreUranium"] = "Desc_OreUranium_C";
  return ResourceDescriptor2;
})(ResourceDescriptor || {});
var ResourceNames = {
  ["Desc_OreIron_C" /* OreIron */]: "Iron",
  ["Desc_Coal_C" /* Coal */]: "Coal",
  ["Desc_OreCopper_C" /* OreCopper */]: "Copper",
  ["Desc_Stone_C" /* Stone */]: "Limestone",
  ["Desc_RawQuartz_C" /* RawQuartz */]: "Quartz",
  ["Desc_LiquidOil_C" /* LiquidOil */]: "Crude Oil",
  ["Desc_Water_C" /* Water */]: "Water",
  ["Desc_SAM_C" /* SAM */]: "SAM",
  ["Desc_NitrogenGas_C" /* NitrogenGas */]: "Nitrogen Gas",
  ["Desc_OreBauxite_C" /* OreBauxite */]: "Bauxite",
  ["Desc_OreGold_C" /* OreGold */]: "Caterium",
  ["Desc_Sulfur_C" /* Sulfur */]: "Sulfur",
  ["Desc_OreUranium_C" /* OreUranium */]: "Uranium"
};
var ResourceTags = {
  ["Basic" /* Basic */]: [
    "Desc_OreIron_C" /* OreIron */,
    "Desc_Coal_C" /* Coal */,
    "Desc_OreCopper_C" /* OreCopper */,
    "Desc_Stone_C" /* Stone */
  ],
  ["Advanced" /* Advanced */]: [
    "Desc_RawQuartz_C" /* RawQuartz */,
    "Desc_SAM_C" /* SAM */,
    "Desc_OreBauxite_C" /* OreBauxite */,
    "Desc_OreGold_C" /* OreGold */,
    "Desc_Sulfur_C" /* Sulfur */,
    "Desc_OreUranium_C" /* OreUranium */
  ],
  ["FossilFuel" /* FossilFuel */]: [
    "Desc_Coal_C" /* Coal */,
    "Desc_LiquidOil_C" /* LiquidOil */,
    "Desc_Sulfur_C" /* Sulfur */
  ]
};

// src/randomization.ts
function shuffle(rng, array) {
  for (let i = 0; i < array.length - 1; i++) {
    const swapIndex = i + Math.floor(rng.frandRange(0, array.length - i));
    [array[i], array[swapIndex]] = [array[swapIndex], array[i]];
  }
}
function getPurityOverride(rng, purity, settings) {
  switch (settings) {
    case "unchanged" /* NoChange */:
      return null;
    case "all_pure" /* AllPure */:
      return 4 /* Pure */;
    case "all_normal" /* AllNormal */:
      return 2 /* Normal */;
    case "all_impure" /* AllImpure */:
      return 1 /* Impure */;
    case "all_random" /* AllRandom */:
      return [1 /* Impure */, 2 /* Normal */, 4 /* Pure */][rng.irandRange(0, 3)];
    case "increase" /* Increase */:
      if (purity === 1 /* Impure */) return 2 /* Normal */;
      if (purity === 2 /* Normal */ || purity === 4 /* Pure */)
        return 4 /* Pure */;
      return null;
    case "decrease" /* Decrease */:
      if (purity === 1 /* Impure */ || purity === 2 /* Normal */)
        return 1 /* Impure */;
      if (purity === 4 /* Pure */) return 2 /* Normal */;
      return null;
    default:
      return null;
  }
}
function modifyNodeDistribution(rng, nodePool, tag, multiplier) {
  if (multiplier < 1) {
    throw new Error("Cannot decrease node count (multiplier < 1.0)");
  }
  const matchingCount = nodePool.filter((n) => ResourceTags[tag].includes(n.resource)).length;
  const targetCount = Math.round(matchingCount * multiplier);
  const resourceOptions = ResourceTags[tag].slice().sort((a, b) => a.localeCompare(b));
  shuffle(rng, nodePool);
  const seenResources = /* @__PURE__ */ new Set();
  for (const node of nodePool) {
    if (matchingCount >= targetCount) break;
    if (ResourceTags[tag].includes(node.resource)) continue;
    if (seenResources.has(node.resource)) continue;
    seenResources.add(node.resource);
    node.resource = resourceOptions[rng.irandRange(0, resourceOptions.length)];
  }
}
function distributeThroughput(core, throughput) {
  core.satellites.forEach((s) => s.purity = 4 /* Pure */);
  let error = core.satellites.length * 4 /* Pure */ - throughput;
  if (error < 2) return;
  const convertCount = Math.min(Math.floor(error / 2), core.satellites.length);
  core.satellites.slice(0, convertCount).forEach((s) => s.purity = 2 /* Normal */);
  error += convertCount * (2 /* Normal */ - 4 /* Pure */);
  if (error < 1) return;
  core.satellites.slice(0, error).forEach((s) => s.purity = 1 /* Impure */);
}
function applyRandomizationSettings(world, seed, randomizationMode, puritySettings) {
  const rng = new RandomStream(seed);
  const result = {
    gameVersion: world.gameVersion,
    resourceNodes: world.resourceNodes.map((n) => ({ ...n })),
    geysers: world.geysers.map((g) => ({ ...g })),
    frackingCores: world.frackingCores.map((c) => ({
      ...c,
      satellites: c.satellites.map((s) => ({ ...s }))
    }))
  };
  result.resourceNodes.sort((a, b) => a.name.localeCompare(b.name));
  result.geysers.sort((a, b) => a.name.localeCompare(b.name));
  result.frackingCores.sort((a, b) => a.name.localeCompare(b.name));
  result.frackingCores.forEach(
    (c) => c.satellites.sort((a, b) => a.name.localeCompare(b.name))
  );
  if (randomizationMode === "none" /* None */) {
    for (const node of result.resourceNodes) {
      const newPurity = getPurityOverride(rng, node.purity, puritySettings);
      if (newPurity !== null) node.purity = newPurity;
    }
  } else {
    const nodePool = result.resourceNodes.map((n) => ({
      resource: n.resource,
      purity: n.purity,
      totalThroughput: 0
    })).sort((a, b) => a.resource.localeCompare(b.resource));
    switch (randomizationMode) {
      case "more_basic_nodes" /* BasicRich */:
        modifyNodeDistribution(rng, nodePool, "Basic" /* Basic */, 1.1);
        break;
      case "more_advanced_nodes" /* AdvancedRich */:
        modifyNodeDistribution(rng, nodePool, "Advanced" /* Advanced */, 3);
        break;
      case "more_fossil_fuels" /* FossilFuelRich */:
        modifyNodeDistribution(rng, nodePool, "FossilFuel" /* FossilFuel */, 2);
        break;
      case "random" /* Strict */:
        break;
    }
    for (const node of result.resourceNodes) {
      const poolIndex = rng.irandRange(0, nodePool.length);
      const nodeInfo = nodePool.splice(poolIndex, 1)[0];
      node.resource = nodeInfo.resource;
      const newPurity = getPurityOverride(rng, nodeInfo.purity, puritySettings);
      if (newPurity !== null) node.purity = newPurity;
    }
    const frackingPool = result.frackingCores.map((c) => ({
      resource: c.resource,
      purity: null,
      totalThroughput: c.satellites.reduce((sum, s) => sum + s.purity, 0)
    })).sort((a, b) => a.resource.localeCompare(b.resource));
    shuffle(rng, frackingPool);
    for (const core of result.frackingCores) {
      const poolIndex = rng.irandRange(0, frackingPool.length);
      const nodeInfo = frackingPool.splice(poolIndex, 1)[0];
      core.resource = nodeInfo.resource;
      distributeThroughput(core, nodeInfo.totalThroughput);
    }
  }
  if (puritySettings !== "unchanged" /* NoChange */) {
    const satellites = result.frackingCores.flatMap((c) => c.satellites);
    satellites.sort((a, b) => a.name.localeCompare(b.name));
    for (const sat of satellites) {
      const newPurity = getPurityOverride(rng, sat.purity, puritySettings);
      if (newPurity !== null) sat.purity = newPurity;
    }
  }
  return result;
}
function getExtractionRate(world, resource, globalFactor, minerFactor) {
  const nodeRate = resource === "Desc_LiquidOil_C" /* LiquidOil */ ? 120 : minerFactor * 60;
  const nodesTotal = nodeRate * world.resourceNodes.filter((n) => n.resource === resource).reduce((sum, n) => sum + (n.purity === 1 /* Impure */ ? 0.5 : n.purity === 2 /* Normal */ ? 1 : 2), 0);
  const frackingTotal = 60 * world.frackingCores.filter((c) => c.resource === resource).flatMap((c) => c.satellites).reduce((sum, s) => sum + (s.purity === 1 /* Impure */ ? 0.5 : s.purity === 2 /* Normal */ ? 1 : 2), 0);
  return globalFactor * (nodesTotal + frackingTotal);
}

// src/generator.ts
var MAP_BOUNDS = {
  minX: -324698.832031,
  maxX: 425301.832031,
  minY: -375e3,
  maxY: 375e3,
  width: 750000.664062,
  height: 75e4
};
var SatisfactorySeedGenerator = class {
  constructor(baseWorld) {
    this.baseWorld = baseWorld;
  }
  /**
   * Generate a world from a seed with given options
   */
  generate(options) {
    const {
      seed,
      randomizationMode = "random" /* Strict */,
      puritySettings = "unchanged" /* NoChange */,
      globalFactor = 1,
      minerFactor = 1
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
      stats
    };
  }
  /**
   * Generate multiple seeds for comparison/selection
   */
  generateBatch(seeds, options) {
    return seeds.map((seed) => this.generate({ ...options, seed }));
  }
  /**
   * Find seeds matching criteria (for seed finder functionality)
   */
  findSeeds(criteria, searchRange, options) {
    const results = [];
    for (let seed = searchRange.start; seed <= searchRange.end; seed++) {
      const result = this.generate({ ...options, seed });
      if (this.matchesCriteria(result, criteria)) {
        results.push(result);
      }
    }
    return results;
  }
  computeStats(world, globalFactor, minerFactor) {
    const resourceCounts = {};
    const allResources = Object.values(ResourceDescriptor);
    for (const resource of allResources) {
      resourceCounts[resource] = { impure: 0, normal: 0, pure: 0 };
    }
    for (const node of world.resourceNodes) {
      const key = ResourceNames[node.resource];
      const counts = resourceCounts[key];
      if (node.purity === 1 /* Impure */) counts.impure++;
      else if (node.purity === 2 /* Normal */) counts.normal++;
      else if (node.purity === 4 /* Pure */) counts.pure++;
    }
    const extractionRates = {};
    for (const resource of allResources) {
      extractionRates[resource] = getExtractionRate(world, resource, globalFactor, minerFactor);
    }
    return {
      resourceCounts,
      totalNodes: world.resourceNodes.length,
      totalGeysers: world.geysers.length,
      totalFrackingCores: world.frackingCores.length,
      extractionRates
    };
  }
  matchesCriteria(result, criteria) {
    if (criteria.requiredResources) {
      for (const [resource, minCount] of Object.entries(criteria.requiredResources)) {
        const counts = result.stats.resourceCounts[resource];
        const total = counts.impure + counts.normal + counts.pure;
        if (total < minCount) return false;
      }
    }
    if (criteria.requiredPurity) {
      for (const [resource, purity] of Object.entries(criteria.requiredPurity)) {
        const counts = result.stats.resourceCounts[resource];
        const purityKey = purity.toLowerCase();
        if (counts[purityKey] === 0) return false;
      }
    }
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
  static worldToMapCoords(x, y, mapWidth, mapHeight) {
    const normX = (x - MAP_BOUNDS.minX) / MAP_BOUNDS.width;
    const normY = (y - MAP_BOUNDS.minY) / MAP_BOUNDS.height;
    return {
      x: normX * mapWidth,
      y: (1 - normY) * mapHeight
      // Flip Y for screen coordinates
    };
  }
  /**
   * Get biome at world coordinates (from SCIM biome grid)
   */
  static getBiomeAt(x, y) {
    const biomeGrid = [
      ["", "", "Dune Desert", "Dune Desert", "Dune Desert", "Dune Desert", "Dune Desert", "Dune Desert", "Dune Desert", "Dune Desert", "Dune Desert", "Dune Desert", "Dune Desert"],
      ["", "", "Spire Coast", "Spire Coast", "Spire Coast", "Spire Coast", "Spire Coast", "Dune Desert", "Dune Desert", "Dune Desert", "Dune Desert", "Dune Desert", "Dune Desert"],
      ["", "", "Desert Canyons", "Spire Coast", "Spire Coast", "Spire Coast", "Spire Coast", "Spire Coast", "Dune Desert", "Dune Desert", "Dune Desert", "Dune Desert", "Dune Desert"],
      ["", "Rocky Desert", "Rocky Desert", "Rocky Desert", "Rocky Desert", "Rocky Desert", "Desert Canyons", "Spire Coast", "Spire Coast", "Spire Coast", "Spire Coast", "Dune Desert", "Dune Desert"],
      ["", "Rocky Desert", "Rocky Desert", "Rocky Desert", "Rocky Desert", "Rocky Desert", "Northern Forest", "Northern Forest", "Northern Forest", "Desert Canyons", "Desert Canyons", "Dune Desert", "Dune Desert"],
      ["", "Rocky Desert", "Rocky Desert", "Rocky Desert", "Rocky Desert", "Crater Lake", "Crater Lake", "Northern Forest", "Northern Forest", "Maze Canyon", "Desert Canyons", "Dune Desert", "Dune Desert"],
      ["", "Rocky Desert", "Rocky Desert", "Rocky Desert", "Rocky Desert", "Crater Lake", "Crater Lake", "Lake Forest", "Lake Forest", "Maze Canyon", "Titan Forest", "Titan Forest", "Swamp"],
      ["", "Red Jungle", "Red Jungle", "Red Jungle", "Red Jungle", "Red Bamboo Fields", "Red Bamboo Fields", "Titan Forest", "Titan Forest", "Titan Forest", "Swamp", "Swamp", ""],
      ["", "Islands", "Jungle Spires", "Western Dune Forest", "Red Jungle", "Red Bamboo Fields", "Red Bamboo Fields", "Eastern Dune Forest", "Titan Forest", "Eastern Dune Forest", "Swamp", "Swamp", ""],
      ["", "Islands", "Jungle Spires", "Jungle Spires", "Western Dune Forest", "Western Dune Forest", "Eastern Dune Forest", "Eastern Dune Forest", "Eastern Dune Forest", "Eastern Dune Forest", "Abyss Cliffs", "", ""],
      ["", "", "Jungle Spires", "Jungle Spires", "Snaketree Forest", "Snaketree Forest", "Grass Fields", "Southern Forest", "Blue Crater", "Blue Crater", "Abyss Cliffs", "", ""],
      ["", "", "", "Grass Fields", "Grass Fields", "Grass Fields", "Southern Forest", "Southern Forest", "Blue Crater", "Blue Crater", "Abyss Cliffs", "", ""],
      ["", "Paradise Island", "Paradise Island", "Paradise Island", "Grass Fields", "Grass Fields", "Grass Fields", "", "Blue Crater", "Blue Crater", "", "", ""]
    ];
    const biomeX = Math.round((x - MAP_BOUNDS.minX - 67800 * 2) / 100 / 512);
    const biomeY = Math.round((-y - MAP_BOUNDS.minY - 67800 * 2) / 100 / 512);
    if (biomeY >= 0 && biomeY < biomeGrid.length && biomeX >= 0 && biomeX < biomeGrid[0].length) {
      return biomeGrid[biomeY][biomeX] || "Unknown";
    }
    return "Ocean/Void";
  }
};
export {
  MAP_BOUNDS,
  SatisfactorySeedGenerator
};
