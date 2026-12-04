// The word list: loaded once from words.txt (a data file beside this script, so
// it costs the dossier no source text), held in a Set for instant validation.
// A small built-in core list keeps the game playable if the file cannot load.

import { LETTER_VALUES } from './config.js';

const FALLBACK_WORDS = [
  'the', 'rain', 'fall', 'word', 'storm', 'tide', 'wave', 'wind', 'spell', 'letter',
  'water', 'cloud', 'river', 'ocean', 'light', 'night', 'dream', 'stone', 'flame',
  'frost', 'bloom', 'stream', 'thunder', 'lantern', 'harbor', 'sail', 'shore', 'pearl',
  'coral', 'amber', 'golden', 'silver', 'winter', 'summer', 'meadow', 'forest',
];

let wordSet = new Set(FALLBACK_WORDS);
let wordList = [...FALLBACK_WORDS];

/** Load words.txt (lowercase, one word per line). Resolves when ready; never rejects. */
export async function loadWords() {
  try {
    const response = await fetch('./src/words.txt');
    if (!response.ok) return;
    const text = await response.text();
    const words = text.split(/\r?\n/).map((w) => w.trim().toLowerCase()).filter((w) => /^[a-z]{3,8}$/.test(w));
    if (words.length > 100) {
      wordSet = new Set(words);
      wordList = words;
    }
  } catch {
    // Offline file or blocked fetch: the fallback core list keeps the game whole.
  }
}

/** True when `word` (any case) is a playable word of 3-8 letters. */
export function isWord(word) {
  const w = String(word).toLowerCase();
  return w.length >= 3 && w.length <= 8 && wordSet.has(w);
}

/** How many words the game knows. */
export function wordCount() {
  return wordSet.size;
}

/** The Scrabble-style value of one letter, as printed on its tile. */
export function letterValue(letter) {
  return LETTER_VALUES[letter.toLowerCase()] ?? 1;
}

/** The summed tile value of a word, before length and combo multipliers. */
export function wordBaseValue(word) {
  let sum = 0;
  for (const ch of String(word).toLowerCase()) sum += letterValue(ch);
  return sum;
}

function letterCounts(letters) {
  const counts = {};
  for (const ch of letters) counts[ch] = (counts[ch] ?? 0) + 1;
  return counts;
}

function formable(word, counts) {
  const need = {};
  for (const ch of word) {
    need[ch] = (need[ch] ?? 0) + 1;
    if (need[ch] > (counts[ch] ?? 0)) return false;
  }
  return true;
}

/**
 * Every playable word that can be spelled from `letters` (an array of lowercase
 * letters), best first: longest, then highest base value. The autopilot and the
 * CLEAR SKY picker both hunt with this.
 */
export function formableWords(letters, limit = 8) {
  const counts = letterCounts(letters);
  const found = [];
  for (const word of wordList) {
    if (word.length > letters.length) continue;
    if (formable(word, counts)) found.push(word);
  }
  found.sort((a, b) => b.length - a.length || wordBaseValue(b) - wordBaseValue(a));
  return found.slice(0, limit);
}

/** A random playable word in a length range, drawn with the game's own RNG. */
export function pickWord(random, minLength, maxLength) {
  const pool = wordList.filter((w) => w.length >= minLength && w.length <= maxLength);
  if (pool.length === 0) return null;
  return pool[Math.floor(random() * pool.length)];
}
