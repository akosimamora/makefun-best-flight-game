// Sky Courier — the sorties and the wind, plus the autopilot that flies the
// screenshot scenes (and only them): a steady hand that aims at the next ring,
// then at the runway, and flares for the landing.

import { MISSIONS, PLANE, RUNWAYS } from './settings.js';

/** The mission by id, or the first one when the id is unknown. */
export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
}

/** The wind this second: the mission's base wind, swung by its gusts. */
export function windAt(time, mission) {
  return mission.wind + mission.gust * Math.sin(time * 0.45) * Math.sin(time * 0.13 + 1.7);
}

/** Where the sortie is headed: the next uncollected ring, else the runway. */
function aimPoint(plane, mission) {
  for (let i = 0; i < mission.rings.length; i += 1) {
    if (!plane.collected[i]) return mission.rings[i];
  }
  // All rings flown: join the approach low, then glide down the strip itself.
  // The approach point sits just 9 m above the strip, so the plane is already
  // low when it reaches the field; the final aim rides 300 m ahead and 6 m
  // BELOW the strip, so the nose never levels off above the runway — the
  // descent carries the wheels through the touchdown line.
  if (plane.x < RUNWAYS.east.from - 300) {
    return { x: RUNWAYS.east.from + 60, y: RUNWAYS.east.top + 9 };
  }
  return { x: plane.x + 300, y: RUNWAYS.east.top - 6 };
}

/**
 * The stick a steady pilot would hold: pitch toward the aim point, throttle to
 * hold cruise speed, and a gentle flare over the runway.
 */
export function autopilot(plane, mission) {
  const aim = aimPoint(plane, mission);
  const dx = aim.x - plane.x;
  const dy = aim.y - plane.y;
  const want = Math.max(-0.45, Math.min(0.45, Math.atan2(dy, Math.max(40, dx))));
  const elevator = Math.max(-1, Math.min(1, (want - plane.pitch) * 2.4));
  const overRunway = plane.x > RUNWAYS.east.from - 260;
  const allRings = plane.rings >= mission.rings.length;
  let throttle = 0.72;
  if (plane.speed < PLANE.cruiseSpeed - 6) throttle = 0.9;
  if (plane.speed > PLANE.cruiseSpeed + 8) throttle = 0.45;
  if (overRunway && allRings) {
    // Flare: ease off as the strip nears, and hold the nose a touch up.
    throttle = plane.y > RUNWAYS.east.top + 22 ? 0.35 : 0.12;
  }
  return { elevator, throttle, boost: false };
}

/** The sortie's score sheet, for the mission-complete screen. */
export function scoreSheet(plane, mission) {
  const rings = plane.rings * 100;
  const timeBonus = Math.max(0, Math.round(300 * (1 - plane.time / 300)));
  const fuelBonus = Math.round(plane.fuel * 2);
  return {
    rings,
    landing: 200,
    timeBonus,
    fuelBonus,
    total: rings + 200 + timeBonus + fuelBonus,
    mission: mission.name,
    time: plane.time,
  };
}
