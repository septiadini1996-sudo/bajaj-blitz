// Keyboard and mouse input. Arrow keys / WASD drive, Space or H honks the
// horn, Enter confirms, P pauses, M mutes. Clicks are reported with canvas
// coordinates so the menu can use them.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HORN = 4;

export function createInput(canvas) {
  const keys = new Set();
  const actions = { bits: 0 };
  let click = null;
  let mouse = { x: 0, y: 0 };

  const down = (event) => {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
    if (code === 'Enter' || code === 'Space') actions.bits |= ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') actions.bits |= ACTION_PAUSE;
    if (code === 'KeyH') actions.bits |= ACTION_HORN;
    keys.add(code);
  };
  const up = (event) => keys.delete(event.code);
  const onClick = (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    click = { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
    mouse = { ...click };
  };
  const onMove = (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointerdown', onClick);
  canvas.addEventListener('pointermove', onMove);

  return {
    /** -1 left, +1 right, from keys held this frame. */
    steer() {
      let s = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) s -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) s += 1;
      return s;
    },
    gas() {
      return keys.has('ArrowUp') || keys.has('KeyW');
    },
    brake() {
      return keys.has('ArrowDown') || keys.has('KeyS');
    },
    horn() {
      return keys.has('Space') || keys.has('KeyH');
    },
    /** Action bits pressed since the last call; clears them. */
    takeActions() {
      const bits = actions.bits;
      actions.bits = 0;
      return bits;
    },
    /** A click since the last call (canvas coordinates), or null. */
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    mouse() {
      return mouse;
    },
    keyDown(code) {
      return keys.has(code);
    },
    anyKey() {
      return keys.size > 0;
    },
  };
}
