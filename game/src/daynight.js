// Day and night: one clock drives the sky, the light, the weather and
// when the wolves come out. Day is for gathering, night is for surviving.
import { CONFIG } from './config.js';

export function createClock() {
  return { time: 0.06, day: 1, rain: 0, rainTarget: 0, rainTimer: 26 };
}

export function isNight(clock) {
  return clock.time >= CONFIG.DAY_FRACTION;
}

export function dayProgress(clock) {
  return clock.time;
}

export function advanceClock(clock, dt) {
  clock.time += dt / CONFIG.DAY_SECONDS;
  if (clock.time >= 1) {
    clock.time -= 1;
    clock.day += 1;
    clock.rainTarget = Math.random() < 0.35 ? 1 : 0;
    clock.rainTimer = 20 + Math.random() * 30;
    return true;
  }
  clock.rainTimer -= dt;
  if (clock.rainTimer <= 0) {
    clock.rainTarget = clock.rainTarget > 0 ? 0 : Math.random() < 0.3 ? 1 : 0;
    clock.rainTimer = 18 + Math.random() * 30;
  }
  const target = clock.rainTarget;
  clock.rain += (target - clock.rain) * Math.min(1, dt * 0.25);
  return false;
}

// 0 = pitch dark, 1 = full daylight. Dawn and dusk ramp smoothly.
export function daylight(clock) {
  const t = clock.time;
  const dayEnd = CONFIG.DAY_FRACTION;
  if (t < 0.04) return 0.12 + (t / 0.04) * 0.25;
  if (t < 0.1) return 0.37 + ((t - 0.04) / 0.06) * 0.63;
  if (t < dayEnd - 0.06) return 1;
  if (t < dayEnd) return 1 - ((t - (dayEnd - 0.06)) / 0.06) * 0.75;
  if (t < dayEnd + 0.05) return 0.25 - ((t - dayEnd) / 0.05) * 0.13;
  if (t < 0.94) return 0.12;
  return 0.12 + ((t - 0.94) / 0.06) * 0.25;
}

export function skyColors(clock) {
  const light = daylight(clock);
  const night = 1 - light;
  return {
    light,
    top: mixColor([58, 110, 165], [8, 12, 34], night),
    horizon: mixColor([168, 205, 225], [28, 30, 62], night),
    sun: isNight(clock) ? 'moon' : 'sun',
  };
}

function mixColor(a, b, t) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t));
}

export function timeLabel(clock) {
  const hours = 6 + clock.time * 24;
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours % 1) * 60);
  const hh = String(h).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  return `${hh}:${mm}`;
}
