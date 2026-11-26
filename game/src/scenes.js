// Sky Courier — the screenshot scenes behind ?shot=start|play|approach|landed.
// Each one flies the real rules forward from a fresh sortie, steered by the
// autopilot, so the frame is what a real flight looks like and the same seed
// always gives the same frame.

import { STEP } from './settings.js';
import { EVENT_CRASHED, EVENT_LANDED, makePlane, stepPlane } from './aircraft.js';
import { autopilot, scoreSheet, windAt } from './routes.js';
import { SCREEN_COMPLETE, SCREEN_CRASHED, SCREEN_PLAY, SCREEN_TITLE } from './paint.js';

const PLAY_SECONDS = 22;
const APPROACH_SECONDS = 75;
const LAND_SECONDS = 150;
const APPROACH_X = 5120;

/**
 * Set `world` to the named scene and return what to draw over it: the screen,
 * and the score sheet when the sortie is complete. `world` is { islands,
 * mission, plane }: the plane is reset and flown fresh each time.
 */
export function stageScene(name, world) {
  world.plane = makePlane(world.mission);
  const plane = world.plane;
  if (name !== 'play' && name !== 'approach' && name !== 'landed') {
    // The title scene: the courier parked on Kestrel Field, engines off.
    return { screen: SCREEN_TITLE, sheet: null };
  }
  const cap = name === 'play' ? PLAY_SECONDS : name === 'approach' ? APPROACH_SECONDS : LAND_SECONDS;
  for (let i = 0; i < cap / STEP; i += 1) {
    const wind = windAt(plane.time, world.mission);
    const events = stepPlane(plane, autopilot(plane, world.mission), world.islands, world.mission, wind, STEP);
    if (name === 'approach' && plane.x >= APPROACH_X) {
      return { screen: SCREEN_PLAY, sheet: null };
    }
    if (events & EVENT_LANDED) {
      return { screen: SCREEN_COMPLETE, sheet: scoreSheet(plane, world.mission) };
    }
    if (events & EVENT_CRASHED) {
      return { screen: SCREEN_CRASHED, sheet: null };
    }
    if (name === 'play' && i >= PLAY_SECONDS / STEP - 1) {
      return { screen: SCREEN_PLAY, sheet: null };
    }
  }
  // The cap ran out with the plane still flying: show the flight, not the title.
  return { screen: SCREEN_PLAY, sheet: null };
}
