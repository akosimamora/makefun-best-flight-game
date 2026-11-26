// Sky Courier — the Kestrel Isles: one fixed chain of islands, built once per seed.
// The route is always flyable: every ring sits above the tallest peak, and both
// runways are flat-topped islands at the ends of the chain.

import { RUNWAYS, WORLD } from './settings.js';

// The chain's shape: each bump is a smooth hill; the sea fills the gaps between them.
// The two runway islands are listed first and last, and their tops are flattened
// exactly to the runway heights in heightAt.
const BUMPS = [
  { centre: 400, half: 330, height: 24, kind: 'field' },
  { centre: 1200, half: 430, height: 92, kind: 'light' },
  { centre: 2100, half: 390, height: 132, kind: 'volcano' },
  { centre: 3000, half: 460, height: 72, kind: 'palm' },
  { centre: 3900, half: 410, height: 112, kind: 'palm' },
  { centre: 4700, half: 370, height: 62, kind: 'palm' },
  { centre: 5500, half: 330, height: 26, kind: 'field' },
];

/** A hill's height at x: a cosine dome, zero outside its half-width. */
function dome(bump, x) {
  const d = (x - bump.centre) / bump.half;
  if (d <= -1 || d >= 1) return 0;
  return bump.height * (0.5 + 0.5 * Math.cos(Math.PI * d));
}

/** Build the islands for one seed: terrain, palms, clouds, lighthouse and volcano. */
export function buildIslands(random) {
  const ripplePhase = random.range(0, Math.PI * 2);
  const rippleAmp = random.range(1.5, 3.5);

  // The flat top of a runway island: blend in over 90 m either side of the strip.
  function flatTop(x, strip, top) {
    const blend = 90;
    const left = strip.from - blend;
    const right = strip.to + blend;
    if (x >= strip.from && x <= strip.to) return top;
    if (x > left && x < strip.from) {
      const t = (x - left) / blend;
      return top * (0.5 + 0.5 * Math.cos(Math.PI * (1 - t)));
    }
    if (x > strip.to && x < right) {
      const t = (x - strip.to) / blend;
      return top * (0.5 + 0.5 * Math.cos(Math.PI * t));
    }
    return null;
  }

  function heightAt(x) {
    if (x < 0) x = 0;
    if (x > WORLD.width) x = WORLD.width;
    let h = 0;
    for (const bump of BUMPS) h = Math.max(h, dome(bump, x));
    // A gentle ripple on the hillsides, never on the sea.
    if (h > 2) h += rippleAmp * Math.sin(x * 0.021 + ripplePhase) * (h / 100);
    // The strip and its blend are carved into the hill: the flat top wins where
    // it is higher than the natural dome, and the dome takes over past the blend.
    const west = flatTop(x, RUNWAYS.west, RUNWAYS.west.top);
    if (west !== null) return Math.max(west, h);
    const east = flatTop(x, RUNWAYS.east, RUNWAYS.east.top);
    if (east !== null) return Math.max(east, h);
    return h;
  }

  // Palms grow on the grassy islands, clear of both strips.
  const palms = [];
  for (const bump of BUMPS) {
    if (bump.kind !== 'palm' && bump.kind !== 'light') continue;
    const count = random.int(4, 7);
    for (let i = 0; i < count; i += 1) {
      const x = random.range(bump.centre - bump.half * 0.7, bump.centre + bump.half * 0.7);
      const y = heightAt(x);
      if (y < 6) continue;
      palms.push({ x, y, lean: random.range(-0.22, 0.22), size: random.range(7, 11) });
    }
  }

  // Clouds drift above the whole chain; the renderer parallaxes them.
  const clouds = [];
  for (let i = 0; i < 16; i += 1) {
    clouds.push({
      x: random.range(0, WORLD.width),
      y: random.range(280, 400),
      size: random.range(50, 130),
      drift: random.range(1.5, 4),
    });
  }

  const light = { x: 1200, y: heightAt(1200) };
  const volcano = { x: 2100, y: heightAt(2100) };

  return { heightAt, palms, clouds, light, volcano, bumps: BUMPS };
}
