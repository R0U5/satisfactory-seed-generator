/**
 * Game types ported from Konsl's game.rs
 * Resource descriptors, purities, node types, world structure
 */

// Resource descriptors - matches Satisfactory class names
export enum ResourceDescriptor {
  OreIron = 'Desc_OreIron_C',      // Iron
  Coal = 'Desc_Coal_C',            // Coal
  OreCopper = 'Desc_OreCopper_C',  // Copper
  Stone = 'Desc_Stone_C',          // Limestone
  RawQuartz = 'Desc_RawQuartz_C',  // Quartz
  LiquidOil = 'Desc_LiquidOil_C',  // Crude Oil
  Water = 'Desc_Water_C',          // Water
  SAM = 'Desc_SAM_C',              // SAM
  NitrogenGas = 'Desc_NitrogenGas_C', // Nitrogen Gas
  OreBauxite = 'Desc_OreBauxite_C', // Bauxite
  OreGold = 'Desc_OreGold_C',      // Caterium
  Sulfur = 'Desc_Sulfur_C',        // Sulfur
  OreUranium = 'Desc_OreUranium_C', // Uranium
}

// Human-readable names
export const ResourceNames: Record<ResourceDescriptor, string> = {
  [ResourceDescriptor.OreIron]: 'Iron',
  [ResourceDescriptor.Coal]: 'Coal',
  [ResourceDescriptor.OreCopper]: 'Copper',
  [ResourceDescriptor.Stone]: 'Limestone',
  [ResourceDescriptor.RawQuartz]: 'Quartz',
  [ResourceDescriptor.LiquidOil]: 'Crude Oil',
  [ResourceDescriptor.Water]: 'Water',
  [ResourceDescriptor.SAM]: 'SAM',
  [ResourceDescriptor.NitrogenGas]: 'Nitrogen Gas',
  [ResourceDescriptor.OreBauxite]: 'Bauxite',
  [ResourceDescriptor.OreGold]: 'Caterium',
  [ResourceDescriptor.Sulfur]: 'Sulfur',
  [ResourceDescriptor.OreUranium]: 'Uranium',
};

// Gameplay tags for randomization modes
export enum GameplayTag {
  Basic = 'Basic',
  Advanced = 'Advanced',
  FossilFuel = 'FossilFuel',
}

// Which resources belong to which tag
export const ResourceTags: Record<GameplayTag, ResourceDescriptor[]> = {
  [GameplayTag.Basic]: [
    ResourceDescriptor.OreIron,
    ResourceDescriptor.Coal,
    ResourceDescriptor.OreCopper,
    ResourceDescriptor.Stone,
  ],
  [GameplayTag.Advanced]: [
    ResourceDescriptor.RawQuartz,
    ResourceDescriptor.SAM,
    ResourceDescriptor.OreBauxite,
    ResourceDescriptor.OreGold,
    ResourceDescriptor.Sulfur,
    ResourceDescriptor.OreUranium,
  ],
  [GameplayTag.FossilFuel]: [
    ResourceDescriptor.Coal,
    ResourceDescriptor.LiquidOil,
    ResourceDescriptor.Sulfur,
  ],
};

// Resource purity levels (matching Unreal enum values)
export enum ResourcePurity {
  Impure = 1,  // RP_Inpure
  Normal = 2,  // RP_Normal
  Pure = 4,    // RP_Pure
}

export const PurityNames: Record<ResourcePurity, string> = {
  [ResourcePurity.Impure]: 'Impure',
  [ResourcePurity.Normal]: 'Normal',
  [ResourcePurity.Pure]: 'Pure',
};

// Purity extraction rate multipliers
export const PurityFactors: Record<ResourcePurity, number> = {
  [ResourcePurity.Impure]: 0.5,
  [ResourcePurity.Normal]: 1.0,
  [ResourcePurity.Pure]: 2.0,
};

// 3D vector
export type Vector3 = [number, number, number];

// Base resource node (from game map)
export interface ResourceNode {
  name: string;
  location: Vector3;
  resource: ResourceDescriptor;
  purity: ResourcePurity;
}

// Geyser node
export interface GeyserNode {
  name: string;
  location: Vector3;
  purity: ResourcePurity;
}

// Fracking satellite
export interface FrackingSatellite {
  name: string;
  location: Vector3;
  purity: ResourcePurity;
}

export interface SpawnPoint {
  name: string;
  location: Vector3;
}

// Fracking core with satellites
export interface FrackingCore {
  name: string;
  location: Vector3;
  resource: ResourceDescriptor;
  satellites: FrackingSatellite[];
}

// Complete world data
export interface World {
  gameVersion: string;
  resourceNodes: ResourceNode[];
  geysers: GeyserNode[];
  frackingCores: FrackingCore[];
  spawnPoints: SpawnPoint[];
}

// Node randomization modes (matching Satisfactory 1.2+)
export enum NodeRandomizationMode {
  None = 'none',
  Strict = 'random',
  BasicRich = 'more_basic_nodes',
  AdvancedRich = 'more_advanced_nodes',
  FossilFuelRich = 'more_fossil_fuels',
}

// Purity settings
export enum NodePuritySettings {
  NoChange = 'unchanged',
  AllImpure = 'all_impure',
  Decrease = 'decrease',
  AllNormal = 'all_normal',
  Increase = 'increase',
  AllPure = 'all_pure',
  AllRandom = 'all_random',
}

// Internal node info for randomization
export interface ResourceNodeInfo {
  resource: ResourceDescriptor;
  purity: ResourcePurity | null;
  totalThroughput: number;
}