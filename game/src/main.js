// Embervale — main loop: state machine (title / playing / over), input,
// the day-night clock, wolves at night, camera, particles and score.
// The game is one canvas, all art drawn in code, no network anywhere.
import { CONFIG } from './config.js';
import { mulberry32, hashSeed } from './random.js';
import { generateWorld, regrowResources } from './world.js';
import { advanceClock, createClock, isNight } from './daynight.js';
import { createPlayer, eatBerry, eatMeal, nearFire, resolveAxeHits, swingAxe, updatePlayer } from './player.js';
import { createWolves, spawnNightWolves, updateWolves } from './enemies.js';
import { buildCampfire, buildWall, cookMeal, stokeFire, updateFires } from './building.js';
import { drawGameOver, drawHUD, drawTitle, drawWorld } from './render.js';
import { applyShot } from './shots.js';
import { ensureAudio, playEventSound } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.VIEW_W;
canvas.height = CONFIG.VIEW_H;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = hashSeed(params.get('seed') || String(Date.now() % 100000));

function newState(seedValue) {
  const world = generateWorld(seedValue);
  const state = {
    mode: 'title',
    clock: createClock(),
    world,
    wolves: createWolves(),
    particles: [],
    floaters: [],
    camera: { x: 0, y: 0 },
    message: '',
    messageTimer: 0,
    score: 0,
    wolvesDown: 0,
    spawnedTonight: false,
    rng: mulberry32(seedValue),
    player: createPlayer(900, 700),
    frozen: false,
  };
  state.camera.x = Math.max(0, Math.min(CONFIG.WORLD_W - CONFIG.VIEW_W, state.player.x - CONFIG.VIEW_W / 2));
  state.camera.y = Math.max(0, Math.min(CONFIG.WORLD_H - CONFIG.VIEW_H, state.player.y - CONFIG.VIEW_H / 2));
  return state;
}

let state = newState(seed);
if (shotName) applyShot(state, shotName, seed);

const input = { left: false, right: false, up: false, down: false, gather: false };

function setMessage(text, seconds) {
  state.message = text;
  state.messageTimer = seconds || 3.5;
}

function burst(x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.6);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20,
      life: 0.6, maxLife: 0.6, size: 2 + Math.random() * 3, color,
    });
  }
}

function floater(x, y, text) {
  state.floaters.push({ x, y, text, life: 1.1, maxLife: 1.1 });
}

function handleEvents(events) {
  for (const ev of events) {
    playEventSound(ev.type);
    if (ev.type === 'chop') {
      burst(ev.x, ev.y - 20, '#a9804a', 8, 90);
      floater(ev.x, ev.y - 44, '+1 wood');
    } else if (ev.type === 'chip') {
      burst(ev.x, ev.y - 14, '#b8b8ae', 8, 90);
      floater(ev.x, ev.y - 40, '+1 stone');
    } else if (ev.type === 'pick') {
      burst(ev.x, ev.y - 10, '#d63a4a', 8, 70);
      floater(ev.x, ev.y - 36, '+1 berry');
    } else if (ev.type === 'eat') {
      floater(state.player.x, state.player.y - 44, 'yum');
    } else if (ev.type === 'bite') {
      burst(ev.x, ev.y - 20, '#e5484d', 12, 130);
      setMessage('A wolf bites you! Stay in the firelight or fight back.', 2.5);
    } else if (ev.type === 'hit') {
      burst(ev.x, ev.y - 16, '#ffd23f', 10, 120);
    } else if (ev.type === 'wolfDown') {
      burst(ev.x, ev.y - 16, '#8a7a6a', 16, 140);
      floater(ev.x, ev.y - 44, 'Wolf driven off! +25');
      state.wolvesDown += 1;
    } else if (ev.type === 'build') {
      burst(ev.x, ev.y - 10, '#ffd23f', 14, 100);
    } else if (ev.type === 'cook') {
      floater(state.player.x, state.player.y - 44, 'Meal cooked!');
    } else if (ev.type === 'stoke') {
      burst(ev.x, ev.y - 20, '#ff7a26', 12, 110);
    } else if (ev.type === 'starving') {
      if (state.messageTimer <= 0) setMessage('You are starving! Eat berries (E) or a meal (Q).', 3);
    }
  }
}

function updateScore() {
  state.score = (state.clock.day - 1) * CONFIG.DAY_SCORE
    + state.wolvesDown * CONFIG.WOLF_SCORE
    + state.player.gathered * 2
    + state.player.cooked * 10;
}

function update(dt) {
  const events = [];
  const player = state.player;

  const dawned = advanceClock(state.clock, dt);
  if (dawned) {
    setMessage(`Day ${state.clock.day} dawns. The wolves are gone — gather and build.`, 4);
    state.spawnedTonight = false;
  }
  if (isNight(state.clock) && !state.spawnedTonight) {
    state.spawnedTonight = true;
    spawnNightWolves(state.wolves, state.clock, player, state.world, state.rng);
    setMessage('Night falls — the ash wolves are hunting!', 4);
  }

  updatePlayer(player, input, state.world, state.clock, dt, events);
  resolveAxeHits(player, state.wolves, events);
  updateWolves(state.wolves, player, state.world, state.clock, dt, events);
  updateFires(state.world, state.clock, dt);
  regrowResources(state.world, dt);

  // Warmth: standing by a lit fire slowly heals, if fed.
  const fire = nearFire(player, state.world);
  if (fire && player.hunger > 25 && player.hp < 100) {
    player.hp = Math.min(100, player.hp + CONFIG.FIRE_WARM_HEAL * dt);
  }

  // Particles and floaters.
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 60 * dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.floaters.length - 1; i >= 0; i--) {
    const f = state.floaters[i];
    f.life -= dt;
    f.y -= 26 * dt;
    if (f.life <= 0) state.floaters.splice(i, 1);
  }
  if (state.messageTimer > 0) state.messageTimer -= dt;
  if (state.messageTimer <= 0) state.message = '';

  // Camera follows the warden.
  const targetX = Math.max(0, Math.min(CONFIG.WORLD_W - CONFIG.VIEW_W, player.x - CONFIG.VIEW_W / 2));
  const targetY = Math.max(0, Math.min(CONFIG.WORLD_H - CONFIG.VIEW_H, player.y - CONFIG.VIEW_H / 2));
  state.camera.x += (targetX - state.camera.x) * Math.min(1, dt * 6);
  state.camera.y += (targetY - state.camera.y) * Math.min(1, dt * 6);

  updateScore();
  handleEvents(events);

  if (player.hp <= 0 && state.mode === 'playing') {
    state.mode = 'over';
  }
}

function render(now) {
  if (state.mode === 'title') drawTitle(ctx, state, now);
  else if (state.mode === 'over') drawGameOver(ctx, state, now);
  else {
    drawWorld(ctx, state, now);
    drawHUD(ctx, state);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.mode === 'playing' && !state.frozen) update(dt);
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- Input: keyboard and mouse, the only controls the game needs. ----
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'gather',
};

window.addEventListener('keydown', (ev) => {
  ensureAudio();
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(ev.code)) ev.preventDefault();
  const dir = KEYMAP[ev.code];
  if (dir) input[dir] = true;
  if (ev.repeat) return;
  if (state.mode === 'title' && (ev.code === 'Enter' || ev.code === 'Space')) {
    state.mode = 'playing';
    setMessage('Gather wood, stone and berries before dark. Good luck, warden.', 4);
    return;
  }
  if (state.mode === 'over' && ev.code === 'KeyR') {
    state = newState((Math.random() * 1e9) | 0);
    return;
  }
  if (state.mode !== 'playing' || state.frozen) return;
  const events = [];
  if (ev.code === 'KeyE') setMessage(eatBerry(state.player, events), 3);
  else if (ev.code === 'KeyQ') setMessage(eatMeal(state.player, events), 3);
  else if (ev.code === 'Digit1') setMessage(buildCampfire(state.player, state.world, events), 4);
  else if (ev.code === 'Digit2') setMessage(buildWall(state.player, state.world, events), 4);
  else if (ev.code === 'Digit3') setMessage(cookMeal(state.player, state.world, events), 4);
  else if (ev.code === 'KeyF') setMessage(stokeFire(state.player, state.world, events), 3);
  handleEvents(events);
});

window.addEventListener('keyup', (ev) => {
  const dir = KEYMAP[ev.code];
  if (dir) input[dir] = false;
});

canvas.addEventListener('mousedown', (ev) => {
  ensureAudio();
  if (state.mode === 'title') {
    state.mode = 'playing';
    setMessage('Gather wood, stone and berries before dark. Good luck, warden.', 4);
    return;
  }
  if (state.mode !== 'playing' || state.frozen) return;
  const rect = canvas.getBoundingClientRect();
  const mx = ((ev.clientX - rect.left) / rect.width) * CONFIG.VIEW_W;
  const px = state.player.x - state.camera.x;
  state.player.facing = mx >= px ? 1 : -1;
  swingAxe(state.player, state.wolves, []);
});
