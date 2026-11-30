// Screenshot staging: ?shot=start|day|night|end&seed=N renders one fixed,
// photogenic moment of the real game — title, a working day, a night under
// attack, and the game-over screen — so the screenshots are true renders
// of this game's own code, not mock-ups.
import { CONFIG } from './config.js';
import { generateWorld } from './world.js';

function freshState(seed) {
  return {
    mode: 'playing',
    clock: { time: 0.25, day: 1, rain: 0, rainTarget: 0, rainTimer: 30 },
    world: generateWorld(seed),
    wolves: [],
    particles: [],
    floaters: [],
    camera: { x: 0, y: 0 },
    message: '',
    messageTimer: 0,
    score: 0,
    wolvesDown: 0,
    spawnedTonight: false,
    player: null,
  };
}

function placePlayer(state, x, y) {
  state.player = {
    x, y, facing: 1, moving: false,
    hp: 100, hunger: 92,
    wood: 0, stone: 0, berry: 0, meal: 0, pelts: 0,
    gathered: 0, cooked: 0, built: 0,
    swingTimer: 0, swingCooldown: 0, swingHitDone: false,
    gatherTarget: null, gatherProgress: 0,
    hurtFlash: 0, stepTimer: 0,
  };
  state.camera.x = Math.max(0, Math.min(CONFIG.WORLD_W - CONFIG.VIEW_W, x - CONFIG.VIEW_W / 2));
  state.camera.y = Math.max(0, Math.min(CONFIG.WORLD_H - CONFIG.VIEW_H, y - CONFIG.VIEW_H / 2));
}

function addFire(state, x, y, fuel) {
  state.world.fires.push({ x, y, fuel, lit: true });
}

function addWalls(state, cx, cy) {
  for (const [dx, dy] of [[-70, 60], [0, 78], [70, 60], [-90, -10], [90, -10]]) {
    state.world.walls.push({ x: cx + dx, y: cy + dy, hp: 60 });
  }
}

function addWolf(state, x, y, hp, wolfState) {
  state.wolves.push({
    x, y, hp, maxHp: CONFIG.WOLF_BASE_HP + 4,
    speed: 132, biteCooldown: 0, flash: 0,
    state: wolfState, stateTimer: 5, seed: x * 0.01,
  });
}

export function applyShot(state, shot, seed) {
  const staged = freshState(seed);
  if (shot === 'start') {
    staged.mode = 'title';
    staged.clock.time = 0.07;
    placePlayer(staged, 900, 700);
    staged.player.wood = 6;
    staged.player.stone = 4;
    staged.player.berry = 3;
    addFire(staged, 960, 760, 90);
    addWalls(staged, 930, 730);
    staged.score = 0;
  } else if (shot === 'day') {
    staged.mode = 'playing';
    staged.clock.time = 0.3;
    staged.clock.day = 2;
    placePlayer(staged, 820, 640);
    staged.player.wood = 14;
    staged.player.stone = 7;
    staged.player.berry = 6;
    staged.player.meal = 1;
    staged.player.gathered = 23;
    staged.player.hp = 96;
    staged.player.hunger = 74;
    staged.player.built = 2;
    staged.player.gatherProgress = 0.6;
    const tree = staged.world.trees.find((t) => Math.hypot(t.x - 820, t.y - 640) < 500);
    if (tree) {
      staged.player.x = tree.x + 40;
      staged.player.y = tree.y + 30;
      staged.player.gatherTarget = { kind: 'tree', item: tree, dist: 50 };
      tree.wood = 2;
    }
    addFire(staged, 700, 760, 82);
    addWalls(staged, 730, 730);
    staged.score = 235;
    staged.message = 'Chopping pine — hold SPACE to gather wood';
    staged.messageTimer = 5;
  } else if (shot === 'night') {
    staged.mode = 'playing';
    staged.clock.time = 0.74;
    staged.clock.day = 3;
    staged.clock.rain = 0.25;
    placePlayer(staged, 900, 700);
    staged.player.wood = 9;
    staged.player.stone = 2;
    staged.player.berry = 4;
    staged.player.meal = 2;
    staged.player.pelts = 2;
    staged.player.hp = 78;
    staged.player.hunger = 61;
    staged.player.built = 4;
    staged.player.gathered = 41;
    staged.player.swingTimer = 0.14;
    addFire(staged, 950, 760, 68);
    addWalls(staged, 920, 730);
    addWolf(staged, 1060, 640, 22, 'hunt');
    addWolf(staged, 760, 590, 34, 'hunt');
    addWolf(staged, 1150, 820, 30, 'stalk');
    staged.wolvesDown = 3;
    staged.score = 480;
    staged.message = 'Night! The ash wolves are hunting — stay in the firelight!';
    staged.messageTimer = 5;
  } else if (shot === 'end') {
    staged.mode = 'over';
    staged.clock.time = 0.8;
    staged.clock.day = 4;
    placePlayer(staged, 900, 700);
    staged.player.hp = 0;
    staged.player.hunger = 0;
    staged.player.wood = 3;
    staged.player.berry = 1;
    staged.player.gathered = 52;
    staged.player.cooked = 3;
    staged.player.built = 5;
    staged.wolvesDown = 6;
    staged.score = 642;
    addFire(staged, 950, 760, 0);
    addWalls(staged, 920, 730);
    addWolf(staged, 1020, 660, 34, 'hunt');
  } else {
    return false;
  }
  // Replace the live state's contents with the staged scene.
  for (const key of Object.keys(staged)) state[key] = staged[key];
  state.frozen = true;
  return true;
}
