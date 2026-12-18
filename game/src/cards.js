// The Midnight Bakery — card pool, suits and rivals.
// Every card is an original recipe. A card has a Heat cost (top-left
// flame), a Taste value (the big number) and one of four suits.
// Matching a shelf's Craving suit adds +2 Taste; two cards of one
// suit on a shelf form a Pairing worth +1 Taste each.

export const SUITS = {
  wheat: { name: 'Wheat', color: '#e8a33d', dark: '#8a5a17', pale: '#fdf0d5' },
  berry: { name: 'Berry', color: '#c94f7c', dark: '#7c2749', pale: '#fbe3ee' },
  cocoa: { name: 'Cocoa', color: '#8a5a3b', dark: '#4c2f1c', pale: '#f3e4d3' },
  honey: { name: 'Honey', color: '#d9a514', dark: '#7d5c05', pale: '#fdf3cf' },
};
export const SUIT_KEYS = Object.keys(SUITS);

// kind drives the on-play effect in main.js / ai.js:
//   plain  no effect            draw   draw a card
//   zap    strongest rival card on the shelf loses 3 Taste
//   heal   restore 2 Reputation  heat   gain 2 Heat this turn
//   buff   your other cards on the shelf gain +1 Taste
//   feast  if the shelf total reaches 12, draw and heal 1
export const CARDS = [
  { id: 'bun',      name: 'Cloud Bun',        suit: 'wheat', cost: 1, taste: 2, kind: 'plain', text: 'Soft, warm, gone in two bites.' },
  { id: 'scone',    name: 'Jam Scone',        suit: 'berry', cost: 1, taste: 2, kind: 'plain', text: 'Split it. Jam first, always.' },
  { id: 'truffle',  name: 'Cocoa Truffle',    suit: 'cocoa', cost: 1, taste: 3, kind: 'plain', text: 'Small. Serious. Dusty.' },
  { id: 'comb',     name: 'Honeycomb Shard',  suit: 'honey', cost: 1, taste: 2, kind: 'heat',  text: 'On play: gain 2 Heat.' },
  { id: 'tart',     name: 'Berry Tartlet',    suit: 'berry', cost: 2, taste: 4, kind: 'plain', text: 'A jewel you can eat.' },
  { id: 'loaf',     name: 'Seeded Loaf',      suit: 'wheat', cost: 2, taste: 4, kind: 'buff',  text: 'On play: allies here +1 Taste.' },
  { id: 'eclair',   name: 'Midnight Eclair',  suit: 'cocoa', cost: 2, taste: 5, kind: 'plain', text: 'Filled at exactly 12:00.' },
  { id: 'madeleine',name: 'Honey Madeleine',  suit: 'honey', cost: 2, taste: 3, kind: 'draw',  text: 'On play: draw a card.' },
  { id: 'galette',  name: 'Plum Galette',     suit: 'berry', cost: 3, taste: 6, kind: 'plain', text: 'Rustic edges, royal plums.' },
  { id: 'brioche',  name: 'Golden Brioche',   suit: 'wheat', cost: 3, taste: 5, kind: 'heal',  text: 'On play: restore 2 Reputation.' },
  { id: 'fondant',  name: 'Molten Fondant',   suit: 'cocoa', cost: 3, taste: 7, kind: 'plain', text: 'The centre still flows.' },
  { id: 'baklava',  name: 'Honey Baklava',    suit: 'honey', cost: 3, taste: 6, kind: 'plain', text: 'Forty layers, zero patience.' },
  { id: 'pin',      name: 'Rolling Pin',      suit: 'wheat', cost: 2, taste: 2, kind: 'zap',   text: 'On play: strongest rival here -3 Taste.' },
  { id: 'sugar',    name: 'Sugar Rush',       suit: 'berry', cost: 2, taste: 3, kind: 'draw',  text: 'On play: draw a card.' },
  { id: 'ganache',  name: 'Dark Ganache',     suit: 'cocoa', cost: 4, taste: 8, kind: 'plain', text: 'Glossy enough to see stars.' },
  { id: 'pavlova',  name: 'Berry Pavlova',    suit: 'berry', cost: 4, taste: 7, kind: 'feast', text: 'Shelf 12+: draw, heal 1.' },
  { id: 'croissant',name: 'Moon Croissant',   suit: 'wheat', cost: 4, taste: 8, kind: 'plain', text: 'Laminated by moonlight.' },
  { id: 'mead',     name: 'Honey Mead Cake',  suit: 'honey', cost: 4, taste: 7, kind: 'heal',  text: 'On play: restore 2 Reputation.' },
  { id: 'souffle',  name: 'Star Souffle',     suit: 'honey', cost: 5, taste: 10, kind: 'plain', text: 'It rises. Do not breathe.' },
  { id: 'gateau',   name: 'Eclipse Gateau',   suit: 'cocoa', cost: 6, taste: 12, kind: 'plain', text: 'The whole street queues.' },
  { id: 'wedding',  name: 'Berry Wedding Cake', suit: 'berry', cost: 6, taste: 11, kind: 'buff', text: 'On play: allies here +1 Taste.' },
  { id: 'harvest',  name: 'Harvest Crown',    suit: 'wheat', cost: 5, taste: 9, kind: 'feast', text: 'Shelf 12+: draw, heal 1.' },
  { id: 'spoon',    name: 'Tasting Spoon',    suit: 'honey', cost: 1, taste: 1, kind: 'draw',  text: 'On play: draw a card.' },
  { id: 'whisk',    name: 'Copper Whisk',     suit: 'cocoa', cost: 2, taste: 3, kind: 'zap',   text: 'On play: strongest rival here -3 Taste.' },
  { id: 'jam',      name: 'Wild Jam Pot',     suit: 'berry', cost: 3, taste: 4, kind: 'buff',  text: 'On play: allies here +1 Taste.' },
  { id: 'ember',    name: 'Oven Ember',       suit: 'honey', cost: 0, taste: 1, kind: 'heat',  text: 'On play: gain 2 Heat.' },
];
export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// One deck per baker: the whole recipe book, shuffled. Both bakers
// cook from the same book — the open kitchen means you can see the
// rival's hand and plan around every card in it.
export function buildDeck(rng) {
  const deck = CARDS.map((c) => c.id);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export const RIVALS = [
  {
    id: 'pippa', name: 'Pippa the Apprentice', title: 'First rival · gentle',
    life: 13, skill: 0, hue: '#7fb069', skin: '#f2c49b', hair: '#5b3a29',
    line: 'I only burned the toast twice today!',
  },
  {
    id: 'crumb', name: 'Madame Crumb', title: 'Second rival · sharp',
    life: 15, skill: 1, hue: '#c94f7c', skin: '#e8b08a', hair: '#e8e3da',
    line: 'Darling, your shelves look… under-seasoned.',
  },
  {
    id: 'aurele', name: 'Grand Patissier Aurele', title: 'Final rival · ruthless',
    life: 17, skill: 2, hue: '#5b5bd6', skin: '#c98a5e', hair: '#2b2135',
    line: 'The last oven answers to me.',
  },
];

export const SHELVES = ['Top Shelf', 'Middle Shelf', 'Bottom Shelf'];
export const MAX_ROUNDS = 7;
export const PLAYER_LIFE = 15;
