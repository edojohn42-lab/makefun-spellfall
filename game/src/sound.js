// Tiny synthesized sound: WebAudio bleeps made in code, so the game ships no
// audio files. A banked word chimes an arpeggio that climbs with the combo, a
// miss thuds, a splash fizzes, and the end of a round rolls down. Sound starts
// only after the player's first key or click (the browser's autoplay rule).

let ctx = null;

function ensureContext() {
  if (ctx !== null) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Call from any user gesture so later sounds are allowed to play. */
export function unlockSound() {
  const ac = ensureContext();
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
}

function tone(freq, delay, dur, type = 'sine', gain = 0.12) {
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function fizz(delay = 0) {
  const ac = ensureContext();
  if (!ac) return;
  const dur = 0.18;
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const amp = ac.createGain();
  amp.gain.value = 0.05;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(ac.currentTime + delay);
}

/** A claimed letter's soft tick — the pitch climbs as the tray fills, so a long word sounds like a run up a ladder. */
export function tickSound(trayLength = 0) {
  tone(660 * Math.pow(1.059, Math.min(trayLength, 8)), 0, 0.06, 'triangle', 0.05);
}

/** A banked word: three notes climbing with the combo. */
export function bankSound(combo) {
  const base = 392 * Math.pow(1.059, Math.min(combo, 10));
  tone(base, 0, 0.12, 'triangle', 0.11);
  tone(base * 1.25, 0.07, 0.12, 'triangle', 0.11);
  tone(base * 1.5, 0.14, 0.2, 'triangle', 0.12);
}

/** The CLEAR SKY bonus: a brighter, longer chime. */
export function targetSound() {
  tone(784, 0, 0.14, 'sine', 0.12);
  tone(988, 0.09, 0.14, 'sine', 0.12);
  tone(1175, 0.18, 0.16, 'sine', 0.12);
  tone(1568, 0.27, 0.3, 'sine', 0.12);
}

/** A miss or a stray letter: a dull thud. */
export function missSound() {
  tone(140, 0, 0.16, 'square', 0.07);
  tone(98, 0.02, 0.2, 'square', 0.06);
}

/** A tile lost to the water. */
export function splashSound() {
  fizz();
}

/** The round's end: a short roll down (or up, when the tide was survived). */
export function overSound(survived) {
  const notes = survived ? [392, 523, 659, 784] : [392, 330, 262, 196];
  notes.forEach((freq, i) => tone(freq, i * 0.13, 0.22, 'triangle', 0.11));
}
