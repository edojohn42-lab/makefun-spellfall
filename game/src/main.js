// SPELLFALL's boot and one loop: the word list loads, then input is read every
// frame, the world advances in fixed 1/60 s steps, and the renderer paints
// what is there. Screens: title (with the how-to panel), play, paused, over.
//
// ?seed=N fixes the rain. With no seed the rain is the Daily Tide: the same
// seed for everyone each calendar day. ?shot=howto|play|word|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { dailySeed } from './random.js';
import { loadWords } from './words.js';
import { createWorld, EVENT_BANK, EVENT_MISS, EVENT_OVER, EVENT_SPLASH, EVENT_TARGET } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { bankSound, missSound, overSound, splashSound, targetSound, tickSound, unlockSound } from './sound.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const isDaily = !Number.isInteger(seedParam);
const seed = Number.isInteger(seedParam) ? seedParam : dailySeed();

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
function dailyLabel() {
  const d = new Date();
  return `DAILY TIDE — ${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
const meta = { dailyLabel: isDaily ? dailyLabel() : `SEEDED RAIN № ${seed}`, daily: isDaily };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best lasts this visit only.
  }
}

await loadWords();
const world = createWorld(seed);

// A small handle for scripted playtests: the same state the renderer paints.
window.__spellfall = { world, seed };

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.waterSurfaceY(), meta);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  world.reset(true);

  function announce(message) {
    status.textContent = message;
  }

  function startRound() {
    world.reset(false);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Type the falling letters to spell words; Enter banks them.');
  }

  function endRound() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    overSound(world.state.reason === 'time');
    announce(`Round over. Score ${world.state.score}. Best ${best}.`);
  }

  const input = createInput(canvas, {
    onLetter(ch) {
      unlockSound();
      if (screen !== SCREEN_PLAY) return;
      const stray = world.typeLetter(ch);
      if (stray) missSound();
      else tickSound(world.state.tray.length);
    },
    onBackspace() {
      if (screen === SCREEN_PLAY) world.backspace();
    },
    onTap(x, y) {
      unlockSound();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startRound();
        return;
      }
      if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        return;
      }
      // The topmost tile under the pointer (claimed tiles sit above the water).
      const hits = world.state.tiles.filter((t) => x >= t.x - 39 && x <= t.x + 39 && y >= t.y && y <= t.y + 78);
      if (hits.length > 0) {
        const tile = hits[hits.length - 1];
        world.tapTile(tile);
        tickSound(world.state.tray.length);
      }
    },
  }, (cx, cy) => renderer.toField(cx, cy));

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      unlockSound();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startRound();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      else if (screen === SCREEN_PLAY) {
        const events = world.submitWord();
        if (events & EVENT_TARGET) targetSound();
        else if (events & EVENT_BANK) bankSound(world.state.combo);
        else if (events & EVENT_MISS) missSound();
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function stepOnce() {
    const events = world.step(STEP);
    if (events & EVENT_SPLASH) splashSound();
    if (events & EVENT_OVER && screen === SCREEN_PLAY) endRound();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY || screen === SCREEN_TITLE) {
      while (accumulator >= STEP) {
        stepOnce();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY && screen !== SCREEN_TITLE) {
          accumulator = 0;
          break;
        }
      }
      // However the world ended, the round ends with it.
      if (screen === SCREEN_PLAY && world.state.over) endRound();
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.waterSurfaceY(), meta);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Spellfall. Letters rain; type them to spell words before the flood. Press Enter to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
