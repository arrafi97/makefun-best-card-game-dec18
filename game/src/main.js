// The Midnight Bakery — game state, turn flow and input.
// A complete original card game: three oven shelves, an open kitchen
// (the rival's hand is face-up), Heat costs, suit Cravings, Pairings,
// tool cards, three rival bakers of rising skill, Reputation life
// totals, and win / loss screens with match statistics.
// Played with mouse (click card, click shelf) or keyboard
// (1-7 select, Q/W/E shelf, Space serve, H rules, D deck, R restart).

import { CARD_BY_ID, MAX_ROUNDS, PLAYER_LIFE, RIVALS, buildDeck } from './cards.js';
import { cravingFor, laneTotal, shelfDamage } from './rules.js';
import { choosePlay } from './ai.js';
import { W, H, drawTable, drawTitle, handCardRect, shelfRect } from './render.js';
import { isMuted, setMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed') || 20261218);
let rngState = seedParam >>> 0;
function rng() {
  rngState = (rngState * 1664525 + 1013904223) >>> 0;
  return rngState / 4294967296;
}

const ui = {
  hits: [], mouse: { x: -99, y: -99 }, selected: -1, hoverCard: -1,
  overlay: null, particles: [], floaters: [], flying: null, muted: false,
};

const S = {
  screen: 'title', rivalIndex: 1, rivalDef: RIVALS[1], stars: {},
  round: 1, phase: 'you', winner: null, log: [],
  you: { life: PLAYER_LIFE, heat: 3, hand: [], deck: [] },
  rival: { life: 15, heat: 3, hand: [], deck: [] },
  board: { you: [[], [], []], rival: [[], [], []] },
  stats: { shelvesYou: 0, shelvesRival: 0, bestShelf: 0, played: 0 },
};
try { S.stars = JSON.parse(localStorage.getItem('midnight-bakery-stars') || '{}'); } catch { S.stars = {}; }

function say(message) { statusEl.textContent = message; }
function log(line) { S.log.push(line); if (S.log.length > 30) S.log.shift(); }
function heatForRound(round) { return Math.min(8, round + 2); }

function drawCards(side, n) {
  for (let i = 0; i < n && S[side].deck.length && S[side].hand.length < 7; i++) {
    S[side].hand.push({ id: S[side].deck.pop(), mod: 0 });
  }
}

export function newMatch(rivalIndex = S.rivalIndex) {
  S.rivalIndex = rivalIndex;
  S.rivalDef = RIVALS[rivalIndex];
  S.screen = 'table';
  S.round = 1;
  S.phase = 'you';
  S.winner = null;
  S.log = [`${S.rivalDef.name}: “${S.rivalDef.line}”`, 'Round 1 — your turn.'];
  S.you = { life: PLAYER_LIFE, heat: heatForRound(1), hand: [], deck: buildDeck(rng) };
  S.rival = { life: S.rivalDef.life, heat: heatForRound(1), hand: [], deck: buildDeck(rng) };
  S.board = { you: [[], [], []], rival: [[], [], []] };
  S.stats = { shelvesYou: 0, shelvesRival: 0, bestShelf: 0, played: 0 };
  ui.selected = -1;
  ui.overlay = null;
  drawCards('you', 5);
  drawCards('rival', 5);
  say(`New match against ${S.rivalDef.name}. Round 1, your turn, ${S.you.heat} Heat.`);
}

// ---- playing a card -------------------------------------------------
function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    ui.particles.push({
      x, y, vx: (rng() - 0.5) * 260, vy: -rng() * 220 - 40,
      r: 2 + rng() * 3.5, life: 0.9, color,
    });
  }
}
function floater(s, x, y, color, size = 26) {
  ui.floaters.push({ s, x, y, color, size, life: 1.4 });
}

function applyEffect(side, def, shelf, self) {
  const foe = side === 'you' ? 'rival' : 'you';
  const name = side === 'you' ? 'You' : S.rivalDef.name.split(' ')[0];
  if (def.kind === 'draw') { drawCards(side, 1); log(`${name} drew a card.`); }
  if (def.kind === 'heat') { S[side].heat += 2; log(`${name} gained 2 Heat.`); }
  if (def.kind === 'heal') {
    S[side].life = Math.min(side === 'you' ? PLAYER_LIFE : S.rivalDef.life, S[side].life + 2);
    log(`${name} restored 2 Reputation.`);
    if (side === 'you') sfx.heal();
  }
  if (def.kind === 'buff') {
    for (const c of S.board[side][shelf]) if (c !== self) c.mod = (c.mod || 0) + 1;
    log(`${name}'s shelf-mates gained +1 Taste.`);
  }
  if (def.kind === 'zap') {
    const targets = S.board[foe][shelf];
    if (targets.length) {
      const strongest = targets.reduce((a, b) =>
        (CARD_BY_ID[a.id].taste + (a.mod || 0)) >= (CARD_BY_ID[b.id].taste + (b.mod || 0)) ? a : b);
      strongest.mod = (strongest.mod || 0) - 3;
      log(`${CARD_BY_ID[strongest.id].name} lost 3 Taste!`);
      sfx.zap();
    }
  }
  if (def.kind === 'feast') {
    const total = laneTotal(S.board[side][shelf], cravingFor(S.round, shelf));
    if (total >= 12) {
      drawCards(side, 1);
      S[side].life = Math.min(side === 'you' ? PLAYER_LIFE : S.rivalDef.life, S[side].life + 1);
      log(`Feast! ${name} drew and healed 1.`);
    }
  }
}

function playCard(side, handIndex, shelf, animateFrom) {
  const card = S[side].hand[handIndex];
  if (!card) return false;
  const def = CARD_BY_ID[card.id];
  if (def.cost > S[side].heat || S.board[side][shelf].length >= 3) return false;
  S[side].hand.splice(handIndex, 1);
  S[side].heat -= def.cost;
  S.board[side][shelf].push(card);
  if (side === 'you') S.stats.played++;
  const rect = shelfRect(shelf);
  const tx = rect.x + rect.w / 2;
  const ty = side === 'you' ? rect.y + 297 : rect.y + 111;
  if (animateFrom) {
    ui.flying = { card, x0: animateFrom.x, y0: animateFrom.y, x1: tx, y1: ty, w0: animateFrom.w, k: 0 };
  }
  burst(tx, ty, side === 'you' ? '#ffd166' : '#ff9db0', 14);
  log(`${side === 'you' ? 'You' : S.rivalDef.name.split(' ')[0]} played ${def.name} (★${def.taste}).`);
  applyEffect(side, def, shelf, card);
  if (side === 'you') sfx.play(); else sfx.rival();
  return true;
}

function tryPlaySelected(shelf) {
  if (S.phase !== 'you' || ui.selected < 0) return;
  const card = S.you.hand[ui.selected];
  if (!card) return;
  const def = CARD_BY_ID[card.id];
  if (def.cost > S.you.heat) { say(`${def.name} costs ${def.cost} Heat; you have ${S.you.heat}.`); return; }
  if (S.board.you[shelf].length >= 3) { say('That shelf is full (3 cards).'); return; }
  const r = handCardRect(ui.selected, S.you.hand.length);
  const index = ui.selected;
  ui.selected = -1;
  playCard('you', index, shelf, { x: r.x + r.w / 2, y: r.y + 70, w: r.w });
  say(`Played ${def.name} on shelf ${shelf + 1}. Heat left ${S.you.heat}.`);
}

// ---- rival turn + serving -------------------------------------------
let timers = [];
function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
function clearTimers() { timers.forEach(clearTimeout); timers = []; }

function endTurn() {
  if (S.phase !== 'you') return;
  ui.selected = -1;
  S.phase = 'rival';
  say(`${S.rivalDef.name} is baking…`);
  const step = () => {
    const play = choosePlay(S, rng);
    if (!play) { later(serve, 650); return; }
    playCard('rival', play.handIndex, play.shelf, { x: 640, y: 110, w: 82 });
    later(step, 780);
  };
  later(step, 650);
}

function serve() {
  S.phase = 'serve';
  sfx.ding();
  let youDamage = 0;
  let rivalDamage = 0;
  for (let s = 0; s < 3; s++) {
    const craving = cravingFor(S.round, s);
    const yt = laneTotal(S.board.you[s], craving);
    const rt = laneTotal(S.board.rival[s], craving);
    S.stats.bestShelf = Math.max(S.stats.bestShelf, yt);
    const rect = shelfRect(s);
    if (yt > rt) {
      const dmg = shelfDamage(yt, rt);
      rivalDamage += dmg;
      S.stats.shelvesYou++;
      floater(`★ ${yt}–${rt}  −${dmg} ♥`, rect.x + rect.w / 2, rect.y + 150, '#9be15d', 27);
      log(`Shelf ${s + 1}: you win ${yt}–${rt}, rival −${dmg} ♥.`);
    } else if (rt > yt) {
      const dmg = shelfDamage(rt, yt);
      youDamage += dmg;
      S.stats.shelvesRival++;
      floater(`★ ${yt}–${rt}  −${dmg} ♥`, rect.x + rect.w / 2, rect.y + 150, '#ff9db0', 27);
      log(`Shelf ${s + 1}: rival wins ${rt}–${yt}, you −${dmg} ♥.`);
    } else {
      floater(`★ ${yt}–${rt}  tied`, rect.x + rect.w / 2, rect.y + 150, '#d8c9e8', 24);
      log(`Shelf ${s + 1}: tied ${yt}–${rt}.`);
    }
  }
  S.you.life -= youDamage;
  S.rival.life -= rivalDamage;
  if (youDamage) sfx.hurt();
  say(`Served round ${S.round}. You ${S.you.life} Reputation, rival ${S.rival.life}.`);
  later(() => {
    if (S.you.life <= 0 || S.rival.life <= 0 || S.round >= MAX_ROUNDS) return finish();
    S.round++;
    S.board = { you: [[], [], []], rival: [[], [], []] };
    S.you.heat = heatForRound(S.round);
    S.rival.heat = heatForRound(S.round);
    drawCards('you', 2);
    drawCards('rival', 2);
    S.phase = 'you';
    log(`Round ${S.round} — ${S.you.heat} Heat. Your turn.`);
    say(`Round ${S.round}. Your turn, ${S.you.heat} Heat, you ${S.you.life} ♥, rival ${S.rival.life} ♥.`);
  }, 1500);
}

function finish() {
  S.phase = 'over';
  if (S.rival.life <= 0 && S.you.life > 0) S.winner = 'you';
  else if (S.you.life <= 0 && S.rival.life > 0) S.winner = 'rival';
  else S.winner = S.you.life >= S.rival.life ? 'you' : 'rival';
  if (S.winner === 'you') {
    const stars = S.you.life >= 10 ? 3 : S.you.life >= 5 ? 2 : 1;
    S.stars[S.rivalDef.id] = Math.max(S.stars[S.rivalDef.id] || 0, stars);
    try { localStorage.setItem('midnight-bakery-stars', JSON.stringify(S.stars)); } catch { /* private mode */ }
    sfx.win();
    burst(640, 300, '#ffd166', 60);
    say(`You win! The last oven is yours. Final: you ${S.you.life} ♥, rival ${S.rival.life} ♥.`);
  } else {
    sfx.lose();
    say(`You lose. ${S.rivalDef.name} keeps the last oven. Final: you ${S.you.life} ♥, rival ${S.rival.life} ♥.`);
  }
  log(S.winner === 'you' ? 'Dawn bell: you win the last oven!' : 'Dawn bell: the rival keeps the oven.');
}

// ---- input ------------------------------------------------------------
function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * W,
    y: (event.clientY - rect.top) / rect.height * H,
  };
}
canvas.addEventListener('pointermove', (event) => {
  ui.mouse = toLogical(event);
  ui.hoverCard = -1;
  for (const hit of ui.hits) {
    if (hit.id === 'card' && inside(ui.mouse, hit)) ui.hoverCard = hit.data;
  }
});
function inside(p, r) { return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }

canvas.addEventListener('pointerdown', (event) => {
  const p = toLogical(event);
  ui.mouse = p;
  // topmost hit wins: overlays and buttons are pushed last
  for (let i = ui.hits.length - 1; i >= 0; i--) {
    const hit = ui.hits[i];
    if (!inside(p, hit)) continue;
    handleAction(hit.id, hit.data);
    return;
  }
});

function handleAction(id, data) {
  if (id === 'rival') { S.rivalIndex = data; S.rivalDef = RIVALS[data]; sfx.pick(); say(`${S.rivalDef.name} selected.`); }
  if (id === 'start') { clearTimers(); newMatch(S.rivalIndex); }
  if (id === 'card' && S.phase === 'you' && !ui.overlay) {
    ui.selected = ui.selected === data ? -1 : data;
    sfx.pick();
    const def = CARD_BY_ID[S.you.hand[data].id];
    say(`${def.name}: ${def.cost} Heat, ★${def.taste} ${def.suit}. ${def.text} Choose a shelf.`);
  }
  if (id === 'shelf' && !ui.overlay) tryPlaySelected(data);
  if (id === 'end') endTurn();
  if (id === 'rules') ui.overlay = ui.overlay === 'rules' ? null : 'rules';
  if (id === 'deck') ui.overlay = ui.overlay === 'deck' ? null : 'deck';
  if (id === 'close') ui.overlay = null;
  if (id === 'sound') { ui.muted = !ui.muted; setMuted(ui.muted); say(ui.muted ? 'Sound off.' : 'Sound on.'); }
  if (id === 'restart' || id === 'again') { clearTimers(); newMatch(S.rivalIndex); }
  if (id === 'menu') { clearTimers(); S.screen = 'title'; ui.overlay = null; say('Choose your rival.'); }
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (S.screen === 'title') {
    if (key === 'enter' || key === ' ') { clearTimers(); newMatch(S.rivalIndex); }
    if (['1', '2', '3'].includes(key)) handleAction('rival', Number(key) - 1);
    if (key === 'h') ui.overlay = ui.overlay === 'rules' ? null : 'rules';
    if (key === 'escape') ui.overlay = null;
    return;
  }
  if (key === 'escape') { ui.overlay = null; ui.selected = -1; return; }
  if (key === 'h') return handleAction('rules');
  if (key === 'd') return handleAction('deck');
  if (key === 'm') return handleAction('sound');
  if (key === 'r') return handleAction('restart');
  if (ui.overlay) return;
  if (key >= '1' && key <= '7') {
    const index = Number(key) - 1;
    if (index < S.you.hand.length && S.phase === 'you') handleAction('card', index);
  }
  const shelfKeys = { q: 0, w: 1, e: 2 };
  if (key in shelfKeys) tryPlaySelected(shelfKeys[key]);
  if (key === ' ' || key === 'enter') { event.preventDefault(); endTurn(); }
});

// ---- screenshot setups (real game states, seeded) ---------------------
function setupShot(kind) {
  if (kind === 'title') { S.screen = 'title'; S.rivalIndex = 1; S.rivalDef = RIVALS[1]; return; }
  newMatch(1);
  const give = (side, ids) => { S[side].hand = ids.map((id) => ({ id, mod: 0 })); };
  const place = (side, shelf, ids) => { S.board[side][shelf] = ids.map((id) => ({ id, mod: 0 })); };
  if (kind === 'table') {
    S.round = 4;
    S.you.life = 11; S.rival.life = 9; S.you.heat = 6; S.rival.heat = 2;
    give('you', ['gateau', 'tart', 'comb', 'pin', 'madeleine']);
    give('rival', ['fondant', 'scone', 'baklava', 'whisk']);
    place('rival', 0, ['galette', 'sugar']);
    place('you', 0, ['croissant', 'bun']);
    place('rival', 1, ['ganache']);
    place('you', 1, ['pavlova', 'jam']);
    place('rival', 2, ['brioche', 'loaf']);
    place('you', 2, ['souffle']);
    S.stats = { shelvesYou: 4, shelvesRival: 3, bestShelf: 14, played: 11 };
    S.log = ['Round 4 — 6 Heat. Your turn.', 'You played Moon Croissant (★8).',
      'Madame Crumb played Plum Galette (★6).', 'Shelf 2 craving: Berry +2.',
      'Pairing! Berry cards +1 each.', 'Your move: 6 Heat left.'];
    ui.selected = 0;
    say('Round 4. You 11 ♥, Madame Crumb 9 ♥. Eclipse Gateau selected.');
  }
  if (kind === 'win' || kind === 'lose') {
    S.round = 6;
    place('rival', 0, ['galette']);
    place('you', 0, ['croissant', 'bun']);
    place('rival', 1, ['ganache', 'truffle']);
    place('you', 1, ['pavlova', 'jam']);
    place('you', 2, ['souffle', 'comb']);
    give('you', ['tart', 'madeleine', 'pin']);
    give('rival', ['scone', 'whisk']);
    S.stats = { shelvesYou: 9, shelvesRival: 5, bestShelf: 16, played: 17 };
    if (kind === 'win') { S.you.life = 8; S.rival.life = 0; } else { S.you.life = 0; S.rival.life = 6; }
    S.phase = 'over';
    S.winner = kind === 'win' ? 'you' : 'rival';
    if (kind === 'win') S.stars = { crumb: 2 };
    S.log = ['Shelf 3: you win 13–0, rival −6 ♥.', 'Dawn bell rings over the bakery.'];
    say(kind === 'win' ? 'You win! The last oven is yours.' : 'You lose. Madame Crumb keeps the last oven.');
  }
}

// ---- frame loop ---------------------------------------------------------
function resize() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.width = W;
  canvas.height = H;
  canvas.style.width = `${W * scale}px`;
  canvas.style.height = `${H * scale}px`;
  canvas.style.left = `${(window.innerWidth - W * scale) / 2}px`;
  canvas.style.top = `${(window.innerHeight - H * scale) / 2}px`;
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const p of ui.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.life -= dt; }
  ui.particles = ui.particles.filter((p) => p.life > 0);
  for (const f of ui.floaters) { f.y -= 34 * dt; f.life -= dt; }
  ui.floaters = ui.floaters.filter((f) => f.life > 0);
  if (ui.flying) { ui.flying.k += dt * 2.6; if (ui.flying.k >= 1) ui.flying = null; }
  ui.hits = [];
  if (S.screen === 'title') drawTitle(ctx, S, ui, now);
  else drawTable(ctx, S, ui, now);
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) setupShot(shot);
else say('The Midnight Bakery. Choose a rival and light the oven.');
requestAnimationFrame(frame);
window.__shotReady = true;
window.__bakery = { S, ui, newMatch, endTurn };
