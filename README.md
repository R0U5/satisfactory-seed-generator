# Satisfactory Seed Map Generator

A 2D top-down HTML map preview tool that reproduces **Satisfactory 1.2+ random game mode** world seed generation. Enter a seed → preview the resource node layout that seed produces in-game, before you start a game.

![Main UI](docs/screenshots/main.png)

## Features

- **Exact reverse-engineered seed algorithm** — port of Unreal Engine's `FRandomStream` LCG + node distribution logic (verified against Konsl's Satisfactory World Generator)
- **459 resource nodes, 31 geysers, 17 fracking cores** from Satisfactory 1.2.0 build 491125
- **Real biome map** background (official Satisfactory wiki map, 2048px)
- **Node randomization modes**: Default / Random (Strict) / More Basic Nodes (1.1×) / More Advanced Nodes (3.0×) / More Fossil Fuels (2.0×)
- **Purity filters**: All / Impure / Normal / Pure / (each via pill toggles)
- **Layer toggles**: Topography, World Outline, Geysers, Fracking Cores, Spawn Point, each Resource, Purity levels
- **Stats table**: per-resource impure/normal/pure counts and extraction rates
- **Map key / legend** with resources, purity sizes, markers, biome tints, elevation ramp
- **Electron launcher** — 1-click installer (NSIS) + 1-click dev launcher with a yellow gear icon; Python server auto-closes when the window closes

## The Algorithm

**RandomStream** — port of Unreal's `FRandomStream`:

```
seed = seed * 196314165 + 907633515   (mod 2^32)
frand = float_from_bits(0x3F800000 | (seed >> 9)) - 1.0
```

**Node randomization** (`applyRandomizationSettings`):

1. Sort nodes/geysers/fracking cores by name (deterministic order)
2. Build a pool of all resource nodes and shuffle it with the seeded RNG
3. For `BasicRich` / `AdvancedRich` / `FossilFuelRich`, re-roll some nodes to favor the tagged group
4. Each node draws a resource from the pool at `frand_range(0, pool.len())`
5. Purity overrides applied per settings (`all_pure`, `increase`, `all_random`, …)
6. Fracking cores get resources from their own shuffled pool with throughput-preserving satellite purity

**Important:** terrain and node *positions* never change between seeds — only the resource type and purity assigned to each fixed node. That matches Satisfactory 1.2's random node mode exactly.

## Screenshots

| Map view | Legend & controls |
|---|---|
| ![map](docs/screenshots/main.png) | ![legend](docs/screenshots/seed-variation.png) |

## Project layout

```
src/
  random-stream.ts   LCG port (Unreal FRandomStream)
  game-types.ts      enums: ResourceDescriptor, ResourcePurity, modes, interfaces
  randomization.ts   core algorithm (port of Konsl's randomization.rs)
  generator.ts       high-level generator + stats + map helpers
  terrain.ts         real biome map image loader + biome grid
  outline.ts         world outline polylines (Konsland data)
  world-data.ts      loads default-world.json + spawn point
  demo.ts            canvas renderer + UI wiring (esbuild entry)
  resources/
    default-world.json    459 nodes / 31 geysers / 17 fracking cores
    world-outline.json    42 polylines / 2591 points
    terrain-map.jpg       2048x2048 official biome map
index.html           the page (canvas + controls + key)
dist/demo.js         bundled browser script (esbuild)
launcher/            Electron app + NSIS installer builder
```

## Run it

### Browser (dev)

```bash
npm install
npm run build        # esbuild -> dist/demo.js
npm run serve        # python http.server on :8080
# open http://localhost:8080/index.html
```

### Electron launcher / installer

```cmd
cd launcher
run-dev.bat          # 1-click dev mode
build-installer.bat  # builds NSIS installer in launcher/dist/
```

The launcher starts a Python HTTP server on :8765, opens a native window, and stops the server when you close the window.

### Tests

```bash
npx tsc --noEmit
npx esbuild src/test-entry.ts --bundle --format=esm --outfile=dist/test.mjs
node dist/test.mjs
```

## Accuracy notes

- World data matches build **491125** (1.2.0 release).
- Build 480321 (first 1.2 experimental) differs: it was missing a limestone node (fixed in 1.2.1.0) — output will not match that build.
- Node positions and terrain are fixed per world; only resource type and purity vary with the seed.

## Credits

- Algorithm + default world data: [Konsl/satisfactory-world-generator](https://github.com/Konsl/satisfactory-world-generator) (randomization logic & extract scripts: MIT; viewer: GPL-3)
- Seed finder context: masserbart's satisfactoryworldseed.com (reddit `r/SatisfactoryGame/comments/1u7nm40/seed_finder_tool`)
- Map bounds / biome grid: AnthorNet's SC-InteractiveMap (satisfactory-calculator.com)
- Official biome map: Satisfactory Wiki (satisfactory.wiki.gg)
