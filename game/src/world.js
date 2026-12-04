// SPELLFALL's rules, pure and deterministic: letter tiles rain into a rising
// flood; the player claims falling tiles by typing (or clicking) their letters
// and banks real words to push the water back down. No rendering, no DOM — the
// same seed always plays the same round, which is what the Daily Tide and the
// screenshot staging rely on.

import { COLUMNS, FIELD, HUD_HEIGHT, LETTER_WEIGHTS, RAIN, ROUND_SECONDS, TARGET, TILE, WATER } from './config.js';
import { createRandom, randomInt } from './random.js';
import { isWord, pickWord, wordBaseValue } from './words.js';

export const EVENT_BANK = 1;
export const EVENT_MISS = 2;
export const EVENT_OVER = 4;
export const EVENT_SPLASH = 8;
export const EVENT_TARGET = 16;
export const EVENT_STRAY = 32;

/** The x centre of a rain column. */
export function columnX(col) {
  return (col + 0.5) * (FIELD.width / COLUMNS);
}

const LETTER_BAG = Object.entries(LETTER_WEIGHTS).flatMap(([letter, count]) => Array(count).fill(letter));

export function createWorld(seed) {
  const state = {
    seed,
    random: createRandom(seed),
    tiles: [],
    tray: [],
    nextId: 1,
    score: 0,
    combo: 0,
    bestCombo: 0,
    banked: 0,
    longest: 0,
    longestWord: '',
    water: 0,
    elapsed: 0,
    spawnIn: 0.4,
    over: false,
    reason: '',
    target: null,
    sinceTarget: 0,
    popups: [],
    parts: [],
    shake: 0,
    message: '',
    messageTtl: 0,
    attract: false,
  };

  function waterSurfaceY() {
    return WATER.floor - state.water * WATER.notch;
  }

  function rainPhase() {
    for (const phase of RAIN) if (state.elapsed < phase.until) return phase;
    return RAIN[RAIN.length - 1];
  }

  function drawLetter() {
    return LETTER_BAG[Math.floor(state.random() * LETTER_BAG.length)];
  }

  function spawnTile(letter = null, golden = false, yOverride = null) {
    const col = randomInt(state.random, COLUMNS);
    const phase = rainPhase();
    const tile = {
      id: state.nextId++,
      col,
      x: columnX(col),
      y: yOverride ?? (HUD_HEIGHT - TILE - 6 + state.random() * 30),
      letter: letter ?? drawLetter(),
      golden,
      claimed: false,
      speed: phase.speed * (0.85 + state.random() * 0.3),
    };
    state.tiles.push(tile);
    return tile;
  }

  function burst(x, y, color, count = 10) {
    for (let i = 0; i < count; i += 1) {
      const angle = state.random() * Math.PI * 2;
      const power = 40 + state.random() * 130;
      state.parts.push({ x, y, vx: Math.cos(angle) * power, vy: Math.sin(angle) * power - 60, life: 0, ttl: 0.5 + state.random() * 0.5, color, size: 2 + state.random() * 3 });
    }
  }

  function popup(x, y, text, color, big = false) {
    state.popups.push({ x, y, text, color, big, life: 0, ttl: big ? 1.6 : 1.15 });
  }

  function raiseTarget() {
    const word = pickWord(state.random, TARGET.minLength, TARGET.maxLength);
    if (!word) return;
    state.target = { word, left: TARGET.seconds };
    for (const ch of word) spawnTile(ch, true);
    popup(FIELD.width / 2, 216, '★ CLEAR SKY ★', '#ffd94d', true);
  }

  function endRound(reason) {
    state.over = true;
    state.reason = reason;
  }

  /** Advance the world one fixed step; returns the events that happened in it. */
  function step(dt) {
    let events = 0;
    if (state.over) return events;
    if (!state.attract) state.elapsed += dt;
    const phase = rainPhase();

    state.spawnIn -= dt;
    while (state.spawnIn <= 0) {
      spawnTile();
      state.spawnIn += phase.interval;
    }

    const surface = waterSurfaceY();
    const falling = [];
    for (const tile of state.tiles) {
      if (!tile.claimed) tile.y += tile.speed * dt;
      if (!tile.claimed && tile.y + TILE >= surface) {
        state.water += 1;
        burst(tile.x, surface, '#7fd4c9', 7);
        events |= EVENT_SPLASH;
      } else {
        falling.push(tile);
      }
    }
    state.tiles = falling;

    if (state.target) {
      state.target.left -= dt;
      if (state.target.left <= 0) state.target = null;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    if (state.messageTtl > 0) {
      state.messageTtl -= dt;
      if (state.messageTtl <= 0) state.message = '';
    }
    for (const p of state.popups) p.life += dt;
    state.popups = state.popups.filter((p) => p.life < p.ttl);
    for (const p of state.parts) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
    }
    state.parts = state.parts.filter((p) => p.life < p.ttl);

    if (state.attract) {
      if (state.water > 16) state.water = 4;
    } else if (waterSurfaceY() <= WATER.topLimit) {
      endRound('flood');
      events |= EVENT_OVER;
    } else if (state.elapsed >= ROUND_SECONDS) {
      endRound('time');
      events |= EVENT_OVER;
    }
    return events;
  }

  function tileById(id) {
    return state.tiles.find((t) => t.id === id) ?? null;
  }

  function claim(tile) {
    if (!tile || tile.claimed || state.over) return false;
    tile.claimed = true;
    state.tray.push(tile.id);
    return true;
  }

  function release(tile) {
    if (!tile || !tile.claimed) return;
    tile.claimed = false;
    state.tray = state.tray.filter((id) => id !== tile.id);
  }

  /** Type a letter: claim the lowest falling tile showing it. A letter that is not falling is a stray and breaks the combo. */
  function typeLetter(letter) {
    const ch = String(letter).toLowerCase();
    if (!/^[a-z]$/.test(ch) || state.over) return 0;
    let best = null;
    for (const tile of state.tiles) {
      if (!tile.claimed && tile.letter === ch && (best === null || tile.y > best.y)) best = tile;
    }
    if (best === null) {
      state.combo = 0;
      state.shake = Math.max(state.shake, 0.25);
      state.message = `NO “${ch.toUpperCase()}” IS FALLING`;
      state.messageTtl = 1.1;
      return EVENT_STRAY;
    }
    claim(best);
    return 0;
  }

  /** Click/tap a tile: claim it, or release it if it is already in the tray. */
  function tapTile(tile) {
    if (!tile || state.over) return;
    if (tile.claimed) release(tile);
    else claim(tile);
  }

  /** Undo the last claimed letter. */
  function backspace() {
    const id = state.tray[state.tray.length - 1];
    if (id !== undefined) release(tileById(id));
  }

  /** The word currently assembled in the tray, lowercase. */
  function trayWord() {
    return state.tray.map((id) => tileById(id)?.letter ?? '').join('');
  }

  /** Bank the tray's word if it is real; otherwise break the combo and release the tiles. */
  function submitWord() {
    const word = trayWord();
    if (word.length === 0) return 0;
    if (word.length < 3 || !isWord(word)) {
      state.combo = 0;
      state.shake = 0.35;
      state.message = word.length < 3 ? 'WORDS NEED 3+ LETTERS' : `NOT A WORD: ${word.toUpperCase()}`;
      state.messageTtl = 1.3;
      for (const id of [...state.tray]) release(tileById(id));
      return EVENT_MISS;
    }
    const base = wordBaseValue(word);
    const lengthMult = 1 + (word.length - 3) * 0.5;
    const comboMult = 1 + Math.min(state.combo, 10) * 0.2;
    let points = Math.round(base * lengthMult * comboMult);
    let events = EVENT_BANK;
    const hitTarget = state.target !== null && word === state.target.word;
    if (hitTarget) {
      points += TARGET.bonusBase + TARGET.bonusPerLetter * word.length;
      state.target = null;
      events |= EVENT_TARGET;
    }
    const trayTiles = state.tray.map((id) => tileById(id)).filter(Boolean);
    for (const tile of trayTiles) burst(tile.x, tile.y + TILE / 2, tile.golden ? '#ffd94d' : '#ffb43a', 8);
    state.tiles = state.tiles.filter((t) => !t.claimed);
    state.tray = [];
    state.score += points;
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.banked += 1;
    if (word.length > state.longest) {
      state.longest = word.length;
      state.longestWord = word;
    }
    state.water = Math.max(0, state.water - word.length - (hitTarget ? TARGET.waterDrop : 0));
    popup(FIELD.width / 2, FIELD.height - 150, `+${points}  ${word.toUpperCase()}`, hitTarget ? '#ffd94d' : '#ffb43a', hitTarget || word.length >= 6);
    state.sinceTarget += 1;
    if (state.sinceTarget >= TARGET.every && state.target === null) {
      state.sinceTarget = 0;
      raiseTarget();
    }
    return events;
  }

  /** Seconds left in the round. */
  function timeLeft() {
    return Math.max(0, ROUND_SECONDS - state.elapsed);
  }

  /** Start over with the same seed (the same rain falls again), with the board already alive. */
  function reset(attract = false) {
    const fresh = createWorld(state.seed);
    Object.assign(state, fresh.state, { attract });
    // Pre-fill the sky so a round (and the title board) starts with letters to hunt.
    for (let i = 0; i < 7; i += 1) {
      spawnTile(null, false, HUD_HEIGHT + 16 + i * 54 + state.random() * 22);
    }
  }

  return { state, step, typeLetter, tapTile, backspace, submitWord, trayWord, tileById, waterSurfaceY, timeLeft, reset };
}
