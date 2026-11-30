// Ash wolves: the night threat. They stalk from the dark, circle the
// campfire's light, and bite. Dawn — or a good axe — sends them off.
import { CONFIG } from './config.js';
import { isNight } from './daynight.js';

export function createWolves() {
  return [];
}

export function spawnNightWolves(wolves, clock, player, world, rng) {
  const want = Math.min(1 + clock.day, 6);
  const alive = wolves.filter((w) => w.hp > 0).length;
  for (let i = alive; i < want; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = 620 + rng() * 260;
    wolves.push({
      x: Math.max(40, Math.min(CONFIG.WORLD_W - 40, player.x + Math.cos(angle) * dist)),
      y: Math.max(40, Math.min(CONFIG.WORLD_H - 40, player.y + Math.sin(angle) * dist)),
      hp: CONFIG.WOLF_BASE_HP + clock.day * 4,
      maxHp: CONFIG.WOLF_BASE_HP + clock.day * 4,
      speed: CONFIG.WOLF_SPEED + rng() * 26 + clock.day * 4,
      biteCooldown: 0,
      flash: 0,
      state: 'stalk',
      stateTimer: 1 + rng() * 2,
      seed: rng() * Math.PI * 2,
    });
  }
}

export function updateWolves(wolves, player, world, clock, dt, events) {
  const night = isNight(clock);
  for (const wolf of wolves) {
    if (wolf.flash > 0) wolf.flash -= dt;
    if (wolf.biteCooldown > 0) wolf.biteCooldown -= dt;
    if (wolf.stateTimer > 0) wolf.stateTimer -= dt;
    const dPlayer = Math.hypot(wolf.x - player.x, wolf.y - player.y);
    const fire = nearestLitFire(world, wolf.x, wolf.y);
    const fireDist = fire ? Math.hypot(wolf.x - fire.x, wolf.y - fire.y) : Infinity;
    if (!night) {
      // Dawn: wolves melt back into the treeline.
      wolf.x += ((wolf.x - player.x) / (dPlayer || 1)) * wolf.speed * 1.4 * dt;
      wolf.y += ((wolf.y - player.y) / (dPlayer || 1)) * wolf.speed * 1.4 * dt;
      if (dPlayer > 900) wolf.hp = 0;
      continue;
    }
    if (wolf.state === 'stalk' && wolf.stateTimer <= 0) wolf.state = 'hunt';
    if (wolf.state === 'stalk') {
      // Circle at a wary distance, watching.
      const ang = Math.atan2(wolf.y - player.y, wolf.x - player.x) + dt * 0.55;
      const r = 260;
      wolf.x += (player.x + Math.cos(ang) * r - wolf.x) * Math.min(1, dt * 0.9);
      wolf.y += (player.y + Math.sin(ang) * r - wolf.y) * Math.min(1, dt * 0.9);
      continue;
    }
    // Firelight holds them back unless they are desperate (low player hp).
    const fear = fire && fireDist < CONFIG.FIRE_LIGHT_RADIUS * 0.62 && player.hp > 30;
    if (fear) {
      wolf.x += ((wolf.x - fire.x) / (fireDist || 1)) * wolf.speed * 0.7 * dt;
      wolf.y += ((wolf.y - fire.y) / (fireDist || 1)) * wolf.speed * 0.7 * dt;
      continue;
    }
    if (dPlayer > 26) {
      wolf.x += ((player.x - wolf.x) / dPlayer) * wolf.speed * dt;
      wolf.y += ((player.y - wolf.y) / dPlayer) * wolf.speed * dt;
    } else if (wolf.biteCooldown <= 0) {
      wolf.biteCooldown = CONFIG.WOLF_BITE_COOLDOWN;
      player.hp = Math.max(0, player.hp - CONFIG.WOLF_BITE);
      player.hurtFlash = 0.35;
      events.push({ type: 'bite', x: player.x, y: player.y });
    }
  }
  for (let i = wolves.length - 1; i >= 0; i--) {
    if (wolves[i].hp <= 0) {
      events.push({ type: 'wolfDown', x: wolves[i].x, y: wolves[i].y });
      player.pelts += 1;
      wolves.splice(i, 1);
    }
  }
}

export function nearestLitFire(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const fire of world.fires) {
    if (fire.fuel <= 0) continue;
    const d = Math.hypot(fire.x - x, fire.y - y);
    if (d < bestD) {
      bestD = d;
      best = fire;
    }
  }
  return best;
}

export function wolvesRemaining(wolves) {
  return wolves.length;
}
