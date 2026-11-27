// Sky Courier — the painter: one canvas, one coherent style, every frame.
// The world is metres, x right, y up; the screen is pixels, y down. The camera
// follows the plane with a lookahead, and the instruments are lit dials, not
// drawings of dials: every needle moves with the plane it measures.

import { MISSIONS, PALETTES, RUNWAYS, WORLD } from './settings.js';
import {
  cardRect, drawApproachLights, drawCirrus, drawDressing, drawFog,
  drawLowPuffs, drawSeaGlitter, drawStreaks, logLine,
} from './expansion.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_COMPLETE = 'complete';
export const SCREEN_CRASHED = 'crashed';

/** A camera that trails the plane, looking ahead of its nose, never jerking. */
export function makeCamera() {
  const cam = { x: 0, y: 0, ready: false };
  return {
    /** Ease the view toward the plane; scale is pixels per metre. */
    follow(plane, viewWidth, viewHeight, scale) {
      const lookX = plane.x + plane.groundSpeed * 0.9 - viewWidth * 0.32;
      const lookY = plane.y - viewHeight * 0.42;
      if (!cam.ready) {
        cam.x = lookX;
        cam.y = lookY;
        cam.ready = true;
        return;
      }
      cam.x += (lookX - cam.x) * 0.045;
      cam.y += (lookY - cam.y) * 0.06;
      cam.x = Math.max(0, Math.min(WORLD.width - viewWidth, cam.x));
      cam.y = Math.max(-40, Math.min(260, cam.y));
    },
    get x() {
      return cam.x;
    },
    get y() {
      return cam.y;
    },
  };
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

/** One frame of the game, drawn over the whole canvas. */
export function drawFrame(ctx, frame) {
  const { canvas, islands, plane, mission, time, screen, best, toast, windNow, camera } = frame;
  const palette = PALETTES[mission.palette];
  const W = canvas.width;
  const H = canvas.height;
  const viewH = frame.viewHeight || WORLD.viewHeight;
  const scale = H / viewH;
  const viewW = W / scale;
  const toX = (wx) => (wx - camera.x) * scale;
  const toY = (wy) => H - (wy - camera.y) * scale;

  // --- sky ---------------------------------------------------------------
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, palette.skyTop);
  sky.addColorStop(0.55, palette.skyMid);
  sky.addColorStop(1, palette.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Sun or moon, low over the sea to the east.
  const sunX = W * 0.78;
  const sunY = H * 0.2;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 90);
  glow.addColorStop(0, palette.sunGlow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 90, sunY - 90, 180, 180);
  ctx.fillStyle = palette.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fill();

  // A wider halo and slow high cirrus on their own layer.
  drawCirrus(ctx, W, H, palette, time, camera);

  // Stars, only after dark.
  if (mission.palette === 'night') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 60; i += 1) {
      const sx = ((i * 173.3) % 1000) / 1000 * W;
      const sy = ((i * 311.7) % 1000) / 1000 * H * 0.45;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.3 + i));
      ctx.globalAlpha = tw * 0.9;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // Clouds, drifting slowly across the chain, wrapping at the world's edge.
  ctx.fillStyle = palette.cloud;
  for (const cloud of islands.clouds) {
    const wx = (((cloud.x + time * cloud.drift) % WORLD.width) + WORLD.width) % WORLD.width;
    const cx = toX(wx);
    if (cx < -180 || cx > W + 180) continue;
    const cy = toY(cloud.y);
    const s = cloud.size * scale * 0.42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, s, s * 0.32, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + s * 0.6, cy + 4, s * 0.7, s * 0.26, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - s * 0.6, cy + 5, s * 0.65, s * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far mountains, a darker silhouette behind the islands.
  ctx.fillStyle = palette.far;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let sx = 0; sx <= W; sx += 8) {
    const wx = camera.x * 0.5 + sx / scale;
    const h = 60 + 46 * Math.sin(wx * 0.004 + 2.1) + 22 * Math.sin(wx * 0.011);
    ctx.lineTo(sx, toY(h * 0.55));
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  // --- sea -----------------------------------------------------------------
  const seaTop = toY(0);
  const sea = ctx.createLinearGradient(0, seaTop, 0, H);
  sea.addColorStop(0, palette.sea);
  sea.addColorStop(1, palette.seaDeep);
  ctx.fillStyle = sea;
  ctx.fillRect(0, seaTop, W, H - seaTop);
  ctx.strokeStyle = palette.wave;
  ctx.lineWidth = 1.5;
  for (let row = 0; row < 3; row += 1) {
    const wy = seaTop + 14 + row * 26;
    ctx.beginPath();
    for (let sx = 0; sx <= W; sx += 14) {
      const wx = camera.x + sx / scale;
      const yy = wy + Math.sin(wx * 0.05 + time * 1.6 + row * 2) * 3;
      if (sx === 0) ctx.moveTo(sx, yy);
      else ctx.lineTo(sx, yy);
    }
    ctx.stroke();
  }
  // Sun glitter on the water, and low puffs skimming the sea.
  drawSeaGlitter(ctx, toX, toY, W, H, palette, time);
  drawLowPuffs(ctx, toX, toY, W, H, palette, time, scale);

  // --- terrain -------------------------------------------------------------
  ctx.beginPath();
  ctx.moveTo(toX(0), toY(islands.heightAt(0)));
  const step = 6 / scale;
  for (let wx = 0; wx <= WORLD.width; wx += Math.max(4, step)) {
    ctx.lineTo(toX(wx), toY(islands.heightAt(wx)));
  }
  ctx.lineTo(toX(WORLD.width), H);
  ctx.lineTo(toX(0), H);
  ctx.closePath();
  ctx.fillStyle = palette.rock;
  ctx.fill();
  // Grass on the hilltops: a second pass, only where the ground is above the sea.
  ctx.beginPath();
  ctx.moveTo(toX(0), toY(islands.heightAt(0)));
  for (let wx = 0; wx <= WORLD.width; wx += Math.max(4, step)) {
    ctx.lineTo(toX(wx), toY(islands.heightAt(wx)));
  }
  ctx.lineTo(toX(WORLD.width), toY(islands.heightAt(WORLD.width)) + 16 * scale);
  for (let wx = WORLD.width; wx >= 0; wx -= Math.max(4, step)) {
    ctx.lineTo(toX(wx), toY(islands.heightAt(wx)) + 16 * scale);
  }
  ctx.closePath();
  ctx.fillStyle = palette.grass;
  ctx.fill();
  // Sand ticks where the land meets the water, one per shore sample.
  ctx.fillStyle = palette.sand;
  for (let wx = 0; wx <= WORLD.width; wx += Math.max(4, step)) {
    if (islands.heightAt(wx) < 4) {
      ctx.fillRect(toX(wx) - 2, toY(2) - 1, 5, 3);
    }
  }

  // Palms on the grassy islands.
  ctx.strokeStyle = '#3d6b2f';
  ctx.fillStyle = '#4d8a3a';
  ctx.lineWidth = 2;
  for (const palm of islands.palms) {
    const px = toX(palm.x);
    const py = toY(palm.y);
    if (px < -20 || px > W + 20) continue;
    const s = palm.size * scale * 0.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + palm.lean * s * 2, py - s * 0.7, px + palm.lean * s * 3, py - s);
    ctx.stroke();
    for (let f = 0; f < 5; f += 1) {
      const a = -0.4 - f * 0.45 + palm.lean;
      ctx.beginPath();
      ctx.moveTo(px + palm.lean * s * 3, py - s);
      ctx.quadraticCurveTo(
        px + palm.lean * s * 3 + Math.cos(a) * s * 0.7,
        py - s + Math.sin(a) * s * 0.7,
        px + palm.lean * s * 3 + Math.cos(a) * s * 1.1,
        py - s + Math.sin(a) * s * 1.1 + s * 0.25,
      );
      ctx.stroke();
    }
  }

  // Houses with lit windows and pines on the grassy islands.
  drawDressing(ctx, frame, toX, toY, scale);

  // The lighthouse on its island, sweeping its beam after dark.
  {
    const lx = toX(islands.light.x);
    const ly = toY(islands.light.y);
    if (lx > -40 && lx < W + 40) {
      ctx.fillStyle = '#e8e2d2';
      ctx.fillRect(lx - 4, ly - 26 * scale * 0.5, 8, 26 * scale * 0.5);
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(lx - 4, ly - 26 * scale * 0.5, 8, 6);
      ctx.fillRect(lx - 4, ly - 14 * scale * 0.5, 8, 5);
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(lx, ly - 26 * scale * 0.5 - 2, 4, 0, Math.PI * 2);
      ctx.fill();
      if (mission.palette !== 'day') {
        const sweep = time * 0.7;
        const beam = ctx.createLinearGradient(lx, ly - 14, lx + Math.cos(sweep) * 260, ly - 14 + Math.sin(sweep) * 60);
        beam.addColorStop(0, 'rgba(255, 233, 168, 0.35)');
        beam.addColorStop(1, 'rgba(255, 233, 168, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(lx, ly - 14);
        ctx.lineTo(lx + Math.cos(sweep) * 260, ly - 14 + Math.sin(sweep) * 60 - 26);
        ctx.lineTo(lx + Math.cos(sweep) * 260, ly - 14 + Math.sin(sweep) * 60 + 26);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // The volcano, breathing smoke.
  {
    const vx = toX(islands.volcano.x);
    const vy = toY(islands.volcano.y);
    if (vx > -60 && vx < W + 60) {
      ctx.fillStyle = 'rgba(200, 200, 200, 0.5)';
      for (let p = 0; p < 4; p += 1) {
        const age = (time * 0.35 + p * 0.25) % 1;
        ctx.beginPath();
        ctx.arc(vx + age * 26 - 8, vy - 8 - age * 44, 5 + age * 12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ff7a3c';
      ctx.beginPath();
      ctx.ellipse(vx, vy - 2, 7, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // --- runways ---------------------------------------------------------------
  drawRunway(ctx, toX, toY, RUNWAYS.west, palette, mission, time, 'KESTREL');
  drawRunway(ctx, toX, toY, RUNWAYS.east, palette, mission, time, 'PALOMA');
  // The approach-light ladder into Paloma, glowing after dark.
  drawApproachLights(ctx, toX, toY, palette, mission, time);

  // --- rings -------------------------------------------------------------------
  for (let i = 0; i < mission.rings.length; i += 1) {
    const ring = mission.rings[i];
    const rx = toX(ring.x);
    const ry = toY(ring.y);
    if (rx < -80 || rx > W + 80) continue;
    const done = plane.collected[i];
    const next = !done && mission.rings.slice(0, i).every((_, j) => plane.collected[j]);
    const r = 34 * scale;
    ctx.lineWidth = 5;
    ctx.strokeStyle = done ? palette.ringDone : next ? palette.ringNext : palette.ring;
    ctx.globalAlpha = done ? 0.45 : 1;
    if (next) {
      ctx.shadowColor = palette.ringNext;
      ctx.shadowBlur = 18 + 8 * Math.sin(time * 4);
    }
    ctx.beginPath();
    ctx.arc(rx, ry, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    // The chevron points the way through.
    ctx.fillStyle = done ? palette.ringDone : palette.ringNext;
    ctx.beginPath();
    ctx.moveTo(rx + r * 0.45, ry);
    ctx.lineTo(rx - r * 0.1, ry - r * 0.35);
    ctx.lineTo(rx - r * 0.1, ry + r * 0.35);
    ctx.closePath();
    ctx.fill();
    if (done) {
      ctx.strokeStyle = palette.ringDone;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(rx - r * 0.4, ry);
      ctx.lineTo(rx - r * 0.1, ry + r * 0.3);
      ctx.lineTo(rx + r * 0.45, ry - r * 0.3);
      ctx.stroke();
    }
  }

  // An arrow at the screen's edge, pointing at the next ring when it is off-screen.
  const nextRing = mission.rings.find((_, i) => !plane.collected[i]);
  if (nextRing && screen === SCREEN_PLAY) {
    const rx = toX(nextRing.x);
    const ry = toY(nextRing.y);
    if (rx < 40 || rx > W - 40 || ry < 60 || ry > H - 60) {
      const ax = Math.max(50, Math.min(W - 50, rx));
      const ay = Math.max(90, Math.min(H - 90, ry));
      const dist = Math.round(Math.hypot(nextRing.x - plane.x, nextRing.y - plane.y));
      ctx.fillStyle = palette.ringNext;
      ctx.beginPath();
      ctx.moveTo(ax + (rx < 40 ? -18 : rx > W - 40 ? 18 : 0), ay);
      ctx.lineTo(ax, ay - 12);
      ctx.lineTo(ax, ay + 12);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${dist} m`, ax, ay + 28);
    }
  }

  // --- the aeroplane ------------------------------------------------------------
  // Dawn fog veils the world, and the streaks show the speed, before the plane.
  drawFog(ctx, W, H, palette, time);
  drawStreaks(ctx, toX, toY, plane, time, scale);
  drawPlane(ctx, toX, toY, plane, mission, time, scale, palette);

  // --- the HUD -------------------------------------------------------------------
  if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
    drawHud(ctx, frame, W, H, palette, windNow);
  }

  // --- toasts ----------------------------------------------------------------------
  if (toast && time < toast.until) {
    const age = toast.until - time;
    ctx.globalAlpha = Math.min(1, age / 0.6);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6, 12, 24, 0.72)';
    const tw = ctx.measureText(toast.text).width + 36;
    roundRect(ctx, W / 2 - tw / 2, 64, tw, 40, 20);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(toast.text, W / 2, 91);
    ctx.globalAlpha = 1;
  }

  // --- screens ----------------------------------------------------------------------
  if (screen === SCREEN_TITLE) drawTitle(ctx, frame, W, H, palette);
  if (screen === SCREEN_PAUSED) drawCentred(ctx, W, H, 'PAUSED', 'Press P or click to keep flying', palette);
  if (screen === SCREEN_COMPLETE) drawComplete(ctx, frame, W, H, palette);
  if (screen === SCREEN_CRASHED) drawCrashed(ctx, frame, W, H, palette);
}

function drawRunway(ctx, toX, toY, strip, palette, mission, time, name) {
  const x0 = toX(strip.from);
  const x1 = toX(strip.to);
  const y = toY(strip.top);
  if (x1 < -40 || x0 > ctx.canvas.width + 40) return;
  ctx.fillStyle = palette.runway;
  ctx.fillRect(x0, y - 3, x1 - x0, 6);
  // Centreline dashes and the threshold bars.
  ctx.fillStyle = palette.runwayMark;
  const dash = 14;
  for (let x = x0 + 10; x < x1 - 10; x += dash * 2) {
    ctx.fillRect(x, y - 1, dash, 2);
  }
  ctx.fillRect(x0 + 4, y - 3, 6, 6);
  ctx.fillRect(x1 - 10, y - 3, 6, 6);
  // Edge lights, glowing after dark.
  const lit = mission.palette !== 'day';
  for (let x = x0 + 8; x <= x1 - 8; x += 42) {
    ctx.fillStyle = lit ? palette.light : '#d8d2b8';
    if (lit) {
      ctx.shadowColor = palette.light;
      ctx.shadowBlur = 10;
    }
    ctx.beginPath();
    ctx.arc(x, y - 6, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  // The windsock by the threshold.
  const wx = x0 + 26;
  ctx.strokeStyle = '#8a8f96';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(wx, y - 3);
  ctx.lineTo(wx, y - 22);
  ctx.stroke();
  ctx.fillStyle = '#ff7a3c';
  ctx.beginPath();
  ctx.moveTo(wx, y - 22);
  ctx.lineTo(wx + 16, y - 18);
  ctx.lineTo(wx, y - 14);
  ctx.closePath();
  ctx.fill();
  // The strip's name, painted on the grass beside it.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`${name} FIELD`, x0 + 8, y + 22);
}

function drawPlane(ctx, toX, toY, plane, mission, time, scale, palette) {
  const px = toX(plane.x);
  const py = toY(plane.y);
  const onGround = plane.speed < 1 && plane.y <= 30;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-plane.pitch);
  // Drawn a little larger than life, at a fixed screen size, so the aircraft
  // always reads clearly in the frame whatever the camera's zoom.
  const s = 2.4;
  // The landing light's cone, only after dark.
  if (mission.palette === 'night') {
    const cone = ctx.createLinearGradient(14 * s, 0, 90 * s, 0);
    cone.addColorStop(0, 'rgba(255, 244, 200, 0.35)');
    cone.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(12 * s, -1 * s);
    ctx.lineTo(90 * s, -16 * s);
    ctx.lineTo(90 * s, 16 * s);
    ctx.lineTo(12 * s, 1 * s);
    ctx.closePath();
    ctx.fill();
  }
  // Fuselage: a cream courier with a teal stripe and its registration.
  ctx.fillStyle = '#f2ead8';
  ctx.beginPath();
  ctx.ellipse(0, 0, 11 * s, 2.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f7a6d';
  ctx.fillRect(-8 * s, 1.2 * s, 16 * s, 0.9 * s);
  // Tail fin and stabiliser.
  ctx.fillStyle = '#1f7a6d';
  ctx.beginPath();
  ctx.moveTo(-9 * s, -1 * s);
  ctx.lineTo(-12.5 * s, -6.5 * s);
  ctx.lineTo(-9.5 * s, -6.5 * s);
  ctx.lineTo(-6.5 * s, -1 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2ead8';
  ctx.beginPath();
  ctx.moveTo(-8 * s, 1.5 * s);
  ctx.lineTo(-13 * s, 4 * s);
  ctx.lineTo(-9 * s, 4.2 * s);
  ctx.closePath();
  ctx.fill();
  // Wing over the cabin.
  ctx.fillStyle = '#d8cfae';
  ctx.beginPath();
  ctx.ellipse(1 * s, -2.4 * s, 7 * s, 1.1 * s, -0.08, 0, Math.PI * 2);
  ctx.fill();
  // Cockpit glass, lit from inside after dark.
  ctx.fillStyle = mission.palette === 'day' ? '#9fc6e8' : '#ffe9a8';
  ctx.beginPath();
  ctx.ellipse(5.5 * s, -1.2 * s, 2.6 * s, 1.4 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // The propeller: a blurred disc and two blades, spinning with the throttle.
  const spin = time * (6 + plane.throttle * 26);
  ctx.strokeStyle = 'rgba(60, 60, 60, 0.75)';
  ctx.lineWidth = 1.4 * s;
  ctx.beginPath();
  ctx.ellipse(11.5 * s, 0, 1.2 * s, 5.5 * s, spin % Math.PI, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(120, 120, 120, 0.25)';
  ctx.beginPath();
  ctx.ellipse(11.5 * s, 0, 1.6 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a3a3a';
  ctx.beginPath();
  ctx.arc(11.5 * s, 0, 1.1 * s, 0, Math.PI * 2);
  ctx.fill();
  // Navigation lights: red tail, green nose, blinking once a second.
  const blink = Math.sin(time * 6) > 0;
  if (blink) {
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.arc(-12.5 * s, -0.5 * s, 1.1 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#35e08a';
    ctx.beginPath();
    ctx.arc(11 * s, 1.5 * s, 1.1 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Wheels, only while parked.
  if (onGround) {
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(5 * s, 3.4 * s, 1.3 * s, 0, Math.PI * 2);
    ctx.arc(-5 * s, 3.4 * s, 1.3 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // The registration, small on the fuselage.
  ctx.fillStyle = '#22303a';
  ctx.font = 'bold 7px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PK-SKY', -1 * s, -0.4 * s);
  ctx.restore();
}

function drawHud(ctx, frame, W, H, palette, windNow) {
  const { plane, mission } = frame;
  const speedKmh = Math.round(plane.groundSpeed * 3.6);
  const alt = Math.max(0, Math.round(plane.y));
  const track = 90; // the courier always flies east; the strip shows the climb angle
  const climb = Math.round(plane.verticalSpeed * 10) / 10;

  // Top bar: mission, rings, score, time.
  ctx.fillStyle = 'rgba(6, 12, 24, 0.66)';
  roundRect(ctx, 12, 10, W - 24, 34, 8);
  ctx.fill();
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`${mission.name.toUpperCase()}  ·  ${mission.difficulty.toUpperCase()}  ·  ${mission.cargo ?? ''}`, 24, 32);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.fillText(`RINGS ${plane.rings}/${mission.rings.length}`, W / 2 - 90, 32);
  ctx.fillText(`SCORE ${plane.score}`, W / 2 + 60, 32);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.floor(plane.time / 60)}:${String(Math.floor(plane.time % 60)).padStart(2, '0')}`, W - 24, 32);

  // Compass strip, centred on East.
  const stripW = 260;
  const stripX = W / 2 - stripW / 2;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.66)';
  roundRect(ctx, stripX, 52, stripW, 26, 6);
  ctx.fill();
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const marks = [['N', 0], ['E', 90], ['S', 180], ['W', 270]];
  for (const [label, deg] of marks) {
    const dx = ((deg - track + 540) % 360 - 180) * (stripW / 120);
    if (Math.abs(dx) > stripW / 2 - 10) continue;
    ctx.fillStyle = deg === 90 ? '#ffe9a8' : '#cfd8e3';
    ctx.fillText(label, stripX + stripW / 2 + dx, 70);
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.moveTo(stripX + stripW / 2, 52);
  ctx.lineTo(stripX + stripW / 2 - 6, 44);
  ctx.lineTo(stripX + stripW / 2 + 6, 44);
  ctx.closePath();
  ctx.fill();
  // The heading readout sits on its own dark pill, below the strip.
  ctx.fillStyle = 'rgba(6, 12, 24, 0.66)';
  roundRect(ctx, stripX + stripW / 2 - 95, 84, 190, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(`HDG ${track}°  ${climb >= 0 ? '+' : ''}${climb} m/s`, stripX + stripW / 2, 101);

  // Big readouts, left and right, each on a dark pill so a cloud never
  // washes the numbers out.
  ctx.fillStyle = 'rgba(6, 12, 24, 0.66)';
  roundRect(ctx, 12, 86, 190, 56, 8);
  ctx.fill();
  roundRect(ctx, W - 202, 86, 190, 56, 8);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`ALT ${alt} m`, 22, 112);
  ctx.textAlign = 'right';
  ctx.fillText(`SPD ${speedKmh} km/h`, W - 22, 112);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'left';
  ctx.fillText(plane.stalled ? 'STALL — NOSE DOWN, POWER UP' : `VSI ${climb >= 0 ? '+' : ''}${climb} m/s`, 22, 134);
  ctx.textAlign = 'right';
  ctx.fillText(`WIND ${windNow >= 0 ? '+' : ''}${windNow.toFixed(1)} m/s ${windNow >= 0 ? '→' : '←'}`, W - 22, 134);

  // The instrument panel, bottom centre: attitude, altimeter, airspeed, fuel, throttle.
  const panelW = 340;
  const panelH = 92;
  const px = W / 2 - panelW / 2;
  const py = H - panelH - 12;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.72)';
  roundRect(ctx, px, py, panelW, panelH, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 233, 168, 0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, px, py, panelW, panelH, 10);
  ctx.stroke();

  // Attitude indicator: the horizon tilts with the pitch, the plane stays level.
  const ax = px + 52;
  const ay = py + panelH / 2;
  const ar = 34;
  ctx.save();
  ctx.beginPath();
  ctx.arc(ax, ay, ar, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#3f7ec2';
  ctx.fillRect(ax - ar, ay - ar, ar * 2, ar * 2);
  ctx.fillStyle = '#8a6a42';
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(-plane.pitch);
  ctx.fillRect(-ar, 0, ar * 2, ar * 2);
  ctx.restore();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ax - ar, ay);
  ctx.lineTo(ax + ar, ay);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ax, ay, ar, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.moveTo(ax - 12, ay + 2);
  ctx.lineTo(ax + 12, ay + 2);
  ctx.lineTo(ax, ay - 4);
  ctx.closePath();
  ctx.fill();
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cfd8e3';
  ctx.fillText('ATT', ax, py + panelH - 6);

  // Altimeter dial.
  drawDial(ctx, px + 128, ay, 27, alt, 400, 'ALT', 'm', '#7fd0ff');
  // Airspeed dial.
  drawDial(ctx, px + 196, ay, 27, Math.max(0, speedKmh), 320, 'SPD', 'km/h', '#7dffb0');

  // Fuel and throttle bars.
  const barX = px + 248;
  bar(ctx, barX, py + 12, 16, panelH - 30, plane.fuel / 100, plane.fuel < 25 ? '#ff5a4d' : '#7dffb0', 'FUEL');
  bar(ctx, barX + 30, py + 12, 16, panelH - 30, plane.throttle, '#ffd94d', 'THR');
  if (plane.damage > 0) {
    bar(ctx, barX + 60, py + 12, 10, panelH - 30, plane.damage / 100, '#ff8c42', 'DMG');
  }

  // The stall warning, flashing over the panel.
  if (plane.stalled && Math.sin(frame.time * 10) > 0) {
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5a4d';
    ctx.fillText('STALL', W / 2, py - 12);
  }
}

function drawDial(ctx, cx, cy, r, value, max, label, unit, colour) {
  ctx.fillStyle = '#0b1526';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  const frac = Math.max(0, Math.min(1, value / max));
  const angle = -Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(angle) * (r - 6), cy + Math.sin(angle) * (r - 6));
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), cx, cy + 5);
  ctx.font = '9px system-ui, sans-serif';
  ctx.fillStyle = '#cfd8e3';
  ctx.fillText(`${label} ${unit}`, cx, cy + r + 12);
}

function bar(ctx, x, y, w, h, frac, colour, label) {
  ctx.fillStyle = '#0b1526';
  roundRect(ctx, x, y, w, h, 3);
  ctx.fill();
  const fillH = Math.max(0, Math.min(1, frac)) * h;
  ctx.fillStyle = colour;
  roundRect(ctx, x, y + h - fillH, w, fillH, 3);
  ctx.fill();
  ctx.font = '9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cfd8e3';
  ctx.fillText(label, x + w / 2, y + h + 11);
}

function drawTitle(ctx, frame, W, H, palette) {
  const { best, log } = frame;
  ctx.fillStyle = 'rgba(4, 8, 18, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 62px system-ui, sans-serif';
  ctx.fillText('SKY COURIER', W / 2, H * 0.22);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('A bush-pilot parcel run across the Kestrel Isles', W / 2, H * 0.22 + 36);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#cfd8e3';
  ctx.fillText('Five routes, five skies. Fly the rings, mind the fuel, and put her down gently on Paloma Field.', W / 2, H * 0.22 + 62);

  // Five mission cards in one row; the click handler shares this geometry.
  MISSIONS.forEach((mission, i) => {
    const card = cardRect(i, W, H);
    ctx.fillStyle = 'rgba(10, 18, 34, 0.88)';
    roundRect(ctx, card.x, card.y, card.w, card.h, 12);
    ctx.fill();
    ctx.strokeStyle = i === frame.missionIndex ? '#ffe9a8' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = i === frame.missionIndex ? 2.5 : 1;
    roundRect(ctx, card.x, card.y, card.w, card.h, 12);
    ctx.stroke();
    const cx = card.x + card.w / 2;
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${mission.name}`, cx, card.y + 28);
    ctx.fillStyle = '#fff';
    ctx.font = '12px system-ui, sans-serif';
    wrapText(ctx, mission.blurb, cx, card.y + 50, card.w - 24, 16);
    ctx.fillStyle = '#7dffb0';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(`CARGO: ${mission.cargo ?? 'PARCELS'}`, cx, card.y + 112);
    ctx.fillStyle = '#cfd8e3';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`${mission.difficulty}  ·  ${mission.rings.length} rings`, cx, card.y + 130);
    const score = best[mission.id] ?? 0;
    ctx.fillText(score > 0 ? `Best ${score}` : 'Not flown yet', cx, card.y + 148);
  });

  // The pilot's logbook, under the cards.
  const logY = H * 0.36 + 152 + 34;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(logLine(log), W / 2, logY);
  ctx.fillStyle = '#fff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Click a mission, or press 1 – 5, then SPACE to fly', W / 2, logY + 30);
  ctx.fillStyle = '#cfd8e3';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('↑ ↓ pitch  ·  ← → throttle  ·  mouse steers, hold click to boost  ·  P pause', W / 2, logY + 56);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line !== '') ctx.fillText(line, x, yy);
}

function drawCentred(ctx, W, H, title, sub, palette) {
  ctx.fillStyle = 'rgba(4, 8, 18, 0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText(title, W / 2, H / 2 - 10);
  ctx.fillStyle = '#fff';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(sub, W / 2, H / 2 + 26);
}

function drawComplete(ctx, frame, W, H, palette) {
  const { plane, mission, sheet, log } = frame;
  ctx.fillStyle = 'rgba(4, 8, 18, 0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3ddc84';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('★ DELIVERED! ★', W / 2, H * 0.26);
  ctx.fillStyle = '#fff';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText(`${mission.cargo ?? 'Parcels'} on the ground at Paloma Field — ${mission.name} complete.`, W / 2, H * 0.26 + 34);
  // The flare verdict: how gently the wheels met the strip.
  const flare = plane.flare ?? 0;
  const flareText = flare <= 0 ? '' : flare < 3 ? 'Flare: smooth as silk — the wheels barely kissed the strip.' : flare < 6 ? 'Flare: firm but fine — she is down in one piece.' : 'Flare: a thump, not a kiss — the gear will remember that one.';
  if (flareText !== '') {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(flareText, W / 2, H * 0.26 + 62);
  }
  const rows = [
    [`Rings flown`, `${plane.rings} × 100`, sheet.rings],
    ['Landing', '', sheet.landing],
    ['Time bonus', '', sheet.timeBonus],
    ['Fuel bonus', '', sheet.fuelBonus],
  ];
  ctx.font = '17px system-ui, sans-serif';
  let y = H * 0.26 + 112;
  for (const [label, note, value] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cfd8e3';
    ctx.fillText(label, W / 2 - 170, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.fillText(`${note}   ${value}`, W / 2 + 170, y);
    y += 30;
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 170, y - 8);
  ctx.lineTo(W / 2 + 170, y - 8);
  ctx.stroke();
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('TOTAL', W / 2 - 170, y + 26);
  ctx.textAlign = 'right';
  ctx.fillText(String(sheet.total), W / 2 + 170, y + 26);
  ctx.font = '16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.fillText(`Best on this route: ${frame.best[mission.id] ?? 0}   ·   ${logLine(log)}`, W / 2, y + 66);
  ctx.fillStyle = '#cfd8e3';
  ctx.fillText('Press R to fly again — or 1 – 5 to pick another route', W / 2, y + 96);
}

function drawCrashed(ctx, frame, W, H, palette) {
  const { plane, mission } = frame;
  ctx.fillStyle = 'rgba(20, 4, 6, 0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5a4d';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('SORTIE OVER', W / 2, H * 0.36);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(plane.crashReason, W / 2, H * 0.36 + 36);
  ctx.fillStyle = '#cfd8e3';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Rings ${plane.rings}/${mission.rings.length}  ·  Score ${plane.score}`, W / 2, H * 0.36 + 66);
  ctx.fillStyle = '#fff';
  ctx.fillText('Press R to try the route again', W / 2, H * 0.36 + 104);
}
