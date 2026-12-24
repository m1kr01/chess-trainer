// Оценка ходов: точные таблицы эндшпиля (до 7 фигур, если есть сеть), иначе Stockfish. cp всегда для того, кто ходит.
import { Chess } from './board.js';
import { think } from './engine.js';
import { kpk } from './kpk.js';
export const pos = fen => fen.split(' ').slice(0, 4).join(' ');
const WIN = 20000, memo = new Map(), tbMemo = new Map();
const few = c => c.board().flat().filter(Boolean).length <= 7;
const uciOf = m => m.from + m.to + (m.promotion || '');
const sanOf = (fen, u) => new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san;

async function table(fen) { // [{san, res}] res: 1 | 0 | -1 для ходящего
  const k = pos(fen); if (tbMemo.has(k)) return tbMemo.get(k);
  let out = null; const c = new Chess(fen);
  for (let i = 0; i < 2 && !out && navigator.onLine !== false; i++) try { // первая связь иногда срывается
    const r = await fetch('https://tablebase.lichess.ovh/standard?fen=' + encodeURIComponent(k + ' 0 1').replace(/%20/g, '_'), { signal: AbortSignal.timeout(2500) });
    if (r.ok) out = (await r.json()).moves.map(m => ({ san: m.san, uci: m.uci, dtm: Math.abs(m.dtm ?? 99), res: m.category === 'loss' ? 1 : m.category === 'win' ? -1 : 0 }));
  } catch { }
  if (!out && kpk(c) !== null) out = c.moves({ verbose: true }).map(m => { const d = new Chess(m.after), v = kpk(d); return { san: m.san, uci: uciOf(m), dtm: 50, res: d.isCheckmate() || v === c.turn() ? 1 : v === null || v === 'draw' ? 0 : -1 }; });
  if (out) tbMemo.set(k, out); return out;
}
const over = c => c.isCheckmate() ? -30000 : c.isDraw() ? 0 : null;

// Лучшие ходы плюс заданные (из вариантов) и, если нужно, естественные взятия и шахи
export async function candidates(fen, { extra = [], natural = false, n = 4, alive = () => true } = {}) {
  const key = pos(fen) + '|' + extra.join() + natural + n; if (memo.has(key)) return memo.get(key);
  const c = new Chess(fen), legal = c.moves({ verbose: true }); if (!legal.length) return [];
  let out;
  const t = few(c) ? await table(fen) : null; if (!alive()) return null;
  if (t) {
    const s = t.map(m => ({ san: m.san, uci: m.uci, pv: [m.uci], exact: true, cp: m.res * (WIN - m.dtm) })).sort((a, b) => b.cp - a.cp);
    out = s.slice(0, n + 1); for (const x of s) if (extra.includes(x.san) && !out.includes(x)) out.push(x);
    for (const r of [1, 0, -1]) { const x = s.find(y => Math.sign(y.cp) === r); if (x && !out.includes(x)) out.push(x); }
  } else {
    const a = await think(fen, { go: 'movetime 650', pv: Math.min(n, legal.length) }); if (!alive()) return null;
    out = a.lines.filter(Boolean).map(l => ({ san: sanOf(fen, l.pv[0]), uci: l.pv[0], cp: l.cp, pv: l.pv }));
    const more = new Set(extra), last = natural ? legal.filter(m => m.captured && 'qrbn'.includes(m.captured)).concat(legal.filter(m => m.captured === 'p'), legal.filter(m => /\+/.test(m.san))) : [];
    last.slice(0, 2).forEach(m => more.add(m.san)); const add = legal.filter(m => more.has(m.san) && !out.some(o => o.san === m.san)).slice(0, 5);
    if (add.length) { const b = await think(fen, { go: `movetime ${180 * add.length + 150} searchmoves ${add.map(uciOf).join(' ')}`, pv: add.length }); if (!alive()) return null; for (const l of b.lines.filter(Boolean)) out.push({ san: sanOf(fen, l.pv[0]), uci: l.pv[0], cp: l.cp, pv: l.pv }); }
  }
  out.sort((a, b) => b.cp - a.cp); if (memo.size > 400) memo.clear(); memo.set(key, out); return out;
}
// Насколько ход хуже лучшего: {loss, now, best, reply}
export async function compare(fen, san, alive = () => true) {
  const c = new Chess(fen); c.move(san); const list = await candidates(fen, { extra: [san], n: 3, alive }); if (!list) return null;
  const me = list.find(x => x.san === san), end = over(c), now = end !== null ? -end : me ? me.cp : 0, best = Math.max(list[0]?.cp ?? now, now);
  return { loss: Math.min(best, 1500) - Math.min(Math.max(now, -1500), 1500), now, best, top: list[0], reply: me?.pv.slice(1) || [], exact: !!list[0]?.exact, drop: !!list[0]?.exact && Math.sign(best) !== Math.sign(now) };
}
export const bad = r => r.exact ? r.drop : r.loss > 90;
// Все ходы из материалов дебюта или эндшпиля: позиция -> ход -> {n, q, lines}
const books = new WeakMap();
export function book(d) {
  if (!d) return new Map(); if (books.has(d)) return books.get(d); const B = new Map();
  for (const l of d.lines) { const c = new Chess(l.fen || undefined); for (const m of l.moves) { const k = pos(c.fen()); if (!B.has(k)) B.set(k, new Map()); const x = B.get(k); if (!x.has(m.m)) x.set(m.m, { lines: [] }); const y = x.get(m.m); y.lines.push(l); y.n ||= m.n; y.q ||= m.q; c.move(m.m); } }
  books.set(d, B); return B;
}
export function words(cp, exact) { // cp для ученика
  if (exact) return cp > 0 ? 'Выигрыш у тебя' : cp < 0 ? 'Выигрыш у соперника' : 'Ничья';
  const a = Math.abs(cp), who = cp > 0 ? 'у тебя' : 'у соперника'; return a < 35 ? 'Равная игра' : a < 90 ? `Чуть лучше ${who}` : a < 220 ? `Заметный перевес ${who}` : `Решающий перевес ${who}`;
}
