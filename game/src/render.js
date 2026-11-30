// Rendering: every pixel of Embervale is drawn in code — pines, pond,
// campfire light, wolves with ember eyes, and the HUD in the same art.
// No images, no fonts from the network; the canvas is the whole look.
import { CONFIG } from './config.js';
import { daylight, isNight, skyColors, timeLabel } from './daynight.js';

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawWorld(ctx, state, now) {
  const { world, camera, clock } = state;
  const sky = skyColors(clock);
  const light = sky.light;
  const camX = camera.x;
  const camY = camera.y;

  // Sky gradient behind everything.
  const grad = ctx.createLinearGradient(0, 0, 0, CONFIG.VIEW_H);
  grad.addColorStop(0, `rgb(${sky.top.join(',')})`);
  grad.addColorStop(1, `rgb(${sky.horizon.join(',')})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);

  // Stars at night.
  if (light < 0.5) {
    ctx.fillStyle = `rgba(255,255,220,${(0.5 - light) * 1.4})`;
    for (let i = 0; i < 90; i++) {
      const sx = (i * 173.3) % CONFIG.VIEW_W;
      const sy = (i * 97.7) % 300;
      const tw = 0.5 + 0.5 * Math.sin(now / 700 + i);
      ctx.globalAlpha = (0.5 - light) * tw;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  ctx.save();
  ctx.translate(-camX, -camY);

  // Ground.
  ctx.fillStyle = light > 0.6 ? '#5d7d43' : '#2c3d28';
  ctx.fillRect(camX - 40, camY - 40, CONFIG.VIEW_W + 80, CONFIG.VIEW_H + 80);
  // Mown patches for texture.
  ctx.fillStyle = light > 0.6 ? 'rgba(70,100,50,0.5)' : 'rgba(20,30,18,0.5)';
  for (let i = 0; i < 60; i++) {
    const px = ((i * 397) % CONFIG.WORLD_W) - camX * 0;
    const py = ((i * 251) % CONFIG.WORLD_H);
    if (px < camX - 60 || px > camX + CONFIG.VIEW_W + 60) continue;
    if (py < camY - 60 || py > camY + CONFIG.VIEW_H + 60) continue;
    ctx.beginPath();
    ctx.ellipse(px, py, 60 + (i % 5) * 14, 34 + (i % 3) * 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawPond(ctx, world.pond, light, now);
  for (const tuft of world.tufts) {
    if (tuft.x < camX - 20 || tuft.x > camX + CONFIG.VIEW_W + 20) continue;
    if (tuft.y < camY - 20 || tuft.y > camY + CONFIG.VIEW_H + 20) continue;
    ctx.strokeStyle = light > 0.6 ? `rgb(${90 + tuft.hue},${125 + tuft.hue},60)` : '#26331f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tuft.x, tuft.y);
    ctx.lineTo(tuft.x - 3, tuft.y - tuft.tall);
    ctx.moveTo(tuft.x, tuft.y);
    ctx.lineTo(tuft.x + 3, tuft.y - tuft.tall - 2);
    ctx.stroke();
  }

  const drawables = [];
  for (const t of world.trees) drawables.push({ y: t.y, draw: () => drawPine(ctx, t, light, now) });
  for (const r of world.rocks) drawables.push({ y: r.y, draw: () => drawRock(ctx, r, light) });
  for (const b of world.bushes) drawables.push({ y: b.y, draw: () => drawBush(ctx, b, light) });
  for (const m of world.mushrooms) drawables.push({ y: m.y, draw: () => drawMushroom(ctx, m, light) });
  for (const w of world.walls) drawables.push({ y: w.y, draw: () => drawWall(ctx, w, light) });
  for (const f of world.fires) drawables.push({ y: f.y, draw: () => drawFire(ctx, f, light, now) });
  for (const wolf of state.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(ctx, wolf, light, now) });
  drawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, state.player, light, now) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  drawParticles(ctx, state);
  ctx.restore();

  // Night darkness + firelight, drawn in screen space.
  if (light < 0.85) {
    ctx.fillStyle = `rgba(6,10,30,${(0.85 - light) * 0.62})`;
    ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
    for (const fire of world.fires) {
      if (fire.fuel <= 0) continue;
      const sx = fire.x - camX;
      const sy = fire.y - camY;
      const flicker = 0.9 + 0.1 * Math.sin(now / 130) + 0.05 * Math.sin(now / 47);
      const radius = CONFIG.FIRE_LIGHT_RADIUS * flicker * (0.5 + fire.fuel / 200);
      const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, radius);
      glow.addColorStop(0, 'rgba(255,190,90,0.55)');
      glow.addColorStop(0.5, 'rgba(255,120,40,0.22)');
      glow.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sx - radius, sy - radius, radius * 2, radius * 2);
    }
    // A faint ring of light around the warden so they are never lost.
    const px = state.player.x - camX;
    const py = state.player.y - camY;
    const halo = ctx.createRadialGradient(px, py, 8, px, py, 120);
    halo.addColorStop(0, 'rgba(255,240,200,0.20)');
    halo.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(px - 120, py - 120, 240, 240);
  }

  // Rain streaks.
  if (clock.rain > 0.05) {
    ctx.strokeStyle = `rgba(180,200,230,${clock.rain * 0.5})`;
    ctx.lineWidth = 1;
    for (let i = 0; i < 90; i++) {
      const rx = (i * 137 + now * 0.35) % (CONFIG.VIEW_W + 40);
      const ry = (i * 211 + now * 0.9) % (CONFIG.VIEW_H + 40);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 16);
      ctx.stroke();
    }
  }

  // Hurt flash.
  if (state.player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(200,30,20,${state.player.hurtFlash * 0.5})`;
    ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  }
}

function drawPond(ctx, pond, light, now) {
  ctx.fillStyle = light > 0.6 ? '#3f7d8c' : '#16283a';
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = light > 0.6 ? 'rgba(220,240,250,0.5)' : 'rgba(140,180,220,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const rx = pond.rx * (0.3 + i * 0.22);
    const ry = pond.ry * (0.3 + i * 0.22);
    const wob = Math.sin(now / 900 + i) * 4;
    ctx.beginPath();
    ctx.ellipse(pond.x + wob, pond.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPine(ctx, tree, light, now) {
  if (tree.regrow > 0) {
    // A stump, regrowing.
    ctx.fillStyle = '#6b4a2f';
    ctx.beginPath();
    ctx.ellipse(tree.x, tree.y, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const sway = Math.sin(now / 1400 + tree.sway) * 2;
  const s = tree.size;
  ctx.fillStyle = '#5a3d24';
  ctx.fillRect(tree.x - 4 * s, tree.y - 14 * s, 8 * s, 18 * s);
  const greens = light > 0.6 ? ['#2e6b34', '#35803c', '#2a5c2e'] : ['#1d4023', '#22492a', '#1a3a20'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = greens[i];
    const w = (46 - i * 12) * s;
    const y = tree.y - (18 + i * 26) * s;
    ctx.beginPath();
    ctx.moveTo(tree.x + sway * (i + 1) * 0.4 - w / 2, y + 22 * s);
    ctx.lineTo(tree.x + sway * (i + 1) * 0.4, y - 8 * s);
    ctx.lineTo(tree.x + sway * (i + 1) * 0.4 + w / 2, y + 22 * s);
    ctx.closePath();
    ctx.fill();
  }
  // Chop marks when partly harvested.
  if (tree.wood < CONFIG.TREE_WOOD) {
    ctx.fillStyle = 'rgba(255,220,150,0.9)';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('×'.repeat(CONFIG.TREE_WOOD - tree.wood), tree.x - 8, tree.y - 6);
  }
}

function drawRock(ctx, rock, light) {
  if (rock.regrow > 0) {
    ctx.fillStyle = '#7a7a72';
    ctx.beginPath();
    ctx.ellipse(rock.x, rock.y, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.rot);
  ctx.fillStyle = light > 0.6 ? '#8d8d84' : '#55554e';
  ctx.beginPath();
  ctx.moveTo(-20 * rock.size, 6);
  ctx.lineTo(-12 * rock.size, -16 * rock.size);
  ctx.lineTo(10 * rock.size, -18 * rock.size);
  ctx.lineTo(22 * rock.size, 4);
  ctx.lineTo(8 * rock.size, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = light > 0.6 ? '#a9a9a0' : '#66665e';
  ctx.beginPath();
  ctx.moveTo(-12 * rock.size, -16 * rock.size);
  ctx.lineTo(10 * rock.size, -18 * rock.size);
  ctx.lineTo(4 * rock.size, -4);
  ctx.lineTo(-8 * rock.size, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBush(ctx, bush, light) {
  ctx.fillStyle = light > 0.6 ? '#2f6b2a' : '#1d4023';
  ctx.beginPath();
  ctx.arc(bush.x - 12, bush.y - 4, 13 * bush.size, 0, Math.PI * 2);
  ctx.arc(bush.x + 12, bush.y - 4, 13 * bush.size, 0, Math.PI * 2);
  ctx.arc(bush.x, bush.y - 14, 15 * bush.size, 0, Math.PI * 2);
  ctx.fill();
  if (bush.berries > 0) {
    ctx.fillStyle = '#d63a4a';
    for (let i = 0; i < bush.berries; i++) {
      const bx = bush.x - 14 + i * 11;
      const by = bush.y - 8 - (i % 2) * 8;
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMushroom(ctx, m, light) {
  if (m.taken) return;
  ctx.fillStyle = '#e8dcc8';
  ctx.fillRect(m.x - 2, m.y - 8, 4, 9);
  ctx.fillStyle = light > 0.6 ? '#c94f43' : '#8a322b';
  ctx.beginPath();
  ctx.arc(m.x, m.y - 8, 8 * m.size, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(m.x - 4, m.y - 13, 2, 2);
  ctx.fillRect(m.x + 2, m.y - 11, 2, 2);
}

function drawWall(ctx, wall, light) {
  ctx.fillStyle = light > 0.6 ? '#7a5a34' : '#4a3820';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(wall.x + i * 14 - 6, wall.y + 8);
    ctx.lineTo(wall.x + i * 14 - 6, wall.y - 26);
    ctx.lineTo(wall.x + i * 14, wall.y - 34);
    ctx.lineTo(wall.x + i * 14 + 6, wall.y - 26);
    ctx.lineTo(wall.x + i * 14 + 6, wall.y + 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = light > 0.6 ? '#8d6a3e' : '#57452a';
  ctx.fillRect(wall.x - 24, wall.y - 18, 48, 6);
}

function drawFire(ctx, fire, light, now) {
  // Stone ring.
  ctx.fillStyle = '#777';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(fire.x + Math.cos(a) * 20, fire.y + Math.sin(a) * 9, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = '#4a2f1a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(fire.x - 14, fire.y + 4);
  ctx.lineTo(fire.x + 14, fire.y - 2);
  ctx.moveTo(fire.x - 14, fire.y - 2);
  ctx.lineTo(fire.x + 14, fire.y + 4);
  ctx.stroke();
  if (fire.fuel <= 0) {
    ctx.fillStyle = 'rgba(120,120,120,0.8)';
    ctx.font = '12px sans-serif';
    ctx.fillText('cold — press F to stoke', fire.x - 52, fire.y - 34);
    return;
  }
  // Flames.
  const fl = 0.85 + 0.15 * Math.sin(now / 120) + 0.08 * Math.sin(now / 53);
  const h = 34 * fl * (0.5 + fire.fuel / 160);
  ctx.fillStyle = '#ff7a26';
  ctx.beginPath();
  ctx.moveTo(fire.x - 12, fire.y);
  ctx.quadraticCurveTo(fire.x - 14, fire.y - h * 0.7, fire.x, fire.y - h);
  ctx.quadraticCurveTo(fire.x + 14, fire.y - h * 0.7, fire.x + 12, fire.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.moveTo(fire.x - 7, fire.y);
  ctx.quadraticCurveTo(fire.x - 8, fire.y - h * 0.45, fire.x, fire.y - h * 0.62);
  ctx.quadraticCurveTo(fire.x + 8, fire.y - h * 0.45, fire.x + 7, fire.y);
  ctx.closePath();
  ctx.fill();
  // Embers.
  ctx.fillStyle = 'rgba(255,180,80,0.9)';
  for (let i = 0; i < 5; i++) {
    const ey = fire.y - ((now / 22 + i * 17) % 46);
    ctx.fillRect(fire.x - 10 + i * 5, ey, 2, 2);
  }
}

function drawWolf(ctx, wolf, light, now) {
  const bob = Math.sin(now / 180 + wolf.seed) * 2;
  const dir = wolf.x < 640 ? 1 : -1;
  ctx.save();
  ctx.translate(wolf.x, wolf.y + bob);
  if (wolf.flash > 0) ctx.globalAlpha = 0.6;
  // Body.
  ctx.fillStyle = light > 0.6 ? '#4a4442' : '#26222a';
  ctx.beginPath();
  ctx.ellipse(0, -12, 26, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head + ears.
  ctx.beginPath();
  ctx.arc(dir * 26, -22, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(dir * 20 - 4, -30);
  ctx.lineTo(dir * 22 - 2, -40);
  ctx.lineTo(dir * 26, -30);
  ctx.moveTo(dir * 28 - 2, -30);
  ctx.lineTo(dir * 32, -40);
  ctx.lineTo(dir * 34, -30);
  ctx.fill();
  // Snout.
  ctx.fillStyle = '#332f2e';
  ctx.beginPath();
  ctx.moveTo(dir * 30, -24);
  ctx.lineTo(dir * 42, -18);
  ctx.lineTo(dir * 30, -14);
  ctx.closePath();
  ctx.fill();
  // Tail.
  ctx.strokeStyle = light > 0.6 ? '#4a4442' : '#26222a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-24, -14);
  ctx.quadraticCurveTo(-38, -22 + bob, -34, -30);
  ctx.stroke();
  // Legs.
  ctx.lineWidth = 4;
  for (const lx of [-16, -6, 6, 16]) {
    ctx.beginPath();
    ctx.moveTo(lx, -6);
    ctx.lineTo(lx + Math.sin(now / 160 + lx) * 4, 0);
    ctx.stroke();
  }
  // Ember eyes — the tell in the dark.
  ctx.fillStyle = wolf.state === 'stalk' ? '#ffb347' : '#ff4a3d';
  ctx.beginPath();
  ctx.arc(dir * 28, -24, 2.4, 0, Math.PI * 2);
  ctx.arc(dir * 23, -24, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Health bar when hurt.
  if (wolf.hp < wolf.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(wolf.x - 22, wolf.y - 48, 44, 5);
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(wolf.x - 22, wolf.y - 48, 44 * (wolf.hp / wolf.maxHp), 5);
  }
}

function drawPlayer(ctx, player, light, now) {
  const bob = player.moving ? Math.sin(now / 120) * 2 : Math.sin(now / 600) * 1;
  ctx.save();
  ctx.translate(player.x, player.y + bob);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 2 - bob, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = light > 0.6 ? '#3d6b4f' : '#2c4a37';
  ctx.beginPath();
  ctx.moveTo(-11, 0);
  ctx.lineTo(-8, -26);
  ctx.quadraticCurveTo(0, -32, 8, -26);
  ctx.lineTo(11, 0);
  ctx.closePath();
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#2c4a37';
  ctx.beginPath();
  ctx.arc(0, -30, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(player.facing * 2, -29, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Axe, raised while swinging.
  const swing = player.swingTimer > 0 ? (0.22 - player.swingTimer) / 0.22 : 0;
  const armAngle = -0.9 - swing * 1.6;
  ctx.save();
  ctx.translate(player.facing * 10, -20);
  ctx.rotate(armAngle * player.facing);
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(player.facing * 16, -6);
  ctx.stroke();
  ctx.fillStyle = '#b8c4cc';
  ctx.beginPath();
  ctx.moveTo(player.facing * 16, -12);
  ctx.lineTo(player.facing * 24, -6);
  ctx.lineTo(player.facing * 16, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // Gather progress ring.
  if (player.gatherTarget && player.gatherProgress > 0) {
    const t = player.gatherTarget.item;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(t.x, t.y - 34, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(t.x, t.y - 34, 16, -Math.PI / 2, -Math.PI / 2 + player.gatherProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Floating pickup texts.
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

export function drawHUD(ctx, state) {
  const { player, clock } = state;
  const W = CONFIG.VIEW_W;
  // Top bar.
  ctx.fillStyle = 'rgba(12,18,12,0.72)';
  roundRect(ctx, 12, 10, 560, 86, 12);
  ctx.fill();
  ctx.fillStyle = 'rgba(12,18,12,0.72)';
  roundRect(ctx, W - 322, 10, 310, 86, 12);
  ctx.fill();

  ctx.fillStyle = '#f4ead2';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('EMBERVALE', 26, 34);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#cfe3b8';
  ctx.fillText(`Day ${clock.day}  •  ${timeLabel(clock)}  •  ${isNight(clock) ? 'NIGHT — wolves hunt' : 'DAY — gather & build'}`, 26, 54);

  // Health + hunger bars.
  drawBar(ctx, 26, 64, 220, 12, player.hp / 100, '#e5484d', 'HP');
  drawBar(ctx, 256, 64, 220, 12, player.hunger / 100, '#f5a524', 'FOOD');
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#f4ead2';
  ctx.fillText(`${Math.round(player.hp)}`, 26, 92);
  ctx.fillText(`${Math.round(player.hunger)}`, 256, 92);

  // Day/night dial.
  const cx = W - 296;
  const cy = 52;
  ctx.fillStyle = '#1d2b45';
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f4ead2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.stroke();
  const ang = -Math.PI / 2 + clock.time * Math.PI * 2;
  const dotX = cx + Math.cos(ang) * 17;
  const dotY = cy + Math.sin(ang) * 17;
  ctx.fillStyle = isNight(clock) ? '#e8e4c8' : '#ffd23f';
  ctx.beginPath();
  ctx.arc(dotX, dotY, 6, 0, Math.PI * 2);
  ctx.fill();
  // The dial alone marks day/night here; the left panel already spells out
  // the day number and DAY/NIGHT in words, so no text crowds the dial.

  // Inventory.
  const items = [
    ['🪵', player.wood, 'wood'],
    ['🪨', player.stone, 'stone'],
    ['🫐', player.berry, 'berries'],
    ['🍲', player.meal, 'meals'],
    ['🐺', player.pelts, 'pelts'],
  ];
  ctx.font = 'bold 16px sans-serif';
  let ix = W - 246;
  for (const [icon, count] of items) {
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    roundRect(ctx, ix - 6, 26, 44, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(icon, ix, 44);
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(String(count), ix + 2, 62);
    ctx.font = 'bold 16px sans-serif';
    ix += 48;
  }

  // Score line.
  ctx.fillStyle = '#f4ead2';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(`Score ${state.score}   •   Wolves driven off ${state.wolvesDown}   •   Built ${player.built}`, 26, 118);

  // Context prompt.
  if (state.message) {
    ctx.fillStyle = 'rgba(12,18,12,0.78)';
    const mw = ctx.measureText(state.message).width + 28;
    roundRect(ctx, (W - mw) / 2, CONFIG.VIEW_H - 96, mw, 30, 10);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, W / 2, CONFIG.VIEW_H - 76);
    ctx.textAlign = 'left';
  }

  // Controls footer.
  ctx.fillStyle = 'rgba(12,18,12,0.6)';
  roundRect(ctx, 12, CONFIG.VIEW_H - 36, 760, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#d8e6c8';
  ctx.font = '12px sans-serif';
  ctx.fillText('WASD move  •  hold SPACE gather / click swing axe  •  E eat berry  •  Q eat meal  •  1 campfire  •  2 wall  •  3 cook  •  F stoke fire', 22, CONFIG.VIEW_H - 19);
}

function drawBar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.02) {
    roundRect(ctx, x + 1, y + 1, (w - 2) * clamp(frac, 0, 1), h - 2, 5);
    ctx.fill();
  }
  ctx.fillStyle = '#f4ead2';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText(label, x + 4, y + h - 3);
}

export function drawTitle(ctx, state, now) {
  drawWorld(ctx, state, now);
  ctx.fillStyle = 'rgba(8,12,20,0.55)';
  ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERVALE', CONFIG.VIEW_W / 2, 190);
  ctx.fillStyle = '#f4ead2';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('Last Hearth of the Vale', CONFIG.VIEW_W / 2, 232);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#d8e6c8';
  const lines = [
    'Gather wood, stone and berries by day. Raise a campfire and walls before dark.',
    'When night falls the ash wolves come. Eat to stay strong. Survive as many days as you can.',
    '',
    'WASD move   •   hold SPACE to gather   •   click to swing your axe',
    'E eat a berry   •   Q eat a meal   •   1 campfire   •   2 wall   •   3 cook   •   F stoke the fire',
  ];
  lines.forEach((line, i) => ctx.fillText(line, CONFIG.VIEW_W / 2, 300 + i * 28));
  const pulse = 0.6 + 0.4 * Math.sin(now / 350);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('— Press ENTER to survive —', CONFIG.VIEW_W / 2, 500);
  ctx.globalAlpha = 1;
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#9db08a';
  ctx.fillText('An original survival game. All art drawn in code. No downloads, no network.', CONFIG.VIEW_W / 2, 560);
  ctx.textAlign = 'left';
}

export function drawGameOver(ctx, state, now) {
  drawWorld(ctx, state, now);
  ctx.fillStyle = 'rgba(10,6,8,0.72)';
  ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e5484d';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('THE VALE CLAIMS ANOTHER', CONFIG.VIEW_W / 2, 220);
  ctx.fillStyle = '#f4ead2';
  ctx.font = '22px Georgia, serif';
  ctx.fillText(`You survived ${state.clock.day - 1} ${state.clock.day - 1 === 1 ? 'day' : 'days'} — score ${state.score}`, CONFIG.VIEW_W / 2, 280);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#d8e6c8';
  ctx.fillText(`Gathered ${state.player.gathered} resources  •  Cooked ${state.player.cooked} meals  •  Built ${state.player.built} things  •  Drove off ${state.wolvesDown} wolves`, CONFIG.VIEW_W / 2, 322);
  const pulse = 0.6 + 0.4 * Math.sin(now / 350);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Press R to try again', CONFIG.VIEW_W / 2, 400);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}
