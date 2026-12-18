# The Midnight Bakery — a card duel for the last oven

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/arrafi97/makefun-best-card-game-dec18/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/arrafi97/makefun-best-card-game-dec18/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

A complete, original card game for the make.fun bounty
[Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).

Three oven shelves, one open kitchen — **your rival's hand is face-up**,
so every round is a planning puzzle, not a guess. Spend Heat on recipe
cards (Wheat, Berry, Cocoa and Honey suits, each with a readable cost
and Taste value), chase each shelf's rotating **Craving** suit for +2
Taste, build **Pairings** for +1 each, and swing tool cards like the
Rolling Pin to flatten the rival's best bake. When both bakers serve,
the higher Taste wins the shelf and deals Reputation damage. Reduce
your rival to 0 ♥ — or lead when the dawn bell rings after round 7.

Three rival bakers of rising skill await: Pippa the Apprentice,
Madame Crumb, and Grand Patissier Aurele, who contests the shelves you
lead and saves his zaps for the card that would flip one. Wins earn
stars that persist between visits.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` in any desktop browser — it plays fully
offline from its own files, with no network request.

- **Mouse:** click a card in your hand, then click a shelf; SERVE ends
  your turn
- **Keyboard:** 1–7 select a card, Q/W/E play it on a shelf, Space
  serve, H rules, D recipe book, R restart, M sound, Esc close/cancel

## Layout

- `game/index.html` — the page; loads `game/src/main.js`
- `game/src/main.js` — game state, turn flow, serving, input, effects
- `game/src/cards.js` — the 26-card recipe book, suits and rivals
- `game/src/rules.js` — Cravings, Pairings, shelf scoring and damage
- `game/src/ai.js` — rival AI: ranks every legal play, three skill tiers
- `game/src/render.js` — all canvas art: bakery, shelves, cards, screens
- `game/src/audio.js` — synthesized WebAudio sounds, no sound files
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — four real renders of the game in Chrome

MIT licensed; see `LICENSE`.
