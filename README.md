# SPELLFALL — letters rain, you spell the weather

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/edojohn42-lab/makefun-spellfall/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/edojohn42-lab/makefun-spellfall/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

An entry for make.fun's **word game** contest ("Build a word game people want
to play") — the bounty page is
[make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01).

**Spellfall** is a 90-second spelling arcade game. Letter tiles rain into a
rising flood. Type letters that are falling to claim them into your tray, and
press ENTER to bank a real word of 3–8 letters: score = letter values
(Scrabble-style, printed on every tile — Q and Z pay 10) × a length bonus × a
combo multiplier. Every tile that splashes raises the flood one notch; every
banked letter pushes it back down. A letter that isn't falling is a stray and
breaks your combo. Every 5th banked word raises a golden **CLEAR SKY** target
word worth a big bonus and a calmer sea. The rain quickens as the clock runs
down, and each day deals everyone the same seeded rain — the Daily Tide.

## Controls

- **Type** a letter that is falling to claim its tile (or **click** the tile)
- **ENTER** banks the tray when it spells a real word
- **BACKSPACE** takes the last letter back; clicking a claimed tile releases it
- **P / ESC** pauses

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

Type to claim letters, ENTER banks, BACKSPACE takes a letter back, P or ESC
pauses; tiles can also be clicked. No build step, no libraries, no network —
plain static files under `game/`.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`,
unchanged from the contest kit).

## The word list

`game/src/words.txt` holds the vocabulary the game accepts: about 2,660
unique common English words of 3–8 letters (the loader filters the file to
`a–z`, 3–8 letters, so a few longer entries are ignored). The list is
hand-authored for this game — everyday words a player would actually try,
weighted toward the vocabulary of the rain itself: weather, water, animals,
food, work and play. No obscure Scrabble-only entries, so if you can spell it
from the falling letters, the game almost certainly knows it.

## Structure

- `game/src/config.js` — field, palette, letter values and weights, rain phases, flood and target tuning
- `game/src/random.js` — seeded RNG (mulberry32) and the daily seed
- `game/src/words.js` — word-list loading, validation, and formable-word search
- `game/src/world.js` — the deterministic game rules: spawning, claiming, banking, flood, targets, popups, particles
- `game/src/input.js` — keyboard and pointer input
- `game/src/sound.js` — WebAudio-synthesised sound effects (no audio assets)
- `game/src/render.js` — the canvas renderer: painted tiles, water, HUD, title, pause and results screens
- `game/src/shots.js` — deterministic screenshot staging used to capture `screenshots/`
- `game/src/main.js` — boot and the screen state machine
