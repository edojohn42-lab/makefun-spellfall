// SPELLFALL tuning: the field, the rain, the flood, the letter economy and the
// palette live here so every other file reads its numbers from one place.

/** The logical field the renderer scales to the window. */
export const FIELD = { width: 1280, height: 720 };

/** Fixed simulation step (seconds): the world advances in these, never in frame times. */
export const STEP = 1 / 60;

/** A round lasts this long unless the flood tops out first. */
export const ROUND_SECONDS = 90;

/** Tiles fall in this many columns across the field. */
export const COLUMNS = 10;

/** Tile edge length in field units. */
export const TILE = 78;

/** The height of the HUD band at the top; tiles spawn above it and fall through it. */
export const HUD_HEIGHT = 86;

/**
 * The flood: each tile that lands in the water raises it one notch, each banked
 * letter lowers it one notch. The round ends when the water surface climbs to
 * FLOOD_TOP.
 */
export const WATER = { notch: 15, floor: FIELD.height, topLimit: 168 };

/** Rain: spawn interval (seconds between tiles) and fall speed at three round phases. */
export const RAIN = [
  { until: 30, interval: 0.98, speed: 58 },
  { until: 60, interval: 0.78, speed: 82 },
  { until: Infinity, interval: 0.58, speed: 112 },
];

/** Scrabble-style letter values, printed on every tile so scoring is never hidden. */
export const LETTER_VALUES = {
  a: 1, b: 3, c: 3, d: 2, e: 1, f: 4, g: 2, h: 4, i: 1, j: 8, k: 5, l: 1, m: 3,
  n: 1, o: 1, p: 3, q: 10, r: 1, s: 1, t: 1, u: 1, v: 4, w: 4, x: 8, y: 4, z: 10,
};

/** Spawn weights: the classic 98-tile distribution, so vowels stay plentiful. */
export const LETTER_WEIGHTS = {
  a: 9, b: 2, c: 2, d: 4, e: 12, f: 2, g: 3, h: 2, i: 9, j: 1, k: 1, l: 4, m: 2,
  n: 6, o: 8, p: 2, q: 1, r: 6, s: 4, t: 6, u: 4, v: 2, w: 2, x: 1, y: 2, z: 1,
};

/** Every fifth banked word raises a CLEAR SKY target worth a bonus and a big water drop. */
export const TARGET = { every: 5, minLength: 5, maxLength: 7, seconds: 24, bonusBase: 250, bonusPerLetter: 50, waterDrop: 6 };

/** localStorage key for the best score. */
export const BEST_KEY = 'spellfall-best';

/** The storm-lantern palette: deep teal sky, foam-white tiles, warm amber lantern light. */
export const PALETTE = {
  skyTop: '#0a3542',
  skyBottom: '#04141d',
  ink: '#0b2231',
  foam: '#f4ecd9',
  foamEdge: '#cdbf9f',
  tileInk: '#12303f',
  amber: '#ffb43a',
  amberDeep: '#e07f1f',
  gold: '#ffd94d',
  water: 'rgba(23, 124, 143, 0.82)',
  waterDeep: 'rgba(9, 62, 82, 0.92)',
  foamLine: '#bfe8e2',
  good: '#57e6a3',
  bad: '#ff6b5e',
  rare: '#c792ff',
  panel: 'rgba(6, 30, 41, 0.88)',
  panelEdge: 'rgba(140, 220, 205, 0.35)',
  text: '#eaf6f1',
  dim: '#9fc4bb',
};
