import { Chessground } from '../vendor/chessground.min.js';
import { Chess } from '../vendor/chess.js';
import { S } from './store.js';
import { sheet, ru } from './ui.js';
export { Chess };

const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const motion = () => ({ enabled: !reduced.matches && S.set.motion !== 'off', duration: S.set.motion === 'fast' ? 120 : 240 });
function chromeColor() {
  const dark = S.set.theme === 'dark' || (S.set.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  const colors = { sea: ['#244c75','#142e4b'], coffee: ['#67402c','#40291f'], green: ['#17503a','#123d2c'] };
  document.querySelector('meta[name=theme-color]').content = colors[document.documentElement.dataset.palette][+dark];
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', chromeColor);
export function applyLook() {
  const root = document.documentElement.dataset;
  root.layout = S.set.layout === 'large' ? 'large' : 'classic';
  root.theme = ['light','dark'].includes(S.set.theme) ? S.set.theme : 'auto';
  root.palette = ['sea','coffee'].includes(S.set.palette) ? S.set.palette : 'green';
  chromeColor();
  document.documentElement.dataset.pieces = ['cburnett', 'merida', 'staunty'].includes(S.set.pieces) ? S.set.pieces : 'cburnett';
  document.documentElement.dataset.board = S.set.board; document.documentElement.dataset.text = S.set.text === 'big' ? 'big' : '';
  document.documentElement.dataset.coords = ['off', 'in', 'out'].includes(S.set.coords) ? S.set.coords : 'in';
}

// Статичная доска для обложек: без скриптов, только разметка.
export function mini(fen, side = 'white') {
  const rows = fen.split(' ')[0].split('/'); let out = '';
  rows.forEach((r, y) => { let x = 0; for (const ch of r) { if (ch > '0' && ch < '9') { x += +ch; continue; } const c = ch < 'a' ? 'white' : 'black', X = side === 'black' ? 7 - x : x, Y = side === 'black' ? 7 - y : y; out += `<piece class="${NAMES[ch.toLowerCase()]} ${c}" style="left:${X * 12.5}%;top:${Y * 12.5}%"></piece>`; x++; } });
  return `<div class="mini" aria-hidden="true">${out}</div>`;
}

const brush = (key, color, w = 11) => ({ key, color, opacity: .9, lineWidth: w });
const brushes = { green: brush('g', 'var(--arrow)'), red: brush('r', 'var(--flag)'), blue: brush('b', 'var(--arrow2)'), yellow: brush('y', 'var(--arrow)') };
export const arrows = (list = [], b = 'green') => list.map(a => ({ orig: a.slice(0, 2), dest: a.slice(2, 4), brush: b }));

function adjacent(before, move, after) {
  if (!before || !move || !after) return false;
  try {
    const c = new Chess(before), [from, to] = move;
    const promotion = c.get(from)?.type === 'p' && /[18]$/.test(to) ? new Chess(after).get(to)?.type : undefined;
    c.move({ from, to, promotion });
    return c.fen().split(' ')[0] === after.split(' ')[0];
  } catch { return false; }
}

export class Board {
  constructor(el, { side = 'white', onMove } = {}) {
    this.el = el; this.side = side; this.onMove = onMove;
    this.cg = Chessground(el, {
      orientation: side, coordinates: true, animation: motion(),
      highlight: { lastMove: true, check: true }, draggable: { showGhost: true, distance: 4 }, premovable: { enabled: false }, selectable: { enabled: true },
      drawable: { enabled: false, visible: true, brushes }, movable: { free: false, showDests: true, events: { after: (a, b) => this.moved(a, b) } }
    });
    this.updateMotion = () => this.cg.set({ animation: motion() });
    reduced.addEventListener('change', this.updateMotion);
    Board.now = this; this.ro = new ResizeObserver(() => this.cg.redrawAll()); this.ro.observe(el);
  }
  // fen, last:[from,to], play: разрешить ход стороне, чей ход; shapes; marks: поля
  show({ fen, last, play = false, shapes = [], marks = [], bad = null }) {
    clearTimeout(this.ft); this.shapes = shapes; const c = new Chess(fen);
    // Между задачами и при прыжке по записи не перемещаем всю расстановку.
    const changed = this.fen !== fen;
    const canMove = motion().enabled && changed && this.side === this.cg.state.orientation;
    const target = canMove && (adjacent(this.fen, last, fen) ? last[1] :
      adjacent(fen, this.last, this.fen) ? this.last[0] : null);
    if (changed) this.landing?.remove();
    this.fen = fen; this.last = last; const color = c.turn() === 'w' ? 'white' : 'black';
    const dests = new Map(); if (play) for (const m of c.moves({ verbose: true })) { if (!dests.has(m.from)) dests.set(m.from, []); dests.get(m.from).push(m.to); }
    const custom = new Map(marks.map(s => [s, 'mark'])); if (bad) custom.set(bad, 'wrong');
    if (changed && !target) {
      this.cg.state.animation.current = undefined;
      this.cg.set({ animation: { enabled: false } });
    }
    this.cg.set({ fen, orientation: this.side, turnColor: color, lastMove: last || undefined, check: c.isCheck(), highlight: { custom }, movable: { color: play ? color : undefined, dests }, drawable: { autoShapes: shapes } });
    if (changed && !target) this.updateMotion();
    if (target) {
      const white = this.side === 'white', x = target.charCodeAt(0) - 97, y = 8 - Number(target[1]);
      const mark = this.landing = document.createElement('span');
      mark.className = 'landing';
      mark.style.left = (white ? x : 7 - x) * 12.5 + '%';
      mark.style.top = (white ? y : 7 - y) * 12.5 + '%';
      this.el.append(mark);
      mark.animate([{opacity: .94}, {opacity: 0}], { duration: 300, delay: motion().duration * .7, fill: 'forwards' }).onfinish = () => mark.remove();
    }
    if (!last) this.cg.state.lastMove = undefined;
    this.el.setAttribute('aria-label', describe(c));
  }
  async moved(from, to) {
    const c = new Chess(this.fen), p = c.get(from); let promotion;
    if (p?.type === 'p' && (to[1] === '8' || to[1] === '1')) { promotion = await askPromotion(p.color); if (!promotion) { this.cg.set({ fen: this.fen, turnColor: p.color === 'w' ? 'white' : 'black' }); this.onCancel?.(); return; } }
    const m = c.move({ from, to, promotion }); this.onMove?.(m, c.fen());
  }
  draw(shapes) { this.shapes = shapes; this.cg.setAutoShapes(shapes); }
  point(sq, piece) { // нажали на ход или поле в тексте
    clearTimeout(this.ft); let from = ''; if (piece) for (const side of ['w', 'b']) { const f = this.fen.split(' '); if (f[1] !== side) { f[1] = side; f[3] = '-'; } try { from ||= new Chess(f.join(' ')).moves({ verbose: true }).find(m => m.to === sq && m.piece === PIECE[piece])?.from || ''; } catch { } }
    this.cg.setAutoShapes([...(this.shapes || []), { orig: sq, brush: 'blue' }, ...(from ? arrows([from + sq], 'blue') : [])]); this.ft = setTimeout(() => this.cg.setAutoShapes(this.shapes || []), 2600);
  }
  flip() { this.landing?.remove(); this.side = this.side === 'white' ? 'black' : 'white'; this.cg.set({ orientation: this.side }); }
  destroy() { reduced.removeEventListener('change', this.updateMotion); this.landing?.remove(); clearTimeout(this.ft); if (Board.now === this) Board.now = null; this.ro.disconnect(); this.cg.destroy(); }
}
const PIECE = { 'Кр': 'k', 'Ф': 'q', 'Л': 'r', 'С': 'b', 'К': 'n' };
addEventListener('click', e => { const t = e.target.closest?.('.t[data-sq]'); if (t && Board.now) Board.now.point(t.dataset.sq, t.dataset.pc); });
const askPromotion = color => new Promise(res => sheet(`<h2>Во что превратить пешку?</h2><div class="promo">${['q', 'r', 'b', 'n'].map(p => `<button data-v="${p}" aria-label="${{ q: 'Ферзь', r: 'Ладья', b: 'Слон', n: 'Конь' }[p]}"><piece class="${NAMES[p]} ${color === 'w' ? 'white' : 'black'}"></piece></button>`).join('')}</div>`, (v, close) => { res(v); if (v) close(); }));
function describe(c) { const t = { w: [], b: [] }, R = { k: 'Кр', q: 'Ф', r: 'Л', b: 'С', n: 'К', p: 'п. ' }; for (const r of c.board()) for (const x of r) if (x) t[x.color].push(R[x.type] + x.square); return `Доска. Белые: ${t.w.join(', ')}. Чёрные: ${t.b.join(', ')}. Ход ${c.turn() === 'w' ? 'белых' : 'чёрных'}.`; }

// Перевод варианта движка (UCI) в русскую запись
export function pvText(fen, pv, n = 4) { const c = new Chess(fen), out = []; for (const u of pv.slice(0, n)) { const no = c.moveNumber(), t = c.turn(); let m; try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { break; } out.push((t === 'w' ? no + '.' : out.length ? '' : no + '...') + ru(m.san)); } return out.join(' '); }
