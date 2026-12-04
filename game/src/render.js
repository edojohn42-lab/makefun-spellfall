// SPELLFALL's canvas renderer: a storm-lantern tide — deep teal sky, foam-white
// letter tiles with amber lantern glow, and a translucent flood rising from
// the bottom. Everything is drawn in a fixed 1280x720 field and scaled to the
// window, and every screen (title/how-to, play, paused, results) is painted
// from the world state alone, so a staged frame is a true render of the game.

import { FIELD, HUD_HEIGHT, LETTER_VALUES, PALETTE, TILE } from './config.js';
import { isWord } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = (px, weight = 700) => `${weight} ${px}px system-ui, 'Segoe UI', Roboto, sans-serif`;

// A fixed star field, scattered once with a tiny local generator so the sky is
// the same in every frame and every screenshot.
const STARS = (() => {
  let a = 1234567;
  const rnd = () => {
    a = (a * 1103515245 + 12345) & 0x7fffffff;
    return a / 0x7fffffff;
  };
  return Array.from({ length: 110 }, () => ({ x: rnd() * FIELD.width, y: rnd() * 430, r: rnd() * 1.6 + 0.4, tw: rnd() }));
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let view = { scale: 1, ox: 0, oy: 0, w: 0, h: 0 };

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const scale = Math.min(w / FIELD.width, h / FIELD.height);
    view = { scale: scale * dpr, ox: (w * dpr - FIELD.width * scale * dpr) / 2, oy: (h * dpr - FIELD.height * scale * dpr) / 2, w, h };
  }
  window.addEventListener('resize', resize);
  resize();

  /** Convert a client (CSS pixel) point to field units, for pointer input. */
  function toField(clientX, clientY) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = view.scale;
    return { x: (clientX * dpr - view.ox) / scale, y: (clientY * dpr - view.oy) / scale };
  }

  function drawSky(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.55, '#072733');
    grad.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // The lantern moon, top right.
    const moon = ctx.createRadialGradient(1150, 92, 6, 1150, 92, 130);
    moon.addColorStop(0, 'rgba(255, 205, 110, 0.85)');
    moon.addColorStop(0.25, 'rgba(255, 180, 58, 0.28)');
    moon.addColorStop(1, 'rgba(255, 180, 58, 0)');
    ctx.fillStyle = moon;
    ctx.fillRect(990, 0, 290, 260);
    ctx.fillStyle = '#ffd98c';
    ctx.beginPath();
    ctx.arc(1150, 92, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(230, 170, 80, 0.5)';
    ctx.beginPath();
    ctx.arc(1140, 84, 6, 0, Math.PI * 2);
    ctx.arc(1162, 102, 4, 0, Math.PI * 2);
    ctx.fill();
    // Stars.
    for (const s of STARS) {
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(state.elapsed * 0.7 + s.tw * 6.28));
      ctx.fillStyle = '#cfe8df';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Rain streaks, drifting with time.
    ctx.strokeStyle = 'rgba(160, 210, 205, 0.13)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const drift = (state.elapsed * 260) % 90;
    for (let x = -60; x < FIELD.width + 60; x += 90) {
      for (let y = -40; y < FIELD.height; y += 130) {
        const sx = x + ((y * 7) % 50) - drift * 0.4;
        const sy = (y + drift) % (FIELD.height + 60) - 30;
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - 7, sy + 26);
      }
    }
    ctx.stroke();
  }

  function drawTile(tile, state) {
    const x = tile.x - TILE / 2;
    const y = tile.y;
    ctx.save();
    if (tile.claimed) {
      ctx.shadowColor = 'rgba(255, 180, 58, 0.9)';
      ctx.shadowBlur = 22;
    } else if (tile.golden) {
      ctx.shadowColor = 'rgba(255, 217, 77, 0.8)';
      ctx.shadowBlur = 16;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = 7;
      ctx.shadowOffsetY = 3;
    }
    const face = ctx.createLinearGradient(x, y, x, y + TILE);
    if (tile.golden) {
      face.addColorStop(0, '#ffe98a');
      face.addColorStop(1, '#f2b63c');
    } else {
      face.addColorStop(0, '#fffaf0');
      face.addColorStop(1, '#e6dcc2');
    }
    roundRect(ctx, x, y, TILE, TILE, 13);
    ctx.fillStyle = face;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.lineWidth = tile.claimed ? 5 : 2.5;
    ctx.strokeStyle = tile.claimed ? PALETTE.amber : tile.golden ? '#c98f1b' : PALETTE.foamEdge;
    ctx.stroke();
    // Rim light along the top edge.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 3);
    ctx.lineTo(x + TILE - 12, y + 3);
    ctx.stroke();
    ctx.fillStyle = PALETTE.tileInk;
    ctx.font = FONT(46);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tile.letter.toUpperCase(), tile.x, y + TILE / 2 - 3);
    // The value chip.
    const value = tileValueOf(tile.letter);
    ctx.font = FONT(21);
    const vw = value >= 10 ? 30 : 24;
    roundRect(ctx, x + TILE - vw - 5, y + TILE - 27, vw, 22, 6);
    ctx.fillStyle = value >= 8 ? PALETTE.rare : value >= 4 ? PALETTE.amberDeep : 'rgba(18, 48, 63, 0.16)';
    ctx.fill();
    ctx.fillStyle = value >= 4 ? '#fff7e6' : PALETTE.tileInk;
    ctx.fillText(String(value), x + TILE - vw / 2 - 5, y + TILE - 15);
    if (tile.claimed) {
      const order = state.tray.indexOf(tile.id) + 1;
      ctx.beginPath();
      ctx.arc(x + 13, y + 13, 11, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.amber;
      ctx.fill();
      ctx.fillStyle = '#231303';
      ctx.font = FONT(15);
      ctx.fillText(String(order), x + 13, y + 14);
    }
    ctx.restore();
  }

  function drawWater(state, surfaceY) {
    if (surfaceY >= FIELD.height) return;
    const t = state.elapsed;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, FIELD.height);
    for (let x = 0; x <= FIELD.width; x += 16) {
      const y = surfaceY + Math.sin(x * 0.021 + t * 2.1) * 4 + Math.sin(x * 0.052 - t * 3.3) * 2;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(FIELD.width, FIELD.height);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, surfaceY, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.water);
    grad.addColorStop(1, PALETTE.waterDeep);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = PALETTE.foamLine;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    for (let x = 0; x <= FIELD.width; x += 16) {
      const y = surfaceY + Math.sin(x * 0.021 + t * 2.1) * 4 + Math.sin(x * 0.052 - t * 3.3) * 2;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Bubbles rising inside the flood.
    ctx.fillStyle = 'rgba(210, 245, 238, 0.35)';
    for (let i = 0; i < 26; i += 1) {
      const bx = ((i * 173.3) % FIELD.width);
      const by = surfaceY + 14 + (((i * 97.7) + t * (12 + (i % 5) * 5)) % Math.max(30, FIELD.height - surfaceY - 20));
      ctx.beginPath();
      ctx.arc(bx, by, 1.6 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTray(state) {
    const word = state.tray.map((id) => state.tiles.find((t) => t.id === id)?.letter ?? '').join('');
    const valid = word.length >= 3 && isWord(word);
    const chipW = 52;
    const chipH = 62;
    const width = Math.max(430, word.length * (chipW + 8) + 36);
    const x = (FIELD.width - width) / 2;
    const y = FIELD.height - 116;
    ctx.save();
    roundRect(ctx, x, y, width, 92, 16);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = word.length === 0 ? PALETTE.panelEdge : valid ? PALETTE.good : PALETTE.amber;
    ctx.stroke();
    if (word.length === 0) {
      ctx.fillStyle = PALETTE.dim;
      ctx.font = FONT(25, 600);
      ctx.textAlign = 'center';
      ctx.fillText('Type letters that are falling…', FIELD.width / 2, y + 38);
      ctx.font = FONT(19, 600);
      ctx.fillText('ENTER banks a word · BACKSPACE takes a letter back', FIELD.width / 2, y + 68);
    } else {
      const startX = FIELD.width / 2 - (word.length * (chipW + 8) - 8) / 2;
      for (let i = 0; i < word.length; i += 1) {
        const cx = startX + i * (chipW + 8);
        roundRect(ctx, cx, y + 10, chipW, chipH, 9);
        const face = ctx.createLinearGradient(cx, y + 10, cx, y + 10 + chipH);
        face.addColorStop(0, '#fffaf0');
        face.addColorStop(1, '#e6dcc2');
        ctx.fillStyle = face;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = PALETTE.foamEdge;
        ctx.stroke();
        ctx.fillStyle = PALETTE.tileInk;
        ctx.font = FONT(36);
        ctx.textAlign = 'center';
        ctx.fillText(word[i].toUpperCase(), cx + chipW / 2, y + 10 + chipH / 2 + 1);
      }
      ctx.font = FONT(19, 600);
      ctx.fillStyle = valid ? PALETTE.good : PALETTE.dim;
      ctx.textAlign = 'center';
      const hint = valid
        ? `✓ A REAL WORD — ENTER TO BANK ${projectedScore(state, word)} PTS`
        : (word.length < 3 ? `${word.length} letter${word.length === 1 ? '' : 's'} — words need 3+` : 'not a word — ENTER won’t bank it');
      ctx.fillText(hint, FIELD.width / 2, y + 86 - 4);
    }
    ctx.restore();
  }

  function drawHud(state, best) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 20, 29, 0.92)';
    ctx.fillRect(0, 0, FIELD.width, HUD_HEIGHT);
    ctx.fillStyle = 'rgba(140, 220, 205, 0.25)';
    ctx.fillRect(0, HUD_HEIGHT - 2, FIELD.width, 2);
    ctx.textBaseline = 'middle';
    // Score, left.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.dim;
    ctx.font = FONT(19, 600);
    ctx.fillText('SCORE', 28, 26);
    ctx.fillStyle = PALETTE.text;
    ctx.font = FONT(42);
    ctx.fillText(String(state.score), 28, 60);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = FONT(19, 600);
    ctx.fillText(`WORDS ${state.banked}   BEST ${Math.max(best, state.score)}`, 190, 62);
    // Combo, centre.
    const mult = 1 + Math.min(state.combo, 10) * 0.2;
    ctx.textAlign = 'center';
    ctx.fillStyle = state.combo > 0 ? PALETTE.amber : PALETTE.dim;
    ctx.font = FONT(34);
    ctx.fillText(state.combo > 0 ? `COMBO ×${mult.toFixed(1)}` : 'COMBO ×1.0', FIELD.width / 2, 34);
    for (let i = 0; i < 10; i += 1) {
      roundRect(ctx, FIELD.width / 2 - 110 + i * 22, 56, 17, 12, 4);
      ctx.fillStyle = i < Math.min(state.combo, 10) ? PALETTE.amber : 'rgba(159, 196, 187, 0.25)';
      ctx.fill();
    }
    // Time, right.
    const left = Math.max(0, 90 - state.elapsed);
    const mm = Math.floor(left / 60);
    const ss = String(Math.floor(left % 60)).padStart(2, '0');
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.dim;
    ctx.font = FONT(19, 600);
    ctx.fillText('TIME', FIELD.width - 28, 26);
    ctx.fillStyle = left <= 10 && !state.over ? PALETTE.bad : PALETTE.text;
    ctx.font = FONT(42);
    ctx.fillText(`${mm}:${ss}`, FIELD.width - 28, 60);
    roundRect(ctx, FIELD.width - 208, 76, 180, 7, 4);
    ctx.fillStyle = 'rgba(159, 196, 187, 0.25)';
    ctx.fill();
    roundRect(ctx, FIELD.width - 208, 76, 180 * (left / 90), 7, 4);
    ctx.fillStyle = left <= 10 ? PALETTE.bad : PALETTE.good;
    ctx.fill();
    // CLEAR SKY target banner.
    if (state.target) {
      const label = `★ CLEAR SKY: SPELL “${state.target.word.toUpperCase()}” — ${Math.ceil(state.target.left)}s`;
      ctx.font = FONT(23);
      const w = ctx.measureText(label).width + 36;
      roundRect(ctx, (FIELD.width - w) / 2, HUD_HEIGHT + 10, w, 38, 19);
      ctx.fillStyle = 'rgba(80, 58, 4, 0.85)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = PALETTE.gold;
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.textAlign = 'center';
      ctx.fillText(label, FIELD.width / 2, HUD_HEIGHT + 30);
    }
    ctx.restore();
  }

  function drawPopups(state) {
    for (const p of state.popups) {
      const fade = 1 - p.life / p.ttl;
      ctx.save();
      ctx.globalAlpha = Math.min(1, fade * 1.6);
      ctx.font = FONT(p.big ? 40 : 30);
      ctx.textAlign = 'center';
      ctx.fillStyle = p.color;
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 8;
      ctx.fillText(p.text, p.x, p.y - p.life * 46);
      ctx.restore();
    }
    for (const p of state.parts) {
      ctx.save();
      ctx.globalAlpha = 1 - p.life / p.ttl;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function panel(x, y, w, h) {
    roundRect(ctx, x, y, w, h, 18);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
  }

  function drawTitle(state, best, meta) {
    ctx.fillStyle = 'rgba(3, 16, 23, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Logo block, left.
    ctx.save();
    ctx.textAlign = 'left';
    const logoGrad = ctx.createLinearGradient(0, 130, 0, 240);
    logoGrad.addColorStop(0, '#ffe9b0');
    logoGrad.addColorStop(0.55, PALETTE.amber);
    logoGrad.addColorStop(1, PALETTE.amberDeep);
    ctx.fillStyle = logoGrad;
    ctx.font = FONT(104, 800);
    ctx.shadowColor = 'rgba(255, 160, 40, 0.45)';
    ctx.shadowBlur = 26;
    ctx.fillText('SPELLFALL', 56, 196);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.text;
    ctx.font = FONT(30, 600);
    ctx.fillText('Letters rain. Spell the weather.', 60, 258);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = FONT(24, 600);
    ctx.fillText('A 90-second spelling arcade in a rising flood.', 60, 296);
    // Sample tiles row.
    const samples = [['E', 1], ['A', 1], ['D', 2], ['B', 3], ['K', 5], ['J', 8], ['Q', 10]];
    samples.forEach(([ch, v], i) => {
      drawTile({ id: -1 - i, x: 96 + i * 92, y: 348, letter: ch.toLowerCase(), golden: v >= 8, claimed: false }, state);
    });
    ctx.fillStyle = PALETTE.dim;
    ctx.font = FONT(21, 600);
    ctx.fillText('Rare letters are worth more — Q and Z pay 10.', 60, 452);
    ctx.fillStyle = PALETTE.text;
    ctx.font = FONT(27);
    ctx.fillText(meta.dailyLabel, 60, 540);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = FONT(22, 600);
    ctx.fillText(meta.daily ? 'The same rain falls for everyone today. Beat your best!' : 'A seeded rain, the same every run. Beat your best!', 60, 574);
    if (best > 0) {
      ctx.fillStyle = PALETTE.amber;
      ctx.font = FONT(27);
      ctx.fillText(`BEST SCORE  ${best}`, 60, 622);
    }
    ctx.fillStyle = PALETTE.good;
    ctx.font = FONT(30);
    ctx.fillText('▶  PRESS ENTER OR CLICK TO PLAY', 60, 672);
    ctx.restore();
    // How-to panel, right.
    panel(688, 88, 536, 576);
    ctx.save();
    ctx.textAlign = 'left';
    let y = 130;
    const line = (text, { size = 22.5, color = PALETTE.text, weight = 600, gap = 31 } = {}) => {
      ctx.fillStyle = color;
      ctx.font = FONT(size, weight);
      ctx.fillText(text, 718, y);
      y += gap;
    };
    line('HOW TO PLAY', { size: 30, color: PALETTE.amber, weight: 800, gap: 40 });
    line('Letter tiles rain from the sky.');
    line('Type letters that are falling to claim them.');
    line('ENTER banks a real word of 3–8 letters.');
    line('A tile in the water raises the flood —');
    line('every banked word pushes it back down.', { gap: 38 });
    line('CONTROLS', { size: 24, color: PALETTE.amber, weight: 800, gap: 34 });
    line('TYPE — claim letters');
    line('CLICK — claim or release a tile');
    line('ENTER — bank the word');
    line('⌫ — take a letter back      P / ESC — pause', { gap: 38 });
    line('SCORING & TWISTS', { size: 24, color: PALETTE.amber, weight: 800, gap: 34 });
    line('Score = letter values × length × combo.');
    line('A letter that is not falling breaks your combo!');
    line('Every 5th word raises a golden CLEAR SKY word.');
    line('Spell it for a big bonus and a calmer sea.');
    ctx.restore();
  }

  function verdictFor(score) {
    if (score >= 2500) return 'STORM POET!';
    if (score >= 1800) return 'WORDSMITH!';
    if (score >= 1200) return 'TIDE-TAMER!';
    if (score >= 700) return 'SPELLBINDING!';
    if (score >= 350) return 'RAIN READER!';
    return 'APPRENTICE OF DRIZZLE';
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(3, 14, 20, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(340, 108, 600, 500);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = state.reason === 'flood' ? PALETTE.bad : PALETTE.good;
    ctx.font = FONT(40, 800);
    ctx.fillText(state.reason === 'flood' ? 'THE FLOOD TOOK THE BOARD' : 'THE TIDE RESTS', FIELD.width / 2, 168);
    ctx.fillStyle = PALETTE.amber;
    ctx.font = FONT(34, 800);
    ctx.fillText(verdictFor(state.score), FIELD.width / 2, 214);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = FONT(21, 600);
    ctx.fillText('SCORE', FIELD.width / 2, 262);
    ctx.fillStyle = PALETTE.text;
    ctx.font = FONT(76, 800);
    ctx.fillText(String(state.score), FIELD.width / 2, 322);
    ctx.font = FONT(26, 600);
    ctx.fillStyle = PALETTE.text;
    const rows = [
      ['WORDS BANKED', String(state.banked)],
      ['LONGEST WORD', state.longestWord ? `${state.longestWord.toUpperCase()} (${state.longest})` : '—'],
      ['BEST COMBO', `×${(1 + Math.min(state.bestCombo, 10) * 0.2).toFixed(1)}`],
      ['BEST SCORE', String(Math.max(best, state.score))],
    ];
    rows.forEach(([label, value], i) => {
      const ry = 386 + i * 42;
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.dim;
      ctx.fillText(label, 396, ry);
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(value, 884, ry);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.good;
    ctx.font = FONT(28);
    ctx.fillText('▶  ENTER — PLAY AGAIN', FIELD.width / 2, 578);
    ctx.restore();
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(3, 14, 20, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = FONT(54, 800);
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = FONT(25, 600);
    ctx.fillText('P or ESC to keep spelling', FIELD.width / 2, FIELD.height / 2 + 36);
    ctx.restore();
  }

  function draw(state, screen, best, surfaceY, meta) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#04141d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    ctx.save();
    if (state.shake > 0) {
      const mag = state.shake * 14;
      ctx.translate(Math.sin(state.elapsed * 91) * mag, Math.cos(state.elapsed * 83) * mag * 0.6);
    }
    drawSky(state);
    for (const tile of state.tiles) if (!tile.claimed) drawTile(tile, state);
    drawWater(state, surfaceY);
    for (const tile of state.tiles) if (tile.claimed) drawTile(tile, state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawTray(state);
    drawPopups(state);
    if (screen !== SCREEN_TITLE) drawHud(state, best);
    if (state.message && screen === SCREEN_PLAY) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = FONT(30, 800);
      ctx.fillStyle = PALETTE.bad;
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 8;
      ctx.fillText(state.message, FIELD.width / 2, HUD_HEIGHT + (state.target ? 78 : 40));
      ctx.restore();
    }
    ctx.restore();
    if (screen === SCREEN_TITLE) drawTitle(state, best, meta);
    else if (screen === SCREEN_OVER) drawOver(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
  }

  return { draw, toField, resize };
}

function tileValueOf(letter) {
  return LETTER_VALUES[letter] ?? 1;
}

function projectedScore(state, word) {
  let base = 0;
  for (const ch of word) base += tileValueOf(ch);
  const points = Math.round(base * (1 + (word.length - 3) * 0.5) * (1 + Math.min(state.combo, 10) * 0.2));
  return points;
}
