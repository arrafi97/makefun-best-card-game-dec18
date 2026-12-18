// The Midnight Bakery — scoring rules shared by the game and the AI.
// A shelf is won by the higher Taste total when the round is served:
//   Taste = printed Taste + buffs/zaps + 2 if the suit matches the
//   shelf's Craving + 1 for a Pairing (another card of the same suit
//   on the same shelf, same baker).
// The shelf winner deals Reputation damage equal to the margin,
// capped at 5, plus 1 for winning the shelf at all.

import { CARD_BY_ID } from './cards.js';

export function cravingFor(round, shelf) {
  const suits = ['wheat', 'berry', 'cocoa', 'honey'];
  return suits[(round + shelf * 2) % suits.length];
}

export function effectiveTaste(card, shelfCards, craving) {
  const def = CARD_BY_ID[card.id];
  let taste = def.taste + (card.mod || 0);
  if (def.suit === craving) taste += 2;
  const mates = shelfCards.filter((c) => c !== card && CARD_BY_ID[c.id].suit === def.suit).length;
  if (mates > 0) taste += 1;
  return Math.max(0, taste);
}

export function laneTotal(cards, craving) {
  return cards.reduce((sum, c) => sum + effectiveTaste(c, cards, craving), 0);
}

export function shelfDamage(mine, theirs) {
  if (mine === theirs) return 0;
  return Math.min(5, Math.abs(mine - theirs)) + 1;
}

// Value of playing `def` onto a shelf, from the mover's point of view.
// Used by the rival AI to rank every legal play; higher is better.
export function playValue(state, side, def, shelf) {
  const foe = side === 'you' ? 'rival' : 'you';
  const craving = cravingFor(state.round, shelf);
  const mine = state.board[side][shelf];
  const theirs = state.board[foe][shelf];
  const beforeMine = laneTotal(mine, craving);
  const beforeTheirs = laneTotal(theirs, craving);
  const ghost = { id: def.id, mod: 0 };
  let afterMine = laneTotal([...mine, ghost], craving);
  let afterTheirs = beforeTheirs;
  if (def.kind === 'buff') afterMine += mine.length;
  if (def.kind === 'zap' && theirs.length) afterTheirs = Math.max(0, beforeTheirs - 3);
  const swing = (afterMine - afterTheirs) - (beforeMine - beforeTheirs);
  let value = swing * 3;
  if (afterMine > afterTheirs && beforeMine <= beforeTheirs) value += 7; // flips a shelf
  if (afterMine === afterTheirs && beforeMine < beforeTheirs) value += 3; // saves a shelf
  if (def.kind === 'draw') value += 4;
  if (def.kind === 'heat') value += 3;
  if (def.kind === 'heal') value += state[side].life <= 8 ? 6 : 2;
  if (def.kind === 'feast' && afterMine >= 12) value += 6;
  if (def.kind === 'zap' && theirs.length) value += 2;
  value -= def.cost * 0.6; // keep some Heat in hand for combos
  return value;
}
