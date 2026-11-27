// Sky Courier — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the painter draws what is there. The game
// moves between five screens: title, play, paused, mission complete and crashed.
//
// ?seed=N fixes the islands. ?shot=start|play|approach|landed (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?mission=hop|storm|night picks the route.

import { BEST_KEY, MISSIONS, STEP, WORLD } from './settings.js';
import { makeRandom } from './rng.js';
import { buildIslands } from './islands.js';
import {
  EVENT_CRASHED, EVENT_FUEL_LOW, EVENT_HARD, EVENT_LANDED, EVENT_RING,
  makePlane, stepPlane,
} from './aircraft.js';
import { missionById, scoreSheet, windAt } from './routes.js';
import {
  ACTION_CONFIRM, ACTION_MISSION_1, ACTION_MISSION_2, ACTION_MISSION_3,
  ACTION_MISSION_4, ACTION_MISSION_5,
  ACTION_PAUSE, ACTION_RESTART, makeControls,
} from './controls.js';
import { cardRect, noteDelivery, readLog, registerExpansion } from './expansion.js';

registerExpansion();
import {
  drawFrame, makeCamera,
  SCREEN_COMPLETE, SCREEN_CRASHED, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
} from './paint.js';
import { stageScene } from './scenes.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const missionParam = params.get('mission') ?? 'hop';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const random = makeRandom(seed);
const islands = buildIslands(random);
const camera = makeCamera();

function readBest() {
  try {
    return JSON.parse(window.localStorage.getItem(BEST_KEY) ?? '{}') || {};
  } catch {
    return {};
  }
}

function saveBest(best) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

/** Keep the route's best: a score only counts when it beats the one on file. */
function recordBest(game, mission, score) {
  if (score > (game.best[mission.id] ?? 0)) {
    game.best[mission.id] = score;
    saveBest(game.best);
  }
}

function fitCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function frameOf(game) {
  return {
    canvas,
    islands,
    plane: game.plane,
    mission: game.mission,
    time: game.clock,
    screen: game.screen,
    best: game.best,
    toast: game.toast,
    windNow: game.windNow,
    camera,
    missionIndex: game.missionIndex,
    sheet: game.sheet,
    log: game.log,
    viewHeight: game.zoomH,
  };
}

function runShot(name) {
  const mission = missionById(missionParam);
  const game = {
    plane: makePlane(mission),
    mission,
    islands,
    clock: 0,
    screen: SCREEN_TITLE,
    best: readBest(),
    log: readLog(),
    toast: null,
    windNow: windAt(3.2, mission),
    zoomH: WORLD.viewHeight,
    missionIndex: MISSIONS.indexOf(mission),
    sheet: null,
  };
  const staged = stageScene(name, game);
  game.screen = staged.screen;
  game.sheet = staged.sheet;
  // A staged landing is a completed sortie under the real rules: record its
  // total as this route's best, so the DELIVERED screen shows the run just
  // flown instead of 0.
  if (staged.sheet) recordBest(game, mission, staged.sheet.total);
  // Give the scene a moment of sky: the clock runs so the prop, waves and
  // lights are alive in the frame, and the camera settles on the plane.
  game.clock = 3.2;
  game.windNow = windAt(game.clock, mission);
  const shotScale = canvas.height / game.zoomH;
  camera.follow(game.plane, canvas.width / shotScale, game.zoomH, shotScale);
  camera.follow(game.plane, canvas.width / shotScale, game.zoomH, shotScale);
  let painted = 0;
  function paint() {
    drawFrame(ctx, frameOf(game));
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = makeControls(canvas);
  const game = {
    plane: makePlane(MISSIONS[0]),
    mission: MISSIONS[0],
    islands,
    clock: 0,
    screen: SCREEN_TITLE,
    best: readBest(),
    log: readLog(),
    toast: null,
    windNow: 0,
    zoom: 1,
    zoomH: WORLD.viewHeight,
    missionIndex: 0,
    sheet: null,
  };
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function showToast(text) {
    game.toast = { text, until: game.clock + 2.6 };
  }

  function startMission(index) {
    game.missionIndex = index;
    game.mission = MISSIONS[index];
    game.plane = makePlane(game.mission);
    game.screen = SCREEN_PLAY;
    game.toast = null;
    game.sheet = null;
    accumulator = 0;
    announce(`Flying ${game.mission.name}. ${game.mission.rings.length} rings, then land at Paloma Field.`);
  }

  function endSortie() {
    // The best is the total the DELIVERED screen shows; a crash has no sheet,
    // so the rings flown are the score that counts.
    recordBest(game, game.mission, game.sheet ? game.sheet.total : game.plane.score);
  }

  function missionCardAt(x, y) {
    // The same five-card row the title screen paints.
    for (let i = 0; i < 5; i += 1) {
      const card = cardRect(i, canvas.width, canvas.height);
      if (x >= card.x && x <= card.x + card.w && y >= card.y && y <= card.y + card.h) return i;
    }
    return -1;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (game.screen === SCREEN_TITLE) {
      if (actions & ACTION_MISSION_1) startMission(0);
      else if (actions & ACTION_MISSION_2) startMission(1);
      else if (actions & ACTION_MISSION_3) startMission(2);
      else if (actions & ACTION_MISSION_4) startMission(3);
      else if (actions & ACTION_MISSION_5) startMission(4);
      else if (actions & ACTION_CONFIRM) {
        const click = input.takeClick();
        if (click) {
          const card = missionCardAt(click.x, click.y);
          if (card >= 0) startMission(card);
          else startMission(game.missionIndex);
        } else {
          startMission(game.missionIndex);
        }
      }
      return;
    }
    if (actions & ACTION_RESTART && (game.screen === SCREEN_COMPLETE || game.screen === SCREEN_CRASHED)) {
      startMission(game.missionIndex);
      return;
    }
    if (actions & ACTION_RESTART && game.screen === SCREEN_PLAY) {
      startMission(game.missionIndex);
      return;
    }
    if (actions & ACTION_PAUSE && game.screen === SCREEN_PLAY) {
      game.screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && game.screen === SCREEN_PAUSED) {
      game.screen = SCREEN_PLAY;
      announce('Flying.');
    }
  }

  function step() {
    if (game.screen !== SCREEN_PLAY) return;
    game.windNow = windAt(game.plane.time, game.mission);
    const events = stepPlane(game.plane, input.stick(), islands, game.mission, game.windNow, STEP);
    if (events & EVENT_RING) {
      showToast(`RING ${game.plane.rings}/${game.mission.rings.length}  +100`);
      if (game.plane.rings === game.mission.rings.length) {
        showToast('ALL RINGS — LAND AT PALOMA FIELD');
      }
    }
    if (events & EVENT_FUEL_LOW) showToast('LOW FUEL — PUT HER DOWN SOON');
    if (events & EVENT_HARD) showToast('HARD LANDING — AIRFRAME DAMAGED');
    if (events & EVENT_LANDED) {
      game.sheet = scoreSheet(game.plane, game.mission);
      game.screen = SCREEN_COMPLETE;
      noteDelivery(game.log, game.mission, game.sheet.total);
      endSortie();
      announce(`Delivered. Score ${game.sheet.total}.`);
    } else if (events & EVENT_CRASHED) {
      game.screen = SCREEN_CRASHED;
      endSortie();
      announce(`Sortie over. ${game.plane.crashReason}`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    game.clock += elapsed;
    handleActions();
    if (game.screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP && game.screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    // At cruise the view eases out, so more of the chain is in frame; it
    // tightens again when the plane slows for the approach.
    const zoomTarget = game.screen === SCREEN_PLAY && game.plane.speed > 55 ? 1.16 : 1;
    game.zoom += (zoomTarget - game.zoom) * 0.02;
    game.zoomH = WORLD.viewHeight * game.zoom;
    const liveScale = canvas.height / game.zoomH;
    camera.follow(game.plane, canvas.width / liveScale, game.zoomH, liveScale);
    drawFrame(ctx, frameOf(game));
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.screen === SCREEN_PLAY) {
      game.screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sky Courier. Pick a mission and press Space to fly.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
