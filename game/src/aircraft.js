// Sky Courier — the aeroplane: one small prop courier, flown by numbers.
// The model is arcade, not a simulator: thrust and drag along the nose, lift that
// fades below stall speed, and a fuel tank that makes throttle a real decision.

import { LANDING, PLANE, RINGS, RUNWAYS, WORLD } from './settings.js';

export const EVENT_RING = 1;
export const EVENT_LANDED = 2;
export const EVENT_CRASHED = 4;
export const EVENT_FUEL_LOW = 8;
export const EVENT_STALL = 16;
export const EVENT_HARD = 32;

/** A fresh aeroplane, parked on the west strip with a full tank and a clean airframe. */
export function makePlane(mission) {
  return {
    x: PLANE.startX,
    y: RUNWAYS.west.top + 3,
    speed: 0,
    pitch: 0,
    throttle: 0,
    fuel: mission.fuel,
    damage: 0,
    score: 0,
    rings: 0,
    collected: mission.rings.map(() => false),
    time: 0,
    over: false,
    landed: false,
    crashReason: '',
    stalled: false,
    warnedFuel: false,
    verticalSpeed: 0,
    groundSpeed: 0,
    flare: 0, // sink rate at touchdown, m/s: the DELIVERED screen judges the flare
    grounded: true, // parked on the west strip, wheels on the ground
  };
}

/** Whether x is over a runway strip (a few metres of grace either side). */
function stripAt(x) {
  if (x >= RUNWAYS.west.from - 6 && x <= RUNWAYS.west.to + 6) return RUNWAYS.west;
  if (x >= RUNWAYS.east.from - 6 && x <= RUNWAYS.east.to + 6) return RUNWAYS.east;
  return null;
}

/**
 * One fixed step of flight. `stick` is { elevator: -1..1, throttle: 0..1, boost: bool }
 * and `wind` is the sideways wind this step, in m/s. Returns an event bitmask.
 */
export function stepPlane(plane, stick, islands, mission, wind, dt) {
  if (plane.over) return 0;
  let events = 0;
  plane.time += dt;

  // The elevator only bites when there is airflow over it.
  const authority = Math.min(1, Math.max(0.25, plane.speed / 40));
  plane.pitch += stick.elevator * PLANE.maxPitchRate * authority * dt;
  plane.pitch = Math.max(-PLANE.pitchLimit, Math.min(PLANE.pitchLimit, plane.pitch));

  // The throttle lever moves toward where the pilot put it; boost pins it wide open.
  const target = stick.boost ? 1 : stick.throttle;
  const rate = 1.5 * dt;
  plane.throttle += Math.max(-rate, Math.min(rate, target - plane.throttle));

  // Thrust along the nose, drag against the air, gravity along the climb.
  const thrust = plane.fuel > 0 ? plane.throttle * PLANE.thrust : 0;
  const drag = PLANE.drag * plane.speed * plane.speed;
  const along = thrust - drag - PLANE.gravity * Math.sin(plane.pitch);
  plane.speed = Math.max(0, plane.speed + along * dt);

  const vx = Math.cos(plane.pitch) * plane.speed + wind;
  const vy = Math.sin(plane.pitch) * plane.speed;
  // Below stall speed the wings give up and the plane sinks — but only once
  // it is airborne; on the ground the wheels hold it up.
  const lift = Math.min(1, (plane.speed / PLANE.stallSpeed) ** 2);
  const sink = plane.grounded ? 0 : (1 - lift) * PLANE.gravity * 0.9;
  plane.verticalSpeed = vy - sink;
  plane.groundSpeed = vx;
  const wasGrounded = plane.grounded;
  plane.x += vx * dt;
  plane.y += plane.verticalSpeed * dt;
  plane.stalled = plane.speed > 4 && plane.speed < PLANE.stallSpeed;
  if (plane.stalled) events |= EVENT_STALL;

  // Fuel burns with the throttle; the gauge warns once, at a quarter tank.
  if (plane.fuel > 0) {
    plane.fuel = Math.max(0, plane.fuel - plane.throttle * PLANE.burn * dt);
    if (plane.fuel <= 25 && !plane.warnedFuel) {
      plane.warnedFuel = true;
      events |= EVENT_FUEL_LOW;
    }
  }

  // A heavy gust at high speed works the airframe: slow down in the storm.
  if (Math.abs(wind) > 6 && plane.speed > 68) {
    plane.damage = Math.min(100, plane.damage + 2.5 * dt);
    if (plane.damage >= 100) {
      plane.over = true;
      plane.crashReason = 'The wings gave way in the storm.';
      return events | EVENT_CRASHED;
    }
  }

  // Rings: passing within the ring's circle collects it.
  for (let i = 0; i < mission.rings.length; i += 1) {
    if (plane.collected[i]) continue;
    const ring = mission.rings[i];
    const dx = plane.x - ring.x;
    const dy = plane.y - ring.y;
    if (dx * dx + dy * dy < RINGS.radius * RINGS.radius) {
      plane.collected[i] = true;
      plane.rings += 1;
      plane.score += RINGS.score;
      events |= EVENT_RING;
    }
  }

  // The ground: the wheels are three metres below the fuselage centre. A plane
  // on the ground stays on it until rotation speed and a climb; a plane that
  // arrives from the air has its touchdown judged.
  const ground = islands.heightAt(plane.x);
  if (wasGrounded) {
    if (plane.speed > PLANE.stallSpeed * 1.05 && plane.verticalSpeed > 0) {
      plane.grounded = false; // rotation: the wheels leave the strip
    } else {
      plane.y = ground + 3;
      plane.grounded = true;
      // Rolling resistance, and the brakes when the lever is back.
      plane.speed = Math.max(0, plane.speed - (plane.throttle < 0.3 ? 22 : 3) * dt);
      if (plane.speed < 4 && plane.throttle < 0.3 && stripAt(plane.x) === RUNWAYS.east) {
        plane.over = true;
        if (plane.rings >= mission.rings.length) {
          plane.landed = true;
          plane.score += LANDING.score;
          plane.score += Math.max(0, Math.round(LANDING.timeBonusMax * (1 - plane.time / (LANDING.parTime * 2))));
          plane.score += Math.round(plane.fuel * LANDING.fuelBonusPerUnit);
          return events | EVENT_LANDED;
        }
        plane.crashReason = `You landed at Paloma with ${mission.rings.length - plane.rings} ring${mission.rings.length - plane.rings === 1 ? '' : 's'} still to fly — the parcels are late.`;
        return events | EVENT_CRASHED;
      }
      return events;
    }
  }
  if (plane.y <= ground + 3) {
    // A touchdown from the air: judge the sink, the speed and the attitude.
    const strip = stripAt(plane.x);
    plane.y = ground + 3;
    plane.grounded = true;
    const sinkRate = -plane.verticalSpeed;
    plane.flare = sinkRate;
    if (strip !== null && sinkRate <= PLANE.safeTouchdownSink && plane.speed <= PLANE.safeTouchdownSpeed && Math.abs(plane.pitch) <= PLANE.safeTouchdownPitch) {
      // A proper touchdown: brake, refuel, and roll out.
      plane.speed = Math.max(0, plane.speed - 22 * dt);
      plane.fuel = mission.fuel;
      if (plane.speed < 4) {
        plane.over = true;
        if (plane.rings >= mission.rings.length) {
          plane.landed = true;
          plane.score += LANDING.score;
          plane.score += Math.max(0, Math.round(LANDING.timeBonusMax * (1 - plane.time / (LANDING.parTime * 2))));
          plane.score += Math.round(plane.fuel * LANDING.fuelBonusPerUnit);
          return events | EVENT_LANDED;
        }
        plane.crashReason = `You landed at Paloma with ${mission.rings.length - plane.rings} ring${mission.rings.length - plane.rings === 1 ? '' : 's'} still to fly — the parcels are late.`;
        return events | EVENT_CRASHED;
      }
      return events;
    }
    if (strip !== null && sinkRate <= PLANE.safeTouchdownSink * 1.7 && plane.speed <= PLANE.safeTouchdownSpeed * 1.25) {
      // A hard touchdown: the gear holds, the airframe does not forget it. The
      // plane bounces back into the air, nose up, for one more try at the strip.
      plane.damage = Math.min(100, plane.damage + 35);
      plane.y = ground + 8;
      plane.pitch = 0.14;
      plane.speed = Math.max(plane.speed, 32);
      plane.grounded = false;
      events |= EVENT_HARD;
      if (plane.damage >= 100) {
        plane.over = true;
        plane.crashReason = 'A hard landing broke the airframe.';
        return events | EVENT_CRASHED;
      }
      return events;
    }
    // Anything else that meets the ground is the end of the sortie.
    plane.over = true;
    if (strip !== null) {
      plane.crashReason = sinkRate > PLANE.safeTouchdownSink ? 'You slammed onto the runway.' : 'You came in far too fast to land.';
    } else if (plane.y <= 3) {
      plane.crashReason = 'You ditched in the sea.';
    } else {
      plane.crashReason = plane.speed > 45 ? 'You flew into the hillside.' : 'A forced landing in the rough.';
    }
    return events | EVENT_CRASHED;
  }
  plane.grounded = false;

  // Past the last island with no landing: the sortie is over, empty-handed.
  if (plane.x > WORLD.width - 30) {
    plane.over = true;
    plane.crashReason = 'You flew past Paloma Field and ran out of islands.';
    return events | EVENT_CRASHED;
  }
  return events;
}
