// Sky Courier — the cockpit's two ways in: keyboard and mouse, both driving
// the same stick, so a pilot can fly with either and the game never cares which.
// Keys are read as a set held down; the mouse steers by where it sits on the
// screen and boosts while its button is held.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MISSION_1 = 8;
export const ACTION_MISSION_2 = 16;
export const ACTION_MISSION_3 = 32;
export const ACTION_MISSION_4 = 64;
export const ACTION_MISSION_5 = 128;

/** The live controls for one canvas. Call takeActions() once a frame. */
export function makeControls(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouseY = null; // fraction of the canvas height, 0 top to 1 bottom
  let mouseBoost = false;
  let mouseClicked = false;
  let lastClick = null; // the last click's position in canvas pixels, once only

  function codeOf(event) {
    return event.code;
  }

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(codeOf(event));
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
    if (event.code === 'Digit1') actions |= ACTION_MISSION_1;
    if (event.code === 'Digit2') actions |= ACTION_MISSION_2;
    if (event.code === 'Digit3') actions |= ACTION_MISSION_3;
    if (event.code === 'Digit4') actions |= ACTION_MISSION_4;
    if (event.code === 'Digit5') actions |= ACTION_MISSION_5;
  }

  function onKeyUp(event) {
    keys.delete(codeOf(event));
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseY = (event.clientY - rect.top) / rect.height;
  }

  function onMouseDown(event) {
    if (event.button === 0) {
      mouseBoost = true;
      mouseClicked = true;
      const rect = canvas.getBoundingClientRect();
      lastClick = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }
  }

  function onMouseUp(event) {
    if (event.button === 0) mouseBoost = false;
  }

  function onBlur() {
    keys.clear();
    mouseBoost = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    /** The one-frame actions (confirm, pause, restart, mission picks), then cleared. */
    takeActions() {
      const out = actions;
      actions = 0;
      if (mouseClicked) {
        mouseClicked = false;
        return out | ACTION_CONFIRM;
      }
      return out;
    },
    /** The last mouse click's canvas position, once, or null. */
    takeClick() {
      const click = lastClick;
      lastClick = null;
      return click;
    },
    /** The stick this frame: elevator -1..1, throttle 0..1, boost while held. */
    stick() {
      let elevator = 0;
      if (keys.has('ArrowUp') || keys.has('KeyW')) elevator += 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) elevator -= 1;
      // The mouse steers by height: above centre pulls up, below pushes down.
      if (mouseY !== null && elevator === 0) {
        elevator = Math.max(-1, Math.min(1, (0.5 - mouseY) * 3));
      }
      let throttle = 0.62; // the lever rests at cruise when untouched
      if (keys.has('ArrowRight') || keys.has('KeyD')) throttle = 1;
      else if (keys.has('ArrowLeft') || keys.has('KeyA')) throttle = 0.25;
      return { elevator, throttle, boost: mouseBoost || keys.has('ShiftLeft') || keys.has('ShiftRight') };
    },
    /** Where the mouse last was, as a canvas fraction, or null before it moves. */
    mousePosition() {
      return mouseY;
    },
  };
}
