// The warden: movement, gathering, eating, cooking and the axe swing.
// Hunger always falls; food is the other clock besides the sun.
import { CONFIG } from './config.js';
import { nearestResource } from './world.js';

export function createPlayer(x, y) {
  return {
    x, y, facing: 1, moving: false,
    hp: 100, hunger: 92,
    wood: 0, stone: 0, berry: 0, meal: 0, pelts: 0,
    gathered: 0, cooked: 0, built: 0,
    swingTimer: 0, swingCooldown: 0, swingHitDone: false,
    gatherTarget: null, gatherProgress: 0,
    hurtFlash: 0, stepTimer: 0,
  };
}

export function updatePlayer(player, input, world, clock, dt, events) {
  let dx = 0;
  let dy = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  const len = Math.hypot(dx, dy);
  player.moving = len > 0;
  if (len > 0) {
    dx /= len;
    dy /= len;
    player.x += dx * CONFIG.PLAYER_SPEED * dt;
    player.y += dy * CONFIG.PLAYER_SPEED * dt;
    player.facing = dx !== 0 ? Math.sign(dx) : player.facing;
    player.stepTimer -= dt;
    if (player.stepTimer <= 0) {
      player.stepTimer = 0.34;
      events.push({ type: 'step' });
    }
  }
  player.x = Math.max(30, Math.min(CONFIG.WORLD_W - 30, player.x));
  player.y = Math.max(30, Math.min(CONFIG.WORLD_H - 30, player.y));

  player.hunger = Math.max(0, player.hunger - CONFIG.HUNGER_DRAIN * dt);
  if (player.hunger <= 0) {
    player.hp = Math.max(0, player.hp - CONFIG.STARVE_DAMAGE * dt);
    events.push({ type: 'starving' });
  }
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
  if (player.swingCooldown > 0) player.swingCooldown -= dt;
  if (player.swingTimer > 0) player.swingTimer -= dt;

  // Gathering: hold Space near a tree, rock, bush or mushroom.
  const target = nearestResource(world, player.x, player.y, CONFIG.GATHER_RANGE);
  player.gatherTarget = target;
  if (input.gather && target) {
    player.gatherProgress += dt / CONFIG.GATHER_TIME;
    if (player.gatherProgress >= 1) {
      player.gatherProgress = 0;
      harvest(player, target, events);
    }
  } else {
    player.gatherProgress = 0;
  }
  return target;
}

export function harvest(player, target, events) {
  const { kind, item } = target;
  if (kind === 'tree') {
    item.wood -= 1;
    player.wood += 1;
    player.gathered += 1;
    events.push({ type: 'chop', x: item.x, y: item.y });
    if (item.wood <= 0) item.regrow = CONFIG.REGROW_SECONDS;
  } else if (kind === 'rock') {
    item.stone -= 1;
    player.stone += 1;
    player.gathered += 1;
    events.push({ type: 'chip', x: item.x, y: item.y });
    if (item.stone <= 0) item.regrow = CONFIG.REGROW_SECONDS;
  } else if (kind === 'bush') {
    item.berries -= 1;
    player.berry += 1;
    player.gathered += 1;
    events.push({ type: 'pick', x: item.x, y: item.y });
    if (item.berries <= 0) item.regrow = CONFIG.REGROW_SECONDS;
  } else if (kind === 'mushroom') {
    item.taken = true;
    item.regrow = CONFIG.REGROW_SECONDS;
    player.berry += 2;
    player.gathered += 2;
    events.push({ type: 'pick', x: item.x, y: item.y });
  }
}

export function eatBerry(player, events) {
  if (player.berry <= 0) return 'No berries — gather from a bush (hold Space).';
  player.berry -= 1;
  player.hunger = Math.min(100, player.hunger + CONFIG.BERRY_FOOD);
  events.push({ type: 'eat', x: player.x, y: player.y });
  return `Ate a berry. Hunger ${Math.round(player.hunger)}.`;
}

export function eatMeal(player, events) {
  if (player.meal <= 0) return 'No cooked meals — cook one near a campfire (key 3).';
  player.meal -= 1;
  player.hunger = Math.min(100, player.hunger + CONFIG.MEAL_FOOD);
  player.hp = Math.min(100, player.hp + CONFIG.MEAL_HEAL);
  events.push({ type: 'eat', x: player.x, y: player.y });
  return `Ate a hot meal. Hunger ${Math.round(player.hunger)}, health ${Math.round(player.hp)}.`;
}

export function swingAxe(player, wolves, events) {
  if (player.swingCooldown > 0) return;
  player.swingCooldown = CONFIG.AXE_COOLDOWN;
  player.swingTimer = 0.22;
  player.swingHitDone = false;
  events.push({ type: 'swing', x: player.x, y: player.y });
}

export function resolveAxeHits(player, wolves, events) {
  if (player.swingTimer <= 0 || player.swingHitDone) return;
  player.swingHitDone = true;
  for (const wolf of wolves) {
    const d = Math.hypot(wolf.x - player.x, wolf.y - player.y);
    if (d < CONFIG.AXE_RANGE + 14) {
      wolf.hp -= CONFIG.AXE_DAMAGE;
      wolf.flash = 0.18;
      wolf.x += ((wolf.x - player.x) / (d || 1)) * 26;
      wolf.y += ((wolf.y - player.y) / (d || 1)) * 26;
      events.push({ type: 'hit', x: wolf.x, y: wolf.y });
    }
  }
}

export function nearFire(player, world) {
  for (const fire of world.fires) {
    if (fire.fuel > 0 && Math.hypot(fire.x - player.x, fire.y - player.y) < 190) return fire;
  }
  return null;
}
