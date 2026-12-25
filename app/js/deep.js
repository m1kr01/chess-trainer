// Живой расчёт к открытому ходу: угрозы («что будет, если пропустить ход») и другие хорошие ходы.
import { Chess } from '../vendor/chess.js';
import { ru } from './ui.js';
import { think } from './engine.js';
import { candidates } from './analyse.js';
import { win, gain } from './review.js';
import { ideas, toMove } from './ideas.js';
import { amount, sayMove, wins } from './phrases.js';

const swap = fen => { const f = fen.split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-'; return f.join(' '); };
// Чем грозит сторона, которая сейчас НЕ ходит. base: оценка fen для ходящего. mine: грозит ученик
export async function threat(fen, base, { mine = false, last = null, alive = () => true } = {}) {
  const c = new Chess(fen); if (c.isCheck() || c.isGameOver() || c.board().flat().filter(Boolean).length <= 7) return null; // в эндшпиле пропуск хода обманывает
  let f = swap(fen), d; try { d = new Chess(f); if (!d.moves().length) return null; } catch { return null; }
  const r = await think(f, { go: 'depth 13 movetime 450' }); if (r.cut || !alive()) return undefined; const a = r.lines[0]; if (!a) return null;
  const mate = a.cp > 29000 ? 30000 - a.cp : 0, size = a.cp + base; if (base < -29000 || (!mate && size < 120)) return null;
  const u = a.pv[0], m = d.move(toMove(u)); if (last?.captured && (m.from === last.to || m.to === last.to)) return null; // идёт размен, это не угроза
  const g = gain(f, a.pv.slice(0, 5).join(' ')), kind = g.n >= 1 ? amount(g.n, g) : '', need = { q: 600, r: 350, m: 200 }[kind] || 0,  I = ideas(f, u, { me: mine, next: a.pv[2] }), s = ru(m.san), head = [mine ? `Дальше ты грозишь ${s}.` : `Соперник грозит ${s}.`, [mine ? 'Дальше ты грозишь' : 'Соперник грозит', sayMove(s)]];
  const what = mate ? (mate <= 1 ? ['Это мат.', ['Это мат.']] : ['Это ведёт к мату.', ['Это ведёт к мату.']]) : kind ? wins(size < need ? 'mm' : kind) : I.find(x => ['kick', 'fork', 'forkcheck', 'hit', 'pin', 'take', 'break', 'storm', 'passer', 'seventh', 'aim', 'promo'].includes(x.k)); if (!what) return null;
  return { u, size, mate, say: [head, what] };
}
// Другие ходы почти той же силы: [{san, uci, cp, pv, idea}]
export async function options(fen, { best, not, alive = () => true } = {}) {
  const L = await candidates(fen, { n: 4, alive }); if (!L || !alive()) return undefined; const top = L[0] ? win(L[0].cp) : 0;
  return L.filter(x => x.uci !== best && x.uci !== not && (x.exact ? Math.sign(x.cp) === Math.sign(L[0].cp) : top - win(x.cp) < 4)).slice(0, 2).map(x => ({ ...x, idea: ideas(fen, x.uci, { me: true, next: x.pv[2] }).slice(0, 2) }));
}
