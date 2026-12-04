// Keyboard and mouse input, translated into the game's verbs. Letters go to
// the tray, Backspace takes one back, Enter confirms (start / bank / restart),
// Esc or P pauses, and a click claims or releases the tile under the pointer.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

/**
 * Wire input on `canvas` to `handlers`:
 * { onLetter(ch), onBackspace(), onTap(fieldX, fieldY) }.
 * Confirm and pause are queued as actions for the main loop to take.
 * `toField(clientX, clientY)` converts a pointer position to field units.
 */
export function createInput(canvas, handlers, toField) {
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (event.key === 'Backspace') event.preventDefault();
      return;
    }
    if (/^[a-zA-Z]$/.test(event.key)) handlers.onLetter(event.key.toLowerCase());
    else if (event.key === 'Backspace') {
      event.preventDefault();
      handlers.onBackspace();
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      actions |= ACTION_CONFIRM;
    } else if (event.key === 'Escape' || event.key === 'p' || event.key === 'P') {
      actions |= ACTION_PAUSE;
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    const point = toField(event.clientX, event.clientY);
    handlers.onTap(point.x, point.y);
  });

  return {
    /** The queued confirm/pause actions since the last call; taking them clears them. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
