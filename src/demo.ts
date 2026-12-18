/**
 * Demo entry point: draws the generated map to a canvas
 * Includes topographical background (biome + elevation), world outline,
 * and a map key with toggleable layers.
 */
import { SatisfactorySeedGenerator, MAP_BOUNDS } from './generator.js';
import { loadDefaultWorld } from './world-data.js';
import {
  NodeRandomizationMode,
  NodePuritySettings,
  ResourceNames,
  ResourcePurity,
  World,
  ResourceDescriptor,
} from './game-types.js';
import {
  BIOME_GRID,
  BIOME_COLORS,
  biomeCellCenter,
  BIOME_CELL_WORLD_SIZE,
  buildElevationPoints,
  elevationAt,
  elevationToColor,
  ElevPoint,
  loadTerrainImage,
} from './terrain.js';
import { getScreenOutline } from './outline.js';

const COLORS: Record<string, string> = {
  Iron: '#9a9a9a',
  Coal: '#3a3a3a',
  Copper: '#c87a3a',
  Limestone: '#cfc8a8',
  Quartz: '#e8a0c0',
  'Crude Oil': '#5a5a9a',
  Water: '#3a8fd8',
  SAM: '#a06ad0',
  'Nitrogen Gas': '#5ad8a0',
  Bauxite: '#d8a03a',
  Caterium: '#e8d84a',
  Sulfur: '#e8e83a',
  Uranium: '#3ad85a',
};

// Stable key used for per-resource toggles (ResourceNames string)
const RESOURCE_KEYS = Object.keys(COLORS);

const PURITY_SIZE: Record<number, number> = { 1: 3, 2: 5, 4: 7 };
// Canvas backing store is 1280x1280 (2x), so scale pixel sizes to match
const S = 2;
const PURITY_LABEL: Record<number, string> = { 1: 'Impure', 2: 'Normal', 4: 'Pure' };

let elevationPoints: ElevPoint[] | null = null;
let zMin = 0;
let zMax = 1;
let outlineScreenCache: { x: number; y: number }[][] | null = null;

/** Layer toggles */
interface Toggles {
  topo: boolean;
  outline: boolean;
  geysers: boolean;
  fracking: boolean;
  spawns: boolean;
  resources: Record<string, boolean>; // keyed by resource display name
  purity: Record<number, boolean>; // keyed by purity value 1/2/4
}

function defaultToggles(): Toggles {
  const resources: Record<string, boolean> = {};
  for (const k of RESOURCE_KEYS) resources[k] = true;
  return {
    topo: true,
    outline: true,
    geysers: true,
    fracking: true,
    spawns: true,
    resources,
    purity: { 1: true, 2: true, 4: true },
  };
}

function drawTopoBackground(ctx: CanvasRenderingContext2D, W: number, H: number, world: World) {
  // Prefer the real Satisfactory map image when it's loaded
  const terrain = loadTerrainImage();
  if (terrain.loaded) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // Terrain image is in game orientation (top = north). Draw unflipped.
    ctx.drawImage(terrain.image, 0, 0, W, H);
    // Light dark veil only - keep the map crisp and readable
    ctx.fillStyle = 'rgba(6, 8, 14, 0.10)';
    ctx.fillRect(0, 0, W, H);
    return;
  }

  // Fallback until the image loads: procedural biome + elevation shading
  ctx.fillStyle = '#0a0a14';
  ctx.fillRect(0, 0, W, H);

  if (!elevationPoints) {
    elevationPoints = buildElevationPoints(world);
    const zs = elevationPoints.map((p) => p.z);
    zMin = Math.min(...zs);
    zMax = Math.max(...zs);
  }

  // 1. Biome cells
  for (let by = 0; by < BIOME_GRID.length; by++) {
    for (let bx = 0; bx < BIOME_GRID[by].length; bx++) {
      const biome = BIOME_GRID[by][bx];
      if (!biome) continue;
      const center = biomeCellCenter(bx, by);
      const p = SatisfactorySeedGenerator.worldToMapCoords(center.x, center.y, W, H);
      const cellPx = (BIOME_CELL_WORLD_SIZE / MAP_BOUNDS.width) * W;
      ctx.fillStyle = BIOME_COLORS[biome] || '#333';
      ctx.globalAlpha = 0.25;
      ctx.fillRect(p.x - cellPx / 2, p.y - cellPx / 2, cellPx, cellPx);
    }
  }
  ctx.globalAlpha = 1;

  // 2. Elevation shading
  const step = 16;
  for (let py = 0; py < H; py += step) {
    for (let px = 0; px < W; px += step) {
      const wx = MAP_BOUNDS.minX + (px / W) * MAP_BOUNDS.width;
      const wy = MAP_BOUNDS.minY + (1 - py / H) * MAP_BOUNDS.height;
      const z = elevationAt(elevationPoints, wx, wy);
      ctx.fillStyle = elevationToColor(z, zMin, zMax);
      ctx.globalAlpha = 0.28;
      ctx.fillRect(px, py, step, step);
    }
  }
  ctx.globalAlpha = 1;
}

function drawWorldOutline(ctx: CanvasRenderingContext2D, W: number, H: number) {
  if (!outlineScreenCache) {
    const toScreen = (wx: number, wy: number) =>
      SatisfactorySeedGenerator.worldToMapCoords(wx, wy, W, H);
    outlineScreenCache = getScreenOutline(toScreen);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.5 * S;
  ctx.lineJoin = 'round';
  for (const line of outlineScreenCache) {
    if (line.length < 2) continue;
    ctx.beginPath();
    ctx.moveTo(line[0].x, line[0].y);
    for (let i = 1; i < line.length; i++) ctx.lineTo(line[i].x, line[i].y);
    ctx.closePath();
    ctx.stroke();
  }
}

function drawWorld(canvas: HTMLCanvasElement, world: World, toggles: Toggles) {
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;

  if (toggles.topo) {
    drawTopoBackground(ctx, W, H, world);
  } else {
    ctx.fillStyle = '#0a0a14';
    ctx.fillRect(0, 0, W, H);
  }

  // Map border
  ctx.strokeStyle = '#55557a';
  ctx.lineWidth = 2 * S;
  ctx.strokeRect(0, 0, W, H);

  if (toggles.outline) {
    drawWorldOutline(ctx, W, H);
  }

  // Resource nodes — skip if resource or purity is toggled off
  for (const node of world.resourceNodes) {
    const name = ResourceNames[node.resource];
    if (!toggles.resources[name]) continue;
    if (!toggles.purity[node.purity]) continue;

    const p = SatisfactorySeedGenerator.worldToMapCoords(node.location[0], node.location[1], W, H);
    const color = COLORS[name] || '#FF00FF';
    const size = (PURITY_SIZE[node.purity] || 4) * S;

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 0.6 * S;
    ctx.stroke();
  }

  // Geysers
  if (toggles.geysers) {
    for (const geyser of world.geysers) {
      const p = SatisfactorySeedGenerator.worldToMapCoords(geyser.location[0], geyser.location[1], W, H);
      ctx.fillStyle = '#ffff00';
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-3 * S, -3 * S, 6 * S, 6 * S);
      ctx.restore();
    }
  }

  // Fracking cores
  if (toggles.fracking) {
    for (const core of world.frackingCores) {
      const p = SatisfactorySeedGenerator.worldToMapCoords(core.location[0], core.location[1], W, H);
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 2 * S;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5 * S, 0, Math.PI * 2);
      ctx.stroke();
  }
}

  // Spawn points
  if (toggles.spawns) {
    for (const spawn of world.spawnPoints) {
      const p = SatisfactorySeedGenerator.worldToMapCoords(spawn.location[0], spawn.location[1], W, H);
      ctx.fillStyle = '#ffff00';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8 * S, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff8800';
      ctx.lineWidth = 2 * S;
      ctx.stroke();
      // Label
      ctx.fillStyle = '#ffff00';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(spawn.name, p.x, p.y - 14 * S);
    }
  }
}

function buildStatsHTML(world: World, stats: ReturnType<SatisfactorySeedGenerator['generate']>['stats']): string {
  const counts: Record<string, { i: number; n: number; p: number }> = {};
  for (const node of world.resourceNodes) {
    const name = ResourceNames[node.resource];
    counts[name] ??= { i: 0, n: 0, p: 0 };
    if (node.purity === ResourcePurity.Impure) counts[name].i++;
    else if (node.purity === ResourcePurity.Normal) counts[name].n++;
    else counts[name].p++;
  }

  const rows = Object.entries(counts)
    .sort((a, b) => b[1].i + b[1].n + b[1].p - (a[1].i + a[1].n + a[1].p))
    .map(
      ([name, c]) =>
        `<tr><td>${name}</td><td>${c.i}</td><td>${c.n}</td><td>${c.p}</td><td>${c.i + c.n + c.p}</td></tr>`
    )
    .join('');

  return `
    <table>
      <thead><tr><th>Resource</th><th>Impure</th><th>Normal</th><th>Pure</th><th>Total</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p>Nodes: ${stats.totalNodes} | Geysers: ${stats.totalGeysers} | Fracking Cores: ${stats.totalFrackingCores}</p>
  `;
}

/** Build the interactive map key HTML (checkboxes drive the layer toggles) */
function buildLegendHTML(toggles: Toggles): string {
  const resourceEntries = RESOURCE_KEYS.map(
    (name) =>
      `<label class="key-item key-toggle"><input type="checkbox" data-toggle-resource="${name}" ${
        toggles.resources[name] ? 'checked' : ''
      }><span class="dot" style="background:${COLORS[name]}"></span>${name}</label>`
  ).join('');

  const biomeEntries = Object.entries(BIOME_COLORS)
    .map(
      ([name, color]) =>
        `<span class="key-item"><span class="swatch" style="background:${color}"></span>${name}</span>`
    )
    .join('');

  return `
    <div class="key-section">
      <div class="key-section-head">
        <h3>Layers</h3>
        <label class="check-all"><input type="checkbox" id="checkAllLayers" ${Object.values({topo:toggles.topo,outline:toggles.outline,geysers:toggles.geysers,fracking:toggles.fracking}).every(v=>v) ? 'checked' : ''}><span>Uncheck all</span></label>
      </div>
      <div class="key-grid">
        <label class="key-item key-toggle"><input type="checkbox" data-toggle="topo" ${toggles.topo ? 'checked' : ''}>Topography</label>
        <label class="key-item key-toggle"><input type="checkbox" data-toggle="outline" ${toggles.outline ? 'checked' : ''}>World outline</label>
        <label class="key-item key-toggle"><input type="checkbox" data-toggle="geysers" ${toggles.geysers ? 'checked' : ''}><span class="diamond"></span>Geysers</label>
        <label class="key-item key-toggle"><input type="checkbox" data-toggle="fracking" ${toggles.fracking ? 'checked' : ''}><span class="ring"></span>Fracking cores</label>
        <label class="key-item key-toggle"><input type="checkbox" data-toggle="spawns" ${toggles.spawns ? 'checked' : ''}><span>🏠</span>Spawn points</label>
      </div>
    </div>
    <div class="key-section">
      <div class="key-section-head">
        <h3>Resources</h3>
        <label class="check-all"><input type="checkbox" id="checkAllResources" ${RESOURCE_KEYS.every(k=>toggles.resources[k]) ? 'checked' : ''}><span>Uncheck all</span></label>
      </div>
      <div class="key-grid">${resourceEntries}</div>
    </div>
    <div class="key-section">
      <div class="key-section-head">
        <h3>Purity</h3>
        <span class="pill-toggle" data-purity="all"><span>All</span></span>
        <span class="pill-toggle" data-purity="1"><span>Impure</span></span>
        <span class="pill-toggle" data-purity="2"><span>Normal</span></span>
        <span class="pill-toggle" data-purity="4"><span>Pure</span></span>
      </div>
      </div>
    </div>
    <div class="key-section">
      <div class="key-section-head"><h3>Biomes · Topo Tint</h3></div>
      <div class="key-grid">${biomeEntries}</div>
    </div>
    <div class="key-section">
      <div class="key-section-head"><h3>Elevation</h3></div>
      <div class="elev-ramp"></div>
      <div class="elev-labels"><span>−140 m</span><span>+465 m</span></div>
    </div>
  `;
}

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('map') as HTMLCanvasElement;
  const seedInput = document.getElementById('seed') as HTMLInputElement;
  const modeSelect = document.getElementById('mode') as HTMLSelectElement;
  const puritySelect = document.getElementById('purity') as HTMLSelectElement;
  const statsDiv = document.getElementById('stats') as HTMLDivElement;
  const legendDiv = document.getElementById('legend') as HTMLDivElement;

  const generator = new SatisfactorySeedGenerator(loadDefaultWorld());
  const toggles = defaultToggles();

  legendDiv.innerHTML = buildLegendHTML(toggles);
  updateAllLabels(toggles);

  // When the real terrain image finishes loading, redraw once
  loadTerrainImage(() => {
    render();
  });

  const render = () => {
    const seed = parseInt(seedInput.value, 10) || 0;
    const mode = modeSelect.value as NodeRandomizationMode;
    const purity = puritySelect.value as NodePuritySettings;

    const result = generator.generate({
      seed,
      randomizationMode: mode,
      puritySettings: purity,
    });

    drawWorld(canvas, result.world, toggles);
    statsDiv.innerHTML = buildStatsHTML(result.world, result.stats);
    const seedLabel = document.getElementById('mapSeedLabel');
    if (seedLabel) seedLabel.textContent = 'seed ' + seed;
  };

  // Wire up legend toggles via event delegation
  legendDiv.addEventListener('change', (ev) => {
    const target = ev.target as HTMLInputElement;
    let changed = false;
    if (target.dataset.toggle) {
      const key = target.dataset.toggle as keyof Pick<Toggles, 'topo' | 'outline' | 'geysers' | 'fracking' | 'spawns'>;
      (toggles as any)[key] = target.checked;
      changed = true;
    } else if (target.dataset.toggleResource) {
      toggles.resources[target.dataset.toggleResource] = target.checked;
      changed = true;
    } else if (target.dataset.togglePurity) {
      toggles.purity[Number(target.dataset.togglePurity)] = target.checked;
      changed = true;
    } else if (target.id === 'checkAllLayers') {
      const val = target.checked;
      toggles.topo = val; toggles.outline = val; toggles.geysers = val; toggles.fracking = val; toggles.spawns = val;
      for (const k of ['topo','outline','geysers','fracking','spawns']) {
        const cb = legendDiv.querySelector(`input[data-toggle="${k}"]`) as HTMLInputElement;
        if (cb) cb.checked = val;
      }
      changed = true;
    } else if (target.id === 'checkAllResources') {
      const val = target.checked;
      for (const k of RESOURCE_KEYS) toggles.resources[k] = val;
      for (const k of RESOURCE_KEYS) {
        const cb = legendDiv.querySelector(`input[data-toggle-resource="${k}"]`) as HTMLInputElement;
        if (cb) cb.checked = val;
      }
      changed = true;
    } else if (target.id === 'checkAllPurity') {
      // legacy: individual purity checkbox (if any remain)
      toggles.purity[Number(target.dataset.togglePurity)] = target.checked;
      changed = true;
    } else if (target.closest('.pill-toggle')) {
      const toggle = target.closest('.pill-toggle') as HTMLElement;
      const mode = toggle.dataset.purity;
      if (mode === 'all') {
        for (const k of Object.keys(toggles.purity)) toggles.purity[Number(k)] = true;
      } else {
        const m = Number(mode);
        // Mutual exclusivity: select one, clear others
        for (const k of Object.keys(toggles.purity)) toggles.purity[Number(k)] = false;
        toggles.purity[Number(mode)] = true;
      }
      changed = true;
    }
    if (changed) {
      updateAllLabels(toggles);
      render();
    }
  });

  // Click listener for pill toggles (they're spans, not inputs)
  legendDiv.addEventListener('click', (ev) => {
    const target = ev.target as HTMLElement;
    const toggle = target.closest('.pill-toggle') as HTMLElement | null;
    if (!toggle) return;
    const mode = toggle.dataset.purity;
    if (mode === 'all') {
      for (const k of Object.keys(toggles.purity)) toggles.purity[Number(k)] = true;
    } else {
      const m = Number(mode);
      for (const k of Object.keys(toggles.purity)) toggles.purity[Number(k)] = false;
      toggles.purity[Number(mode)] = true;
    }
    updateAllLabels(toggles);
    render();
  });

  /** Update the "Uncheck/Check all" labels to match current state */
  function updateAllLabels(toggles: Toggles) {
    const layersAll = Object.values({topo:toggles.topo,outline:toggles.outline,geysers:toggles.geysers,fracking:toggles.fracking,spawns:toggles.spawns}).every(v=>v);
    const resAll = RESOURCE_KEYS.every(k=>toggles.resources[k]);
    const purAll = Object.values(toggles.purity).every(v=>v);
    (legendDiv.querySelector('#checkAllLayers') as HTMLInputElement).nextElementSibling!.textContent = layersAll ? 'Uncheck all' : 'Check all';
    (legendDiv.querySelector('#checkAllResources') as HTMLInputElement).nextElementSibling!.textContent = resAll ? 'Uncheck all' : 'Check all';
    (legendDiv.querySelector('#checkAllLayers') as HTMLInputElement).checked = layersAll;
    (legendDiv.querySelector('#checkAllResources') as HTMLInputElement).checked = resAll;
    // Pill toggles for purity
    for (const k of ['all','1','2','4']) {
      const el = legendDiv.querySelector(`.pill-toggle[data-purity="${k}"]`) as HTMLElement;
      if (el) el.classList.toggle('active', k === 'all' ? Object.values(toggles.purity).every(v=>v) : toggles.purity[Number(k)]);
    }
  }

  seedInput.addEventListener('input', render);
  modeSelect.addEventListener('change', render);
  puritySelect.addEventListener('change', render);
  document.getElementById('randomBtn')?.addEventListener('click', () => {
    seedInput.value = String(Math.floor(Math.random() * 2147483647));
    render();
  });

  render();
});