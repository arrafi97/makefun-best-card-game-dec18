// The Midnight Bakery — all drawing. One 1280x720 canvas, vector art
// only: the night bakery, three oven shelves, both bakers' hands
// (the rival's is face-up — an open kitchen), readable cards with a
// Heat cost, a suit and a big Taste number, and the title / win /
// loss screens. Hit boxes for mouse input are collected into ui.hits
// as each frame is drawn.

import { CARD_BY_ID, RIVALS, SHELVES, SUITS, MAX_ROUNDS } from './cards.js';
import { cravingFor, effectiveTaste, laneTotal } from './rules.js';

export const W = 1280;
export const H = 720;
const FONT = 'Georgia, "Times New Roman", serif';
const SANS = '"Trebuchet MS", Verdana, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, s, x, y, size, color, align = 'left', font = SANS, weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, maxW, size, color, lh) {
  ctx.font = `${size}px ${SANS}`;
  const words = s.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      text(ctx, line, x, yy, size, color, 'center', SANS, 'normal');
      line = word; yy += lh;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) text(ctx, line, x, yy, size, color, 'center', SANS, 'normal');
  return yy;
}
function hash(s) { let n = 0; for (const ch of s) n = (n * 31 + ch.charCodeAt(0)) >>> 0; return n; }

// ---- suit icons, drawn as little pastries --------------------------
export function suitIcon(ctx, suit, x, y, r) {
  const c = SUITS[suit];
  ctx.save();
  ctx.translate(x, y);
  if (suit === 'wheat') {
    ctx.strokeStyle = c.dark; ctx.lineWidth = r * 0.14; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, r); ctx.quadraticCurveTo(r * 0.15, 0, 0, -r); ctx.stroke();
    ctx.fillStyle = c.color;
    for (let i = 0; i < 4; i++) {
      const yy = -r * 0.85 + i * r * 0.45;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(s * r * 0.42, yy, r * 0.42, r * 0.2, s * -0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (suit === 'berry') {
    ctx.fillStyle = '#4e7a3a';
    ctx.beginPath(); ctx.ellipse(0, -r * 0.72, r * 0.62, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, -r * 0.45);
    ctx.quadraticCurveTo(-r * 0.85, r * 0.55, 0, r);
    ctx.quadraticCurveTo(r * 0.85, r * 0.55, r * 0.8, -r * 0.45);
    ctx.quadraticCurveTo(0, -r * 0.75, -r * 0.8, -r * 0.45);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    for (const [dx, dy] of [[-0.35, -0.1], [0.3, 0.05], [-0.1, 0.45], [0.42, -0.35]]) {
      ctx.beginPath(); ctx.arc(dx * r, dy * r, r * 0.11, 0, Math.PI * 2); ctx.fill();
    }
  } else if (suit === 'cocoa') {
    ctx.fillStyle = c.color;
    rr(ctx, -r * 0.85, -r * 0.7, r * 1.7, r * 1.4, r * 0.18); ctx.fill();
    ctx.strokeStyle = c.dark; ctx.lineWidth = r * 0.12;
    for (const dx of [-r * 0.28, r * 0.28]) { ctx.beginPath(); ctx.moveTo(dx, -r * 0.7); ctx.lineTo(dx, r * 0.7); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-r * 0.85, 0); ctx.lineTo(r * 0.85, 0); ctx.stroke();
    ctx.fillStyle = 'rgba(255,235,210,.5)';
    rr(ctx, -r * 0.7, -r * 0.58, r * 0.42, r * 0.4, r * 0.1); ctx.fill();
  } else {
    ctx.fillStyle = c.color;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const px = Math.cos(a) * r * 0.9, py = Math.sin(a) * r * 0.9;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.dark; ctx.lineWidth = r * 0.1; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.35, r * 0.22, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function pastryArt(ctx, def, x, y, w, h) {
  const c = SUITS[def.suit];
  const seed = hash(def.id);
  ctx.save();
  rr(ctx, x, y, w, h, 10); ctx.clip();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, c.pale); g.addColorStop(1, '#fff8ec');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(120,72,40,.18)';
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + h * 0.86, w * 0.42, h * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  // a little cake: two layers, icing drip, suit icon as the topper
  const cx = x + w / 2, base = y + h * 0.84, cw = w * (0.52 + (seed % 3) * 0.05);
  ctx.fillStyle = c.color;
  rr(ctx, cx - cw / 2, base - h * 0.34, cw, h * 0.34, 6); ctx.fill();
  ctx.fillStyle = c.dark;
  rr(ctx, cx - cw * 0.38, base - h * 0.58, cw * 0.76, h * 0.26, 6); ctx.fill();
  ctx.fillStyle = '#fff6e8';
  rr(ctx, cx - cw * 0.38, base - h * 0.58, cw * 0.76, h * 0.1, 5); ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(cx - cw * 0.3 + i * cw * 0.2, base - h * 0.47, w * 0.035, 0, Math.PI);
    ctx.fill();
  }
  suitIcon(ctx, def.suit, cx, base - h * 0.74, Math.min(w, h) * 0.17);
  ctx.fillStyle = c.dark;
  for (let i = 0; i < 7; i++) {
    const px = x + ((seed >> (i * 3)) % 90 + 5) / 100 * w;
    const py = y + ((seed >> (i * 2 + 1)) % 70 + 8) / 100 * h;
    ctx.globalAlpha = 0.35;
    ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---- one card -------------------------------------------------------
export function drawCard(ctx, x, y, w, h, card, opts = {}) {
  const def = CARD_BY_ID[card.id];
  const c = SUITS[def.suit];
  const taste = opts.taste ?? def.taste + (card.mod || 0);
  ctx.save();
  if (opts.dim) ctx.globalAlpha = 0.55;
  ctx.shadowColor = 'rgba(0,0,0,.45)';
  ctx.shadowBlur = opts.glow ? 22 : 8;
  ctx.shadowOffsetY = 4;
  if (opts.glow) ctx.shadowColor = 'rgba(255,205,90,.95)';
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = '#fffaf0'; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = opts.selected ? 4 : 2;
  ctx.strokeStyle = opts.selected ? '#ffd166' : c.dark;
  rr(ctx, x, y, w, h, 12); ctx.stroke();
  ctx.fillStyle = c.color;
  rr(ctx, x + 3, y + 3, w - 6, h * 0.16, 9); ctx.fill();
  let nameSize = w > 110 ? 15 : w > 84 ? 12.5 : 11;
  ctx.font = `bold ${nameSize}px ${FONT}`;
  while (ctx.measureText(def.name).width > w - 10 && nameSize > 8) {
    nameSize -= 0.5;
    ctx.font = `bold ${nameSize}px ${FONT}`;
  }
  text(ctx, def.name, x + w / 2, y + h * 0.085, nameSize, '#ffffff', 'center', FONT);
  pastryArt(ctx, def, x + 7, y + h * 0.19, w - 14, h * 0.44);
  // Heat cost: flame badge, top-left
  ctx.fillStyle = opts.unaffordable ? '#b23a48' : '#e4572e';
  ctx.beginPath(); ctx.arc(x + w * 0.16, y + h * 0.24, w * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff3e0'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, String(def.cost), x + w * 0.16, y + h * 0.245, w * 0.17, '#ffffff', 'center');
  text(ctx, 'HEAT', x + w * 0.16, y + h * 0.24 + w * 0.2, Math.max(8, w * 0.07), '#e4572e', 'center');
  // suit label
  suitIcon(ctx, def.suit, x + w * 0.2, y + h * 0.72, w * 0.09);
  text(ctx, c.name.toUpperCase(), x + w * 0.32, y + h * 0.72, Math.max(10, w * 0.1), c.dark, 'left');
  if (h > 140) wrap(ctx, def.text, x + w / 2 - 10, y + h * 0.81, w - 54, 11.5, '#5a4632', 14);
  // Taste: big star badge, bottom-right
  const tx = x + w * 0.82, ty = y + h * 0.88, tr = w * 0.17;
  ctx.fillStyle = '#f4b942';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 ? tr * 0.62 : tr;
    const px = tx + Math.cos(a) * rad, py = ty + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#9a6a10'; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, String(taste), tx, ty + 1, w * 0.16, '#4c2f05', 'center');
  if (opts.bonus) text(ctx, opts.bonus, x + w * 0.3, y + h * 0.93, 11, '#2e7d32', 'center');
  ctx.restore();
}

function portrait(ctx, rival, x, y, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = rival.hue; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.beginPath(); ctx.arc(x, y + r * 0.2, r * 0.95, 0, Math.PI * 2); ctx.fill();
  // shoulders + apron
  ctx.fillStyle = '#fff6e8';
  ctx.beginPath(); ctx.ellipse(x, y + r * 1.05, r * 0.78, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rival.hue;
  ctx.beginPath(); ctx.ellipse(x, y + r * 1.18, r * 0.55, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  // face + hair
  ctx.fillStyle = rival.skin;
  ctx.beginPath(); ctx.arc(x, y - r * 0.05, r * 0.52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rival.hair;
  ctx.beginPath(); ctx.arc(x, y - r * 0.28, r * 0.54, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.beginPath(); ctx.arc(x - r * 0.52, y - r * 0.05, r * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * 0.52, y - r * 0.05, r * 0.18, 0, Math.PI * 2); ctx.fill();
  // chef hat
  ctx.fillStyle = '#ffffff';
  rr(ctx, x - r * 0.42, y - r * 0.98, r * 0.84, r * 0.34, r * 0.1); ctx.fill();
  for (const dx of [-0.34, 0, 0.34]) {
    ctx.beginPath(); ctx.arc(x + dx * r, y - r * 0.98, r * 0.3, 0, Math.PI * 2); ctx.fill();
  }
  // eyes + smile
  ctx.fillStyle = '#2b2135';
  for (const dx of [-0.19, 0.19]) { ctx.beginPath(); ctx.arc(x + dx * r, y - r * 0.05, r * 0.055, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = '#2b2135'; ctx.lineWidth = r * 0.045; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y + r * 0.08, r * 0.24, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
  ctx.fillStyle = 'rgba(233,120,140,.55)';
  for (const dx of [-0.34, 0.34]) { ctx.beginPath(); ctx.arc(x + dx * r, y + r * 0.14, r * 0.1, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = '#f4d58a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
}

function hearts(ctx, x, y, life, maxLife) {
  text(ctx, '♥', x, y, 30, '#e4576e', 'left');
  text(ctx, `${life}`, x + 30, y, 30, '#ffffff', 'left', FONT);
  text(ctx, `/ ${maxLife} Reputation`, x + 30 + String(life).length * 19, y + 2, 13, '#d8c9e8', 'left');
}

function background(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#241433'); g.addColorStop(0.55, '#37204a'); g.addColorStop(1, '#1d1226');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // stars + moon
  ctx.fillStyle = 'rgba(255,240,200,.8)';
  for (let i = 0; i < 70; i++) {
    const sx = (hash(`s${i}`) % 1280), sy = (hash(`t${i}`) % 300);
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t / 900 + i));
    ctx.beginPath(); ctx.arc(sx, sy, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f7e8b8';
  ctx.beginPath(); ctx.arc(1218, 56, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#241433';
  ctx.beginPath(); ctx.arc(1204, 48, 26, 0, Math.PI * 2); ctx.fill();
  // awning stripes along the top
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 ? '#8e3b63' : '#f3e2c7';
    ctx.beginPath();
    ctx.moveTo(i * 80, 0); ctx.lineTo(i * 80 + 80, 0); ctx.lineTo(i * 80 + 72, 16); ctx.lineTo(i * 80 + 8, 16);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(i * 80 + 40, 16, 20, 0, Math.PI); ctx.fill();
  }
  // wooden counter
  const wood = ctx.createLinearGradient(0, 500, 0, H);
  wood.addColorStop(0, '#6b4630'); wood.addColorStop(1, '#472c1d');
  ctx.fillStyle = wood; ctx.fillRect(0, 502, W, H - 502);
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 2;
  for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(i * 160, 502); ctx.lineTo(i * 160 - 30, H); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,214,150,.16)'; ctx.fillRect(0, 502, W, 4);
}

function button(ctx, ui, id, x, y, w, h, label, opts = {}) {
  const hover = ui.mouse.x >= x && ui.mouse.x <= x + w && ui.mouse.y >= y && ui.mouse.y <= y + h;
  ctx.save();
  if (opts.disabled) ctx.globalAlpha = 0.45;
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = opts.primary ? (hover ? '#f0a13c' : '#e4572e') : (hover ? '#54396e' : '#3d2852');
  ctx.fill();
  ctx.strokeStyle = opts.primary ? '#ffd9a0' : '#8a6fae'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2, opts.size || 17, '#ffffff', 'center', FONT);
  ctx.restore();
  if (!opts.disabled) ui.hits.push({ id, x, y, w, h });
}

// ---- title screen ---------------------------------------------------
export function drawTitle(ctx, S, ui, t) {
  background(ctx, t);
  // fanned hero cards
  const hero = ['gateau', 'pavlova', 'croissant', 'souffle', 'wedding'];
  hero.forEach((id, i) => {
    ctx.save();
    ctx.translate(640 + (i - 2) * 118, 318 + Math.abs(i - 2) * 16);
    ctx.rotate((i - 2) * 0.13);
    drawCard(ctx, -75, -105, 150, 210, { id, mod: 0 }, {});
    ctx.restore();
  });
  text(ctx, 'THE MIDNIGHT BAKERY', 640, 92, 62, '#ffd98a', 'center', FONT);
  text(ctx, 'a card duel for the last oven in town', 640, 136, 22, '#e8d9f5', 'center', FONT, 'italic');
  text(ctx, 'Three shelves. One open kitchen — your rival\'s hand is face-up. Out-bake them before the dawn bell.',
    640, 168, 16, '#cdb9e2', 'center', SANS, 'normal');
  // rival picker
  RIVALS.forEach((rival, i) => {
    const x = 250 + i * 270, y = 478, w = 250, h = 118;
    const chosen = S.rivalIndex === i;
    rr(ctx, x, y, w, h, 14);
    ctx.fillStyle = chosen ? 'rgba(244,185,66,.22)' : 'rgba(30,18,46,.72)';
    ctx.fill();
    ctx.strokeStyle = chosen ? '#ffd166' : '#6d548c'; ctx.lineWidth = chosen ? 3.5 : 2; ctx.stroke();
    portrait(ctx, rival, x + 44, y + 52, 34);
    text(ctx, rival.name, x + 86, y + 30, 15, '#ffffff', 'left', FONT);
    text(ctx, rival.title, x + 86, y + 54, 12, '#d8c9e8', 'left', SANS, 'normal');
    text(ctx, `♥ ${rival.life} Reputation`, x + 86, y + 78, 14, '#ffb3c1', 'left');
    if (S.stars[rival.id]) text(ctx, '★'.repeat(S.stars[rival.id]), x + 86, y + 100, 15, '#ffd166', 'left');
    ui.hits.push({ id: 'rival', data: i, x, y, w, h });
  });
  button(ctx, ui, 'start', 490, 616, 300, 58, '🔥  LIGHT THE OVEN  (Enter)', { primary: true, size: 20 });
  text(ctx, 'Mouse: click a card, then a shelf · Keys: 1–7 card, Q/W/E shelf, Space end turn, H rules, M sound',
    640, 700, 14, '#b9a3d4', 'center', SANS, 'normal');
  if (ui.overlay === 'rules') drawRules(ctx, ui);
}

// ---- the table ------------------------------------------------------
const SHELF_X = [302, 567, 832];
const SHELF_W = 246;

export function shelfRect(i) { return { x: SHELF_X[i], y: 156, w: SHELF_W, h: 344 }; }
export function handCardRect(i, count) {
  const w = 140, gap = 10;
  const total = count * w + (count - 1) * gap;
  return { x: 640 - total / 2 + i * (w + gap), y: 528, w, h: 186 };
}

export function drawTable(ctx, S, ui, t) {
  background(ctx, t);
  const rival = S.rivalDef;
  // rival hand, face-up across the top
  text(ctx, `${rival.name.toUpperCase()} — HAND FACE-UP (OPEN KITCHEN)`, 640, 42, 13.5, '#d8c9e8', 'center');
  const rh = S.rival.hand;
  const rw = 74, rgap = 8;
  const rtotal = rh.length * rw + Math.max(0, rh.length - 1) * rgap;
  rh.forEach((card, i) => {
    drawCard(ctx, 640 - rtotal / 2 + i * (rw + rgap), 54, rw, 98, card, {});
  });
  if (!rh.length) text(ctx, '(rival hand empty)', 640, 104, 15, '#b9a3d4', 'center', SANS, 'italic');

  // left panel: bakers, life, heat, round
  rr(ctx, 18, 156, 268, 344, 16);
  ctx.fillStyle = 'rgba(26,16,40,.78)'; ctx.fill();
  ctx.strokeStyle = '#6d548c'; ctx.lineWidth = 2; ctx.stroke();
  portrait(ctx, rival, 72, 204, 42);
  text(ctx, rival.name, 126, 182, 16, '#ffffff', 'left', FONT);
  text(ctx, rival.title, 126, 204, 12, '#d8c9e8', 'left', SANS, 'normal');
  hearts(ctx, 126, 232, S.rival.life, rival.life);
  text(ctx, `Deck ${S.rival.deck.length} · Heat ${S.rival.heat}`, 126, 260, 13, '#b9a3d4', 'left', SANS, 'normal');
  ctx.strokeStyle = 'rgba(216,201,232,.35)';
  ctx.beginPath(); ctx.moveTo(36, 288); ctx.lineTo(268, 288); ctx.stroke();
  text(ctx, 'YOU — MASTER BAKER', 36, 312, 15, '#ffd98a', 'left', FONT);
  hearts(ctx, 36, 342, S.you.life, 15);
  // heat pips
  text(ctx, 'HEAT', 36, 378, 13, '#ffb08a', 'left');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i < S.you.heat ? '#e4572e' : 'rgba(255,255,255,.16)';
    ctx.beginPath(); ctx.arc(92 + i * 21, 378, 8, 0, Math.PI * 2); ctx.fill();
    if (i < S.you.heat) text(ctx, '♨', 92 + i * 21, 379, 11, '#ffffff', 'center');
  }
  text(ctx, `Round ${S.round} of ${MAX_ROUNDS} · Deck ${S.you.deck.length}`, 36, 408, 14, '#e8d9f5', 'left');
  text(ctx, `Shelves won  you ${S.stats.shelvesYou} — ${S.stats.shelvesRival} rival`, 36, 434, 13.5, '#cdb9e2', 'left', SANS, 'normal');
  text(ctx, S.phase === 'you' ? '▶ YOUR TURN' : S.phase === 'rival' ? `▶ ${rival.name.split(' ')[0].toUpperCase()} IS BAKING…` : S.phase === 'over' ? '▶ DAWN BELL' : '▶ SERVING…',
    36, 466, 16, S.phase === 'you' ? '#9be15d' : '#ffd166', 'left', FONT);

  // shelves
  for (let s = 0; s < 3; s++) {
    const { x, y, w, h } = shelfRect(s);
    const craving = cravingFor(S.round, s);
    const cc = SUITS[craving];
    const canDrop = S.phase === 'you' && ui.selected >= 0 && S.board.you[s].length < 3;
    const hover = ui.mouse.x >= x && ui.mouse.x <= x + w && ui.mouse.y >= y && ui.mouse.y <= y + h;
    rr(ctx, x, y, w, h, 16);
    ctx.fillStyle = canDrop && hover ? 'rgba(244,185,66,.2)' : 'rgba(26,16,40,.66)';
    ctx.fill();
    ctx.strokeStyle = canDrop ? '#ffd166' : '#6d548c';
    ctx.lineWidth = canDrop ? 3 : 2; ctx.stroke();
    // oven glow behind the cards
    const glow = ctx.createRadialGradient(x + w / 2, y + h / 2, 20, x + w / 2, y + h / 2, w * 0.75);
    glow.addColorStop(0, 'rgba(255,140,60,.20)'); glow.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = glow; rr(ctx, x, y, w, h, 16); ctx.fill();
    text(ctx, SHELVES[s].toUpperCase(), x + w / 2, y + 20, 15, '#ffd98a', 'center', FONT);
    suitIcon(ctx, craving, x + w / 2 - 78, y + 46, 13);
    text(ctx, `CRAVING: ${cc.name.toUpperCase()} +2`, x + w / 2 + 8, y + 46, 13.5, '#f5deb8', 'center');
    // rival cards on the shelf
    drawShelfCards(ctx, S.board.rival[s], x, y + 58, craving);
    // totals
    const rt = laneTotal(S.board.rival[s], craving);
    const yt = laneTotal(S.board.you[s], craving);
    rr(ctx, x + 28, y + 166, w - 56, 44, 22);
    ctx.fillStyle = 'rgba(16,9,26,.85)'; ctx.fill();
    ctx.strokeStyle = '#8a6fae'; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, String(rt), x + w / 2 - 44, y + 188, 30, rt > yt ? '#ff9db0' : '#ffffff', 'center', FONT);
    text(ctx, '—', x + w / 2, y + 188, 24, '#b9a3d4', 'center');
    text(ctx, String(yt), x + w / 2 + 44, y + 188, 30, yt > rt ? '#9be15d' : '#ffffff', 'center', FONT);
    text(ctx, yt > rt ? 'YOU LEAD' : rt > yt ? 'RIVAL LEADS' : 'TIED', x + w / 2, y + 224, 11.5,
      yt > rt ? '#9be15d' : rt > yt ? '#ff9db0' : '#b9a3d4', 'center');
    drawShelfCards(ctx, S.board.you[s], x, y + 238, craving);
    ui.hits.push({ id: 'shelf', data: s, x, y, w, h });
  }

  // right panel: actions + log
  button(ctx, ui, 'end', 1096, 156, 166, 62, 'SERVE ▶ END TURN', { primary: true, size: 15, disabled: S.phase !== 'you' });
  text(ctx, '(Space)', 1179, 230, 12, '#b9a3d4', 'center', SANS, 'normal');
  button(ctx, ui, 'rules', 1096, 244, 80, 40, 'Rules H', { size: 14 });
  button(ctx, ui, 'deck', 1182, 244, 80, 40, 'Deck D', { size: 14 });
  button(ctx, ui, 'sound', 1096, 292, 80, 40, ui.muted ? 'Muted M' : 'Sound M', { size: 14 });
  button(ctx, ui, 'restart', 1182, 292, 80, 40, 'Restart R', { size: 14 });
  rr(ctx, 1096, 340, 166, 160, 12);
  ctx.fillStyle = 'rgba(26,16,40,.78)'; ctx.fill();
  ctx.strokeStyle = '#6d548c'; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, 'KITCHEN LOG', 1179, 358, 12, '#ffd98a', 'center', FONT);
  let logY = 380;
  for (const line of S.log.slice(-5)) {
    logY = wrap(ctx, line, 1179, logY, 152, 11, '#d8c9e8', 13) + 16;
    if (logY > 492) break;
  }

  // your hand
  const hand = S.you.hand;
  hand.forEach((card, i) => {
    const r = handCardRect(i, hand.length);
    const def = CARD_BY_ID[card.id];
    const affordable = def.cost <= S.you.heat && S.phase === 'you';
    const lift = ui.selected === i ? -14 : (ui.hoverCard === i ? -7 : 0);
    drawCard(ctx, r.x, r.y + lift, r.w, r.h, card, {
      selected: ui.selected === i,
      glow: ui.selected === i,
      dim: S.phase === 'you' && !affordable,
      unaffordable: !affordable,
    });
    ctx.fillStyle = 'rgba(44,27,64,.85)';
    ctx.beginPath(); ctx.arc(r.x + 14, r.y + lift + r.h - 14, 11, 0, Math.PI * 2); ctx.fill();
    text(ctx, String(i + 1), r.x + 14, r.y + lift + r.h - 13, 12, '#ffd98a', 'center');
    ui.hits.push({ id: 'card', data: i, x: r.x, y: r.y + lift, w: r.w, h: r.h });
  });
  if (!hand.length) text(ctx, 'Your hand is empty — press SERVE.', 640, 610, 18, '#ffd98a', 'center', FONT);
  text(ctx, ui.selected >= 0
    ? 'Now click a shelf (or Q / W / E) to play it · Esc cancels'
    : 'Click a card, then a shelf · Craving suit = +2 Taste · Pairing = +1 each',
    640, 513, 13.5, '#ffe2b0', 'center');
  drawFx(ctx, ui);
  if (ui.overlay === 'rules') drawRules(ctx, ui);
  if (ui.overlay === 'deck') drawDeck(ctx, S, ui);
  if (S.phase === 'over') drawEnd(ctx, S, ui);
}

function drawShelfCards(ctx, cards, x, y, craving) {
  const w = 72, h = 98, gap = 6;
  const total = cards.length * w + Math.max(0, cards.length - 1) * gap;
  cards.forEach((card, i) => {
    const taste = effectiveTaste(card, cards, craving);
    const printed = CARD_BY_ID[card.id].taste + (card.mod || 0);
    drawCard(ctx, x + 123 - total / 2 + i * (w + gap), y, w, h, card, {
      taste,
      bonus: taste > printed ? `+${taste - printed} bonus` : '',
    });
  });
  if (!cards.length) {
    ctx.strokeStyle = 'rgba(216,201,232,.3)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 1.6;
    rr(ctx, x + 123 - 36, y, 72, 98, 10); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawFx(ctx, ui) {
  for (const p of ui.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of ui.floaters) {
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    text(ctx, f.s, f.x, f.y, f.size || 26, f.color, 'center', FONT);
  }
  ctx.globalAlpha = 1;
  if (ui.flying) {
    const f = ui.flying;
    const k = Math.min(1, f.k);
    const ease = 1 - (1 - k) * (1 - k);
    const x = f.x0 + (f.x1 - f.x0) * ease;
    const y = f.y0 + (f.y1 - f.y0) * ease - Math.sin(ease * Math.PI) * 60;
    const w = f.w0 + (72 - f.w0) * ease;
    drawCard(ctx, x - w / 2, y - w * 0.68, w, w * 1.36, f.card, { glow: true });
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,7,20,.62)'; ctx.fillRect(0, 0, W, H);
  rr(ctx, x, y, w, h, 20);
  ctx.fillStyle = '#2c1b40'; ctx.fill();
  ctx.strokeStyle = '#f4d58a'; ctx.lineWidth = 3; ctx.stroke();
}

export function drawRules(ctx, ui) {
  panel(ctx, 290, 96, 700, 528);
  text(ctx, 'HOW TO BAKE', 640, 140, 34, '#ffd98a', 'center', FONT);
  const lines = [
    'Goal: reduce your rival to 0 Reputation (♥), or lead after 7 rounds.',
    'Each round you gain Heat (3, then +1 a round, max 8). Spend it on cards.',
    'Play cards onto the three oven shelves — at most 3 of yours per shelf.',
    'CRAVING: a card whose suit matches the shelf craving gains +2 Taste.',
    'PAIRING: two cards of one suit on a shelf gain +1 Taste each.',
    'The kitchen is open: your rival\'s hand is face-up. Plan around it!',
    'Press SERVE and the rival bakes. Then every shelf is tasted:',
    'the higher Taste wins the shelf and deals damage = margin + 1 (max 6).',
    'Cards are served and cleared; both bakers draw 2 fresh recipes.',
    'Tools (Rolling Pin, Copper Whisk) weaken the strongest rival card.',
    '',
    'Mouse: click a card, then a shelf.   Keys: 1–7 select · Q/W/E shelf',
    'Space serve/end turn · H rules · D deck · R restart · M sound · Esc close',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 186 + i * 30, 17, '#efe6fa', 'center', SANS, i < 10 ? 'normal' : 'bold'));
  button(ctx, ui, 'close', 540, 566, 200, 44, 'BACK TO THE OVEN', { primary: true, size: 16 });
}

function drawDeck(ctx, S, ui) {
  panel(ctx, 340, 110, 600, 500);
  text(ctx, 'YOUR RECIPE BOOK', 640, 152, 30, '#ffd98a', 'center', FONT);
  text(ctx, `${S.you.deck.length} cards left in your deck · ${S.you.hand.length} in hand`, 640, 188, 16, '#d8c9e8', 'center', SANS, 'normal');
  const counts = {};
  for (const id of S.you.deck) counts[id] = (counts[id] || 0) + 1;
  const rows = Object.entries(counts).sort((a, b) => CARD_BY_ID[a[0]].cost - CARD_BY_ID[b[0]].cost);
  rows.slice(0, 13).forEach(([id, n], i) => {
    const def = CARD_BY_ID[id];
    const x = 420 + (i % 2) * 280, y = 232 + Math.floor(i / 2) * 46;
    suitIcon(ctx, def.suit, x, y, 13);
    text(ctx, `${def.name} ×${n}`, x + 24, y, 15, '#ffffff', 'left');
    text(ctx, `${def.cost} Heat · ★${def.taste}`, x + 24, y + 19, 12, '#b9a3d4', 'left', SANS, 'normal');
  });
  if (!rows.length) text(ctx, 'The book is empty — every recipe is in hand or served.', 640, 300, 16, '#d8c9e8', 'center');
  button(ctx, ui, 'close', 540, 548, 200, 44, 'CLOSE (D)', { primary: true, size: 16 });
}

function drawEnd(ctx, S, ui) {
  const won = S.winner === 'you';
  panel(ctx, 330, 120, 620, 480);
  text(ctx, won ? '★ THE LAST OVEN IS YOURS ★' : 'THE OVEN GOES COLD…', 640, 182, 36,
    won ? '#ffd166' : '#ff9db0', 'center', FONT);
  portrait(ctx, S.rivalDef, 640, 272, 54);
  text(ctx, won ? `${S.rivalDef.name} bows to the better baker.` : `${S.rivalDef.name} keeps the last oven tonight.`,
    640, 352, 19, '#efe6fa', 'center', FONT, 'italic');
  text(ctx, `Final Reputation — You ♥ ${S.you.life} · ${S.rivalDef.name.split(' ')[0]} ♥ ${S.rival.life}`,
    640, 392, 19, '#ffffff', 'center');
  text(ctx, `Rounds ${S.round} · Shelves won ${S.stats.shelvesYou}–${S.stats.shelvesRival} · Best shelf ★${S.stats.bestShelf} · Cards played ${S.stats.played}`,
    640, 426, 16, '#d8c9e8', 'center', SANS, 'normal');
  if (won) text(ctx, '★'.repeat(Math.max(1, S.stars[S.rivalDef.id] || 1)), 640, 458, 26, '#ffd166', 'center');
  button(ctx, ui, 'again', 400, 492, 220, 54, 'BAKE AGAIN (R)', { primary: true, size: 17 });
  button(ctx, ui, 'menu', 660, 492, 220, 54, 'CHANGE RIVAL', { size: 17 });
}
