// Sky Courier — the expansion: two more sorties, a pilot's logbook, and the
// extra sky, sea and ground dressing that makes every route look like its own
// place. Everything here is additive: the three original missions, the
// physics and the painter keep working exactly as they did.

import { MISSIONS, PALETTES } from './settings.js';

// --- two new sorties ------------------------------------------------------
// Dawn Rescue threads the peaks in low fog with a medical kit aboard; Sunset
// Coast runs the golden hour down the fishing villages with food and mail.
// Ring heights stay clear of the volcano peak (132 m at x 2100): the nearest
// rings sit at x 1700 and x 2400, where the ground is near sea level.

export const EXTRA_PALETTES = {
  dawn: {
    skyTop: '#4c3f6e', skyMid: '#d97a68', skyLow: '#f7c98b',
    sun: '#ffd9a0', sunGlow: 'rgba(255, 217, 160, 0.4)',
    sea: '#5d4f6e', seaDeep: '#3c3252', wave: 'rgba(255, 220, 200, 0.3)',
    far: '#8a6a8a', near: '#6a5068',
    grass: '#55744a', grassDry: '#8a7a4a', rock: '#6a5a52', sand: '#c2a878',
    cloud: 'rgba(255, 220, 200, 0.6)',
    ring: '#ffb400', ringNext: '#ffd94d', ringDone: '#3ddc84',
    runway: '#3c4148', runwayMark: '#f2f2e8', light: '#ffdf6b',
  },
  sunset: {
    skyTop: '#2e2a5e', skyMid: '#d95f43', skyLow: '#ff9e57',
    sun: '#ff7a3c', sunGlow: 'rgba(255, 122, 60, 0.45)',
    sea: '#7a3a3a', seaDeep: '#452230', wave: 'rgba(255, 190, 130, 0.32)',
    far: '#6a4a6a', near: '#54384f',
    grass: '#4d6a44', grassDry: '#7a6a40', rock: '#5f4f45', sand: '#c2a878',
    cloud: 'rgba(255, 170, 120, 0.6)',
    ring: '#ffb400', ringNext: '#ffd94d', ringDone: '#3ddc84',
    runway: '#33363d', runwayMark: '#e8e4d4', light: '#ffdf6b',
  },
};

export const EXTRA_MISSIONS = [
  {
    id: 'dawn',
    name: 'Dawn Rescue',
    blurb: 'Dawn, low fog over the peaks: fly the medical kit to the mountain clinic, then land at Paloma.',
    difficulty: 'Medium',
    palette: 'dawn',
    wind: 3,
    gust: 5,
    fuel: 95,
    cargo: 'MEDICAL KIT',
    rings: [
      { x: 950, y: 170 },
      { x: 1700, y: 200 },
      { x: 2400, y: 180 },
      { x: 3100, y: 160 },
      { x: 3850, y: 200 },
      { x: 4600, y: 170 },
    ],
  },
  {
    id: 'coast',
    name: 'Sunset Coast',
    blurb: 'A golden-hour run down the coast: food and mail for the fishing villages, then land at Paloma.',
    difficulty: 'Easy',
    palette: 'sunset',
    wind: -3,
    gust: 2,
    fuel: 100,
    cargo: 'FOOD & MAIL',
    rings: [
      { x: 1000, y: 150 },
      { x: 1800, y: 190 },
      { x: 2600, y: 140 },
      { x: 3400, y: 180 },
      { x: 4250, y: 150 },
    ],
  },
];

/** Wire the new sorties and palettes into the game, and label every cargo. */
export function registerExpansion() {
  Object.assign(PALETTES, EXTRA_PALETTES);
  for (const mission of EXTRA_MISSIONS) MISSIONS.push(mission);
  const cargoById = {
    hop: 'PARCELS & MAIL',
    storm: 'SPARE PARTS',
    night: 'OVERNIGHT MAIL',
    dawn: 'MEDICAL KIT',
    coast: 'FOOD & MAIL',
  };
  for (const mission of MISSIONS) mission.cargo = cargoById[mission.id] ?? 'PARCELS';
}

// --- the title screen's card row ------------------------------------------
// Five cards in one row; the painter and the click handler share this geometry.

export const TITLE_CARDS = { w: 208, gap: 16, h: 152, yFrac: 0.36 };

export function cardRect(i, W, H) {
  const total = TITLE_CARDS.w * 5 + TITLE_CARDS.gap * 4;
  return {
    x: W / 2 - total / 2 + i * (TITLE_CARDS.w + TITLE_CARDS.gap),
    y: H * TITLE_CARDS.yFrac,
    w: TITLE_CARDS.w,
    h: TITLE_CARDS.h,
  };
}

// --- the pilot's logbook ---------------------------------------------------
// One small record in local storage: how many sorties were delivered, the
// career score, and the best total per route. The title screen and the
// DELIVERED screen both read it, so progress is visible everywhere.

export const LOG_KEY = 'skycourier.log.v1';

export function readLog() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(LOG_KEY) ?? '{}') || {};
    return {
      deliveries: parsed.deliveries ?? 0,
      career: parsed.career ?? 0,
      best: parsed.best ?? {},
    };
  } catch {
    return { deliveries: 0, career: 0, best: {} };
  }
}

export function noteDelivery(log, mission, total) {
  log.deliveries += 1;
  log.career += total;
  if (total > (log.best[mission.id] ?? 0)) log.best[mission.id] = total;
  try {
    window.localStorage.setItem(LOG_KEY, JSON.stringify(log));
  } catch {
    // Storage can be off: the logbook then lasts this visit only.
  }
}

export function logLine(log) {
  if (!log || log.deliveries === 0) return 'PILOT LOG — no deliveries yet. The logbook is waiting for its first stamp.';
  const bestRoute = Object.entries(log.best).sort((a, b) => b[1] - a[1])[0];
  const bestText = bestRoute ? ` · best route ${bestRoute[1]}` : '';
  return `PILOT LOG — ${log.deliveries} ${log.deliveries === 1 ? 'delivery' : 'deliveries'} · career ${log.career}${bestText}`;
}

// --- sky dressing -----------------------------------------------------------

/** A wider halo round the sun or moon, plus slow high cirrus on its own layer. */
export function drawCirrus(ctx, W, H, palette, time, camera) {
  const sunX = W * 0.78;
  const sunY = H * 0.2;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 170);
  halo.addColorStop(0, palette.sunGlow);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 170, sunY - 170, 340, 340);
  // Cirrus: long thin streaks, drifting slower than the world scrolls.
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  for (let i = 0; i < 9; i += 1) {
    const span = W + 420;
    const cx = (((i * 397 + time * 4 - camera.x * 0.12) % span) + span) % span - 210;
    const cy = H * (0.05 + (i % 4) * 0.055);
    const w = 130 + (i % 3) * 70;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w, 5 + (i % 3) * 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Sun glitter: a sparkling column on the water under the low sun. */
export function drawSeaGlitter(ctx, toX, toY, W, H, palette, time) {
  if (palette === PALETTES.night) return;
  const seaTop = toY(0);
  if (seaTop >= H - 4) return;
  const cx = W * 0.78;
  for (let i = 0; i < 16; i += 1) {
    const spread = 14 + i * 5;
    const sx = cx + Math.sin(i * 2.3 + time * 0.9) * spread;
    const sy = seaTop + 10 + i * 8;
    if (sy >= H) continue;
    const tw = 0.25 + 0.55 * Math.abs(Math.sin(time * 1.7 + i * 1.3));
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(sx - 2, sy - 1, 4 + (i % 3), 2);
  }
  ctx.globalAlpha = 1;
}

/** Low puffs skimming the sea, nearer than the islands, so they scroll faster. */
export function drawLowPuffs(ctx, toX, toY, W, H, palette, time, scale) {
  ctx.fillStyle = palette.cloud;
  ctx.globalAlpha = 0.28;
  for (let i = 0; i < 7; i += 1) {
    const wx = (((i * 911 + time * 9) % 6000) + 6000) % 6000;
    const px = toX(wx);
    if (px < -160 || px > W + 160) continue;
    const py = toY(28 + (i % 3) * 22);
    const s = (34 + (i % 4) * 12) * scale * 0.42;
    ctx.beginPath();
    ctx.ellipse(px, py, s, s * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// --- ground dressing --------------------------------------------------------
// Houses with lit windows and pine trees on the grassy islands. Placement is
// a pure function of the bump, so the same seed always builds the same villages.

function hash01(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export function drawDressing(ctx, frame, toX, toY, scale) {
  const { islands, mission, time } = frame;
  const palette = PALETTES[mission.palette];
  const litWindows = mission.palette !== 'day';
  for (let b = 0; b < islands.bumps.length; b += 1) {
    const bump = islands.bumps[b];
    if (bump.kind !== 'palm' && bump.kind !== 'light') continue;
    // Three houses per grassy island, clear of the strips.
    for (let i = 0; i < 3; i += 1) {
      const x = bump.centre + (hash01(b * 17 + i * 5 + 1) - 0.5) * bump.half * 1.3;
      const y = islands.heightAt(x);
      if (y < 8) continue;
      const px = toX(x);
      const py = toY(y);
      if (px < -30 || px > ctx.canvas.width + 30) continue;
      const w = 15 * scale * 0.5;
      const h = 10 * scale * 0.5;
      ctx.fillStyle = '#e8dcc0';
      ctx.fillRect(px - w / 2, py - h, w, h);
      ctx.fillStyle = '#a34d2d';
      ctx.beginPath();
      ctx.moveTo(px - w / 2 - 2, py - h);
      ctx.lineTo(px, py - h - 7 * scale * 0.5);
      ctx.lineTo(px + w / 2 + 2, py - h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = litWindows ? '#ffd94d' : '#2a3542';
      ctx.fillRect(px - w / 4, py - h + 3, 3, 3);
      ctx.fillRect(px + w / 8, py - h + 3, 3, 3);
    }
    // Pines along the ridge, taller than the palms.
    for (let i = 0; i < 5; i += 1) {
      const x = bump.centre + (hash01(b * 23 + i * 7 + 3) - 0.5) * bump.half * 1.5;
      const y = islands.heightAt(x);
      if (y < 10) continue;
      const px = toX(x);
      const py = toY(y);
      if (px < -20 || px > ctx.canvas.width + 20) continue;
      const s = (11 + hash01(b * 31 + i) * 7) * scale * 0.5;
      ctx.fillStyle = '#2c5a34';
      for (let tier = 0; tier < 3; tier += 1) {
        const tw = s * (1 - tier * 0.26);
        const ty = py - s * 0.28 - tier * s * 0.3;
        ctx.beginPath();
        ctx.moveTo(px - tw / 2, ty);
        ctx.lineTo(px, ty - s * 0.42);
        ctx.lineTo(px + tw / 2, ty);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#5a4632';
      ctx.fillRect(px - 1, py - s * 0.28, 2, s * 0.28);
    }
  }
}

// --- runway dressing --------------------------------------------------------
// Approach lights: a ladder of glowing bars leading into Paloma Field, so a
// night or dusk approach reads from far away.

export function drawApproachLights(ctx, toX, toY, palette, mission, time) {
  if (mission.palette === 'day') return;
  const strip = { from: 5280, to: 5720, top: 26 };
  for (let i = 0; i < 5; i += 1) {
    const wx = strip.from - 60 - i * 62;
    const wy = strip.top + 30 - i * 8;
    const px = toX(wx);
    const py = toY(wy);
    if (px < -30 || px > ctx.canvas.width + 30) continue;
    const pulse = 0.75 + 0.25 * Math.sin(time * 3 + i);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = palette.light;
    ctx.shadowColor = palette.light;
    ctx.shadowBlur = 12;
    ctx.fillRect(px - 7, py - 2, 14, 4);
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;
}

// --- weather: dawn fog ------------------------------------------------------

export function drawFog(ctx, W, H, palette, time) {
  if (palette !== PALETTES.dawn) return;
  ctx.fillStyle = 'rgba(255, 226, 200, 0.13)';
  for (let i = 0; i < 4; i += 1) {
    const span = W * 1.4;
    const cx = (((i * 521 + time * 11) % span) + span) % span - W * 0.2;
    const cy = H * (0.52 + i * 0.13);
    ctx.beginPath();
    ctx.ellipse(cx, cy, W * 0.42, 22 + i * 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 226, 200, 0.07)';
  ctx.beginPath();
  ctx.ellipse(W * 0.5, H * 0.3, W * 0.5, 14, 0, 0, Math.PI * 2);
  ctx.fill();
}

// --- speed ------------------------------------------------------------------
// Streaks behind the plane at cruise: short white lines, longer and brighter
// the faster the courier flies, so speed is visible even in a still frame.

export function drawStreaks(ctx, toX, toY, plane, time, scale) {
  if (plane.speed < 45 || plane.grounded) return;
  const vx = Math.cos(plane.pitch) * plane.speed;
  const vy = Math.sin(plane.pitch) * plane.speed;
  const len = Math.hypot(vx, vy) || 1;
  const ux = vx / len;
  const uy = vy / len;
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 12; i += 1) {
    const seed = i * 131.7;
    const phase = (time * 2.4 + seed) % 1;
    const behind = 34 + phase * 170;
    const side = Math.sin(seed) * 30;
    const bx = plane.x - ux * behind - uy * side;
    const by = plane.y - uy * behind + ux * side;
    const tail = 14 + phase * 34;
    ctx.globalAlpha = (1 - phase) * 0.5;
    ctx.beginPath();
    ctx.moveTo(toX(bx), toY(by));
    ctx.lineTo(toX(bx - ux * tail), toY(by - uy * tail));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
