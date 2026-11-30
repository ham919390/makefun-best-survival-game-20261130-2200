// Building: campfires and palisade walls. Wood and stone gathered by day
// become light, warmth and safety by night. Fire burns fuel; feed it wood.
import { CONFIG } from './config.js';
import { nearFire } from './player.js';

export function buildCampfire(player, world, events) {
  const cost = CONFIG.CAMPFIRE_COST;
  if (player.wood < cost.wood || player.stone < cost.stone) {
    return `Need ${cost.wood} wood + ${cost.stone} stone for a campfire (you have ${player.wood} wood, ${player.stone} stone).`;
  }
  player.wood -= cost.wood;
  player.stone -= cost.stone;
  const fx = player.x + player.facing * 64;
  const fy = player.y + 26;
  world.fires.push({ x: fx, y: fy, fuel: CONFIG.FIRE_FUEL_MAX, lit: true });
  player.built += 1;
  events.push({ type: 'build', x: fx, y: fy });
  return 'Campfire built! Its light keeps wolves back. Press F nearby to feed it wood.';
}

export function buildWall(player, world, events) {
  const cost = CONFIG.WALL_COST;
  if (player.wood < cost.wood) {
    return `Need ${cost.wood} wood for a wall (you have ${player.wood}).`;
  }
  player.wood -= cost.wood;
  const wx = player.x + player.facing * 64;
  const wy = player.y + 26;
  world.walls.push({ x: wx, y: wy, hp: 60 });
  player.built += 1;
  events.push({ type: 'build', x: wx, y: wy });
  return 'Palisade wall raised. Wolves must go around it.';
}

export function stokeFire(player, world, events) {
  const fire = nearFire(player, world);
  if (!fire) return 'No lit campfire nearby to stoke.';
  if (player.wood <= 0) return 'No wood to feed the fire.';
  player.wood -= 1;
  fire.fuel = Math.min(CONFIG.FIRE_FUEL_MAX, fire.fuel + 34);
  events.push({ type: 'stoke', x: fire.x, y: fire.y });
  return 'You feed the fire. It roars back to life.';
}

export function cookMeal(player, world, events) {
  const cost = CONFIG.MEAL_COST;
  if (!nearFire(player, world)) return 'You need a lit campfire nearby to cook.';
  if (player.berry < cost.berry || player.wood < cost.wood) {
    return `A meal needs ${cost.berry} berries + ${cost.wood} wood (you have ${player.berry} berries, ${player.wood} wood).`;
  }
  player.berry -= cost.berry;
  player.wood -= cost.wood;
  player.meal += 1;
  player.cooked += 1;
  events.push({ type: 'cook', x: player.x, y: player.y });
  return 'Cooked a hot meal (+38 hunger, +12 health when eaten with Q).';
}

export function updateFires(world, clock, dt) {
  for (const fire of world.fires) {
    if (fire.fuel <= 0) continue;
    const drain = CONFIG.FIRE_FUEL_DRAIN * (clock.rain > 0.4 ? 1.8 : 1);
    fire.fuel = Math.max(0, fire.fuel - drain * dt);
  }
}

export function litFireCount(world) {
  return world.fires.filter((f) => f.fuel > 0).length;
}
