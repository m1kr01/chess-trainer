import { Chessground } from '../vendor/chessground.min.js';
import { Chess } from '../vendor/chess.js';
import { S } from './store.js';
import { sheet, ru } from './ui.js';
export { Chess };

const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export function applyLook() {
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

export class Board {
  constructor(el, { side = 'white', onMove } = {}) {
    this.el = el; this.side = side; this.onMove = onMove;
    this.cg = Chessground(el, {
      orientation: side, coordinates: true, animation: { enabled: !matchMedia('(prefers-reduced-motion: reduce)').matches, duration: 220 },
      highlight: { lastMove: true, check: true }, draggable: { showGhost: true, distance: 4 }, premovable: { enabled: false }, selectable: { enabled: true },
      drawable: { enabled: false, visible: true, brushes }, movable: { free: false, showDests: true, events: { after: (a, b) => this.moved(a, b) } }
    });
    Board.now = this; this.ro = new ResizeObserver(() => this.cg.redrawAll()); this.ro.observe(el);
  }
  // fen, last:[from,to], play: разрешить ход стороне, чей ход; shapes; marks: поля
  show({ fen, last, play = false, shapes = [], marks = [], bad = null }) {
    clearTimeout(this.ft); this.shapes = shapes; const c = new Chess(fen); this.fen = fen; const color = c.turn() === 'w' ? 'white' : 'black';
    const dests = new Map(); if (play) for (const m of c.moves({ verbose: true })) { if (!dests.has(m.from)) dests.set(m.from, []); dests.get(m.from).push(m.to); }
    const custom = new Map(marks.map(s => [s, 'mark'])); if (bad) custom.set(bad, 'wrong');
    this.cg.set({ fen, orientation: this.side, turnColor: color, lastMove: last || undefined, check: c.isCheck(), highlight: { custom }, movable: { color: play ? color : undefined, dests }, drawable: { autoShapes: shapes } });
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
  flip() { this.side = this.side === 'white' ? 'black' : 'white'; this.cg.set({ orientation: this.side }); }
  destroy() { clearTimeout(this.ft); if (Board.now === this) Board.now = null; this.ro.disconnect(); this.cg.destroy(); }
}
const PIECE = { 'Кр': 'k', 'Ф': 'q', 'Л': 'r', 'С': 'b', 'К': 'n' };
addEventListener('click', e => { const t = e.target.closest?.('.t[data-sq]'); if (t && Board.now) Board.now.point(t.dataset.sq, t.dataset.pc); });
const askPromotion = color => new Promise(res => sheet(`<h2>Во что превратить пешку?</h2><div class="promo">${['q', 'r', 'b', 'n'].map(p => `<button data-v="${p}" aria-label="${{ q: 'Ферзь', r: 'Ладья', b: 'Слон', n: 'Конь' }[p]}"><piece class="${NAMES[p]} ${color === 'w' ? 'white' : 'black'}"></piece></button>`).join('')}</div>`, (v, close) => { res(v); if (v) close(); }));
function describe(c) { const t = { w: [], b: [] }, R = { k: 'Кр', q: 'Ф', r: 'Л', b: 'С', n: 'К', p: 'п. ' }; for (const r of c.board()) for (const x of r) if (x) t[x.color].push(R[x.type] + x.square); return `Доска. Белые: ${t.w.join(', ')}. Чёрные: ${t.b.join(', ')}. Ход ${c.turn() === 'w' ? 'белых' : 'чёрных'}.`; }

// Перевод варианта движка (UCI) в русскую запись
export function pvText(fen, pv, n = 4) { const c = new Chess(fen), out = []; for (const u of pv.slice(0, n)) { const no = c.moveNumber(), t = c.turn(); let m; try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { break; } out.push((t === 'w' ? no + '.' : out.length ? '' : no + '...') + ru(m.san)); } return out.join(' '); }
