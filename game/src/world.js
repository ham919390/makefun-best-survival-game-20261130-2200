// World generation: one vale of pines, boulders, berry bushes, mushrooms,
// a pond and grass tufts, scattered by a seeded random so the layout is
// stable for a given seed and fresh for every new run.
import { CONFIG } from './config.js';
import { mulberry32, range } from './random.js';

export function generateWorld(seed) {
  const random = mulberry32(seed);
  const world = {
    seed,
    trees: [],
    rocks: [],
    bushes: [],
    mushrooms: [],
    tufts: [],
    pond: { x: 2050, y: 420, rx: 190, ry: 110 },
    fires: [],
    walls: [],
  };
  const clearOfPond = (x, y, pad) => {
    const dx = (x - world.pond.x) / (world.pond.rx + pad);
    const dy = (y - world.pond.y) / (world.pond.ry + pad);
    return dx * dx + dy * dy > 1;
  };
  const scatter = (count, minEdge) => {
    const pts = [];
    let guard = 0;
    while (pts.length < count && guard++ < count * 40) {
      const x = range(random, 90, CONFIG.WORLD_W - 90);
      const y = range(random, 90, CONFIG.WORLD_H - 90);
      if (!clearOfPond(x, y, 30)) continue;
      if (pts.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < minEdge * minEdge)) continue;
      pts.push({ x, y });
    }
    return pts;
  };
  for (const p of scatter(64, 95)) {
    world.trees.push({ ...p, size: range(random, 0.85, 1.3), sway: random() * Math.PI * 2, wood: CONFIG.TREE_WOOD, regrow: 0 });
  }
  for (const p of scatter(30, 110)) {
    world.rocks.push({ ...p, size: range(random, 0.7, 1.25), rot: random() * Math.PI, stone: CONFIG.ROCK_STONE, regrow: 0 });
  }
  for (const p of scatter(26, 120)) {
    world.bushes.push({ ...p, size: range(random, 0.8, 1.2), berries: CONFIG.BUSH_BERRIES, regrow: 0 });
  }
  for (const p of scatter(18, 130)) {
    world.mushrooms.push({ ...p, size: range(random, 0.8, 1.2), taken: false, regrow: 0 });
  }
  for (let i = 0; i < 420; i++) {
    const x = range(random, 30, CONFIG.WORLD_W - 30);
    const y = range(random, 30, CONFIG.WORLD_H - 30);
    if (!clearOfPond(x, y, 0)) continue;
    world.tufts.push({ x, y, hue: range(random, -8, 14), tall: range(random, 4, 9) });
  }
  return world;
}

export function nearestResource(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  const consider = (list, kind) => {
    for (const item of list) {
      if (item.regrow > 0 || item.taken) continue;
      if (kind === 'tree' && item.wood <= 0) continue;
      if (kind === 'rock' && item.stone <= 0) continue;
      if (kind === 'bush' && item.berries <= 0) continue;
      const d = Math.hypot(item.x - x, item.y - y);
      if (d < bestD) {
        bestD = d;
        best = { kind, item, dist: d };
      }
    }
  };
  consider(world.trees, 'tree');
  consider(world.rocks, 'rock');
  consider(world.bushes, 'bush');
  consider(world.mushrooms, 'mushroom');
  return best;
}

export function regrowResources(world, dt) {
  const tick = (list, field, full) => {
    for (const item of list) {
      if (item.regrow > 0) {
        item.regrow -= dt;
        if (item.regrow <= 0) item[field] = full;
      }
      if (item.taken && item.regrow <= 0) item.taken = false;
    }
  };
  tick(world.trees, 'wood', CONFIG.TREE_WOOD);
  tick(world.rocks, 'stone', CONFIG.ROCK_STONE);
  tick(world.bushes, 'berries', CONFIG.BUSH_BERRIES);
}
