// The Midnight Bakery — rival AI.
// The kitchen is open: the rival's hand is face-up, and so is its
// thinking. Every legal play is scored with rules.playValue; the
// three rivals differ in how faithfully they follow that ranking.
//   Pippa (skill 0) picks loosely and sometimes stops early.
//   Madame Crumb (skill 1) plays the best card she can see.
//   Aurele (skill 2) also weighs denying your strongest shelf and
//   saving a zap for the card that would flip a shelf against him.

import { CARD_BY_ID } from './cards.js';
import { cravingFor, laneTotal, playValue } from './rules.js';

export function legalPlays(state, side) {
  const plays = [];
  state[side].hand.forEach((card, handIndex) => {
    const def = CARD_BY_ID[card.id];
    if (def.cost > state[side].heat) return;
    for (let shelf = 0; shelf < 3; shelf++) {
      if (state.board[side][shelf].length >= 3) continue;
      plays.push({ handIndex, shelf, def, value: playValue(state, side, def, shelf) });
    }
  });
  return plays.sort((a, b) => b.value - a.value);
}

export function choosePlay(state, rng) {
  const plays = legalPlays(state, 'rival');
  if (!plays.length) return null;
  const skill = state.rivalDef.skill;
  if (skill === 2) {
    for (const play of plays) {
      const craving = cravingFor(state.round, play.shelf);
      const yours = laneTotal(state.board.you[play.shelf], craving);
      const theirs = laneTotal(state.board.rival[play.shelf], craving);
      if (yours > theirs) play.value += 2.5; // contest shelves you lead
      if (play.def.kind === 'zap' && yours - theirs >= 1 && yours - theirs <= 3) play.value += 4;
    }
    plays.sort((a, b) => b.value - a.value);
  }
  const best = plays[0];
  if (best.value < 1.5 && skill > 0) return null; // hold weak cards
  if (skill === 0) {
    if (rng() < 0.18) return null; // Pippa daydreams and stops
    const pool = plays.slice(0, Math.min(4, plays.length));
    return pool[Math.floor(rng() * pool.length)];
  }
  return best;
}
