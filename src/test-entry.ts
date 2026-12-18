import { SatisfactorySeedGenerator } from './generator.js';
import { loadDefaultWorld } from './world-data.js';
import { NodeRandomizationMode, NodePuritySettings } from './game-types.js';

const g = new SatisfactorySeedGenerator(loadDefaultWorld());

for (const mode of Object.values(NodeRandomizationMode)) {
  const r = g.generate({ seed: 12345, randomizationMode: mode });
  const iron = r.stats.resourceCounts['Desc_OreIron_C'];
  console.log(
    `mode=${mode} nodes=${r.stats.totalNodes} iron=${iron.impure}/${iron.normal}/${iron.pure} ` +
      `rate=${r.stats.extractionRates['Desc_OreIron_C'].toFixed(1)}`
  );
}

// Determinism check: same seed twice = same output
const a = g.generate({ seed: 999, randomizationMode: NodeRandomizationMode.Strict });
const b = g.generate({ seed: 999, randomizationMode: NodeRandomizationMode.Strict });
const same = JSON.stringify(a.world.resourceNodes) === JSON.stringify(b.world.resourceNodes);
console.log('deterministic:', same);

// Different seed = different output
const c = g.generate({ seed: 1000, randomizationMode: NodeRandomizationMode.Strict });
const diff = JSON.stringify(a.world.resourceNodes) !== JSON.stringify(c.world.resourceNodes);
console.log('seed-sensitive:', diff);

// Purity settings check
const pure = g.generate({
  seed: 12345,
  randomizationMode: NodeRandomizationMode.Strict,
  puritySettings: NodePuritySettings.AllPure,
});
console.log('all-pure iron:', JSON.stringify(pure.stats.resourceCounts['Desc_OreIron_C']));