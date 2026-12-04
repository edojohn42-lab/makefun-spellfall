// The screenshot scenes behind ?shot=howto|play|word|end. Each one plays the
// real rules forward from a fresh world, steered by a spelling autopilot that
// hunts the board for the best word it can form, types it letter by letter and
// banks it — so every frame is a true moment of a real round, and the same
// seed always stages the same frame.

import { STEP } from './config.js';
import { formableWords } from './words.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * A deterministic spelling bot. `typeEvery` is how many steps pass between
 * keystrokes; `choose` picks which formable word to hunt from the candidates
 * (best first). The bot retargets when a needed tile splashes: it banks a
 * shorter valid word from the tray if it can, else releases and hunts again.
 */
function createBot(world, { typeEvery = 7, choose = (words) => words[0], bankPause = 12, thinkPause = 3 } = {}) {
  let target = null;
  let cooldown = 0;
  let bankedWord = '';

  function boardLetters() {
    return world.state.tiles.filter((t) => !t.claimed).map((t) => t.letter);
  }

  function releaseAll() {
    while (world.state.tray.length > 0) world.backspace();
  }

  function retarget() {
    const candidates = formableWords(boardLetters(), 12);
    target = candidates.length > 0 ? choose(candidates) : null;
  }

  /** Advance the bot one step; returns the word it banked this step, if any. */
  function step() {
    bankedWord = '';
    if (world.state.over) return bankedWord;
    if (cooldown > 0) {
      cooldown -= 1;
      return bankedWord;
    }
    const tray = world.trayWord();
    if (target === null) {
      retarget();
      cooldown = thinkPause;
      return bankedWord;
    }
    if (tray === target) {
      const word = target;
      world.submitWord();
      bankedWord = word;
      target = null;
      cooldown = bankPause;
      return bankedWord;
    }
    if (!target.startsWith(tray)) {
      // The hunt broke (a tile splashed): salvage or start over.
      if (tray.length >= 3) {
        const word = tray;
        world.submitWord();
        bankedWord = word;
      } else {
        releaseAll();
      }
      target = null;
      cooldown = 6;
      return bankedWord;
    }
    const next = target[tray.length];
    const stray = world.typeLetter(next);
    if (stray) {
      if (tray.length >= 3) {
        const word = tray;
        world.submitWord();
        bankedWord = word;
      } else {
        releaseAll();
      }
      target = null;
      cooldown = 6;
      return bankedWord;
    }
    cooldown = typeEvery;
    return bankedWord;
  }

  return { step };
}

/** Prefer a meaty word (5-7 letters) for the lively scenes. */
function chooseMeaty(words) {
  return words.find((w) => w.length >= 5 && w.length <= 7) ?? words[0];
}

/** Prefer short words and dawdle: the end scene's bot plays like a beginner. */
function chooseTimid(words) {
  const short = words.filter((w) => w.length <= 4);
  return (short.length > 0 ? short[short.length - 1] : words[words.length - 1]);
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Any other name stages the how-to (title) scene.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    world.reset(false);
    // Phase 1: the bot plays honestly for ~26 s, building a real score and combo.
    const bot = createBot(world, { typeEvery: 11, bankPause: 20, thinkPause: 8, choose: chooseMeaty });
    const playSteps = Math.round(26 / STEP);
    for (let i = 0; i < playSteps && !world.state.over; i += 1) {
      bot.step();
      world.step(STEP);
    }
    // Phase 2: hands off the keyboard for ~6 s — the rain piles up and the flood rises.
    const idleSteps = Math.round(6 / STEP);
    for (let i = 0; i < idleSteps && !world.state.over; i += 1) world.step(STEP);
    // Phase 3: reach for the next word — claim its first letters into the tray and hold.
    const letters = world.state.tiles.filter((t) => !t.claimed).map((t) => t.letter);
    const next = chooseMeaty(formableWords(letters, 8)) ?? formableWords(letters, 3)[0];
    if (next) {
      const claimCount = Math.max(3, next.length - 1);
      for (let i = 0; i < Math.min(claimCount, next.length); i += 1) {
        world.typeLetter(next[i]);
        for (let j = 0; j < 4; j += 1) world.step(STEP);
      }
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'word') {
    world.reset(false);
    const bot = createBot(world, { typeEvery: 13, bankPause: 30, thinkPause: 10, choose: chooseMeaty });
    const limit = Math.round(150 / STEP);
    let bankedAt = -1;
    for (let i = 0; i < limit; i += 1) {
      if (bankedAt >= 0) {
        // Freeze the bot and let the bank's popup and particles hang in the air.
        world.step(STEP);
        if (i - bankedAt >= 21) break;
        continue;
      }
      const banked = bot.step();
      world.step(STEP);
      if (banked.length >= 6) bankedAt = i;
      if (world.state.over) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    world.reset(false);
    const bot = createBot(world, { typeEvery: 22, choose: chooseTimid });
    const limit = Math.round(400 / STEP);
    for (let i = 0; i < limit; i += 1) {
      bot.step();
      world.step(STEP);
      if (world.state.over) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  // howto: a gentle attract-mode board behind the title panel.
  world.reset(true);
  const bot = createBot(world, { typeEvery: 10, choose: chooseMeaty });
  const limit = Math.round(6 / STEP);
  for (let i = 0; i < limit; i += 1) {
    bot.step();
    world.step(STEP);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
