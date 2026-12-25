// Идея хода простыми словами: что он делает на доске. Каждое предложение = [текст, [части для голоса]].
import { Chess } from '../vendor/chess.js';
import { NOM, ACC, sayMove } from './phrases.js';
import { ru } from './ui.js';
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }, L = { k: 'Кр', q: 'Ф', r: 'Л', b: 'С', n: 'К', p: '' }, F = 'abcdefgh', other = c => c === 'w' ? 'b' : 'w';
export const toMove = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const all = (c, col) => c.board().flat().filter(x => x && (!col || x.color === col)), who = (c, s, col) => c.attackers(s, col), at = (f, r) => f >= 0 && f < 8 && r > 0 && r < 9 ? F[f] + r : null, fi = s => F.indexOf(s[0]), rk = s => +s[1];
const rel = (s, col) => col === 'w' ? rk(s) : 9 - rk(s), king = (c, col) => all(c, col).find(x => x.type === 'k').square, pawns = (c, col) => all(c, col).filter(x => x.type === 'p').map(x => x.square);
// сколько выигрывает col, если начнёт брать на поле (простой размен по порядку)
function see(c, s, col) { const t = c.get(s); if (!t) return 0; const cheap = k => who(c, s, k).map(x => VAL[c.get(x).type]).sort((a, b) => a - b), A = cheap(col), D = cheap(other(col)); if (!A.length) return 0; const go = (v, a, d) => a.length ? Math.max(0, v - go(a[0], d, a.slice(1))) : 0; if (A[0] === 100 && D.length) return 0; return VAL[t.type] - go(A[0], D, A.slice(1)); }
export const loose = (c, col) => all(c, col).filter(x => x.type !== 'k' && see(c, x.square, other(col)) > 0).map(x => x.square);
const castled = (c, col) => { const k = king(c, col); return rel(k, col) <= 2 && (fi(k) > 4 || fi(k) < 3); };
const fileKind = (c, f, col) => { const own = pawns(c, col).some(s => fi(s) === f), foe = pawns(c, other(col)).some(s => fi(s) === f); return own ? 0 : foe ? 1 : 2; };
const S = (t, ...v) => [t, v.length ? v : [t]];
const big = (p, s) => L[p] + s; // «Сg7» читается «слон жэ семь»

export function ideas(fen, u, { me = true, next = null, back = null } = {}) { // me: ход ученика; next: следующий ход той же стороны; back: поле, где соперник только что взял
  const c0 = new Chess(fen), col = c0.turn(), foe = other(col), c = new Chess(fen); let m; try { m = c.move(toMove(u)); } catch { return []; }
  const out = [], add = (w, k, x) => out.push({ w, k, x }), p = m.piece, to = m.to, from = m.from, foeK = king(c, foe), ownK = king(c, col);
  if (c.isCheckmate()) return [S('Ставит мат.')];
  if (m.isKingsideCastle() || m.isQueensideCastle()) add(6, 'castle', S('Прячет короля и вводит в игру ладью.'));
  if (m.captured && to === back) add(9, 'retake', S('Берёт в ответ.')); else if (m.captured) { const back = who(c, to, foe).length; if (see(c0, to, col) > 0 || !back) add(9, 'take', S(`Забирает ${ACC[m.captured]}.`)); else if (m.captured === 'p' && p === 'p') add(7.2, 'swap', S('Меняет пешки и вскрывает линию.')); else if (Math.abs(VAL[p] - VAL[m.captured]) < 1) add(6, 'swap', S(`Меняет ${ACC[p]} на ${ACC[m.captured]}.`)); else add(6, 'hitout', S(`Бьёт ${ACC[m.captured]} ${to}.`, `Бьёт ${ACC[m.captured]}`, to)); }
  if (m.promotion) add(10, 'promo', S('Проводит пешку в ферзи.'));
  if (c.isCheck()) add(4, 'check', S('Даёт шах.'));
  // спасает атакованную фигуру или защищает другую
  const L0 = loose(c0, col), L1 = loose(c, col); if (L0.includes(from) && !L1.includes(to) && p !== 'p') add(7, 'save', S(`Уводит ${p === 'k' ? 'короля' : ACC[p]} из-под боя.`));
  for (const s of L0) if (s !== from && !L1.includes(s) && c.get(s)?.color === col) { const t = c.get(s).type; add(6.5 + VAL[t] / 10, 'guard', S(`Защищает ${ACC[t]} ${s}.`, `Защищает ${ACC[t]}`, s)); break; }
  // новые нападения самой фигуры и вскрытые линии
  const hit0 = new Set(all(c0, foe).filter(x => who(c0, x.square, col).length && who(c0, x.square, col).includes(from)).map(x => x.square)), prey = all(c, foe).filter(x => x.type !== 'k' && who(c, x.square, col).includes(to) && !hit0.has(x.square)), real = prey.filter(x => VAL[x.type] > VAL[p] || (p === 'n' && x.type === 'b') || !who(c, x.square, foe).length).sort((a, b) => VAL[b.type] - VAL[a.type]), safe = see(c, to, foe) <= 0;
  if (safe && c.isCheck() && real.length && VAL[real[0].type] > 1 && p !== 'p') { const x = real[0]; out.splice(0, out.length, ...out.filter(y => y.k !== 'check')); add(8.6, 'forkcheck', S(`Даёт шах и одновременно нападает на ${ACC[x.type]} ${x.square}.`, `Даёт шах и одновременно нападает на ${ACC[x.type]}`, x.square)); }
  else if (safe && real.length > 1 && VAL[real[1].type] > 1) add(8.5, 'fork', Object.assign(S('Нападает сразу на две фигуры.'), { sq: real.slice(0, 2).map(x => x.square) }));
  else if (safe && real.length) { const x = real[0]; if (p === 'p' && x.type !== 'p') add(7, 'kick', S(`Прогоняет ${ACC[x.type]} ${x.square}.`, `Прогоняет ${ACC[x.type]}`, x.square)); else if (x.type !== 'p' || see(c, x.square, col) > 0) add(x.type === 'p' ? 5 : 6.8, 'hit', S(`Нападает на ${ACC[x.type]} ${x.square}.`, `Нападает на ${ACC[x.type]}`, x.square)); }
  if ('brq'.includes(p) && safe) { // связка: за атакованной фигурой стоит более ценная
    const D = [...(p !== 'b' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : []), ...(p !== 'r' ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : [])];
    for (const [a, b] of D) { let first = null; for (let k = 1; k < 8; k++) { const q = at(fi(to) + a * k, rk(to) + b * k); if (!q) break; const x = c.get(q); if (!x) continue; if (x.color === col) break; if (!first) { first = { ...x, square: q }; if (x.type === 'k' || x.type === 'p') break; continue; } if (VAL[x.type] > VAL[first.type] && VAL[x.type] > VAL[p] && !hit0.has(first.square)) add(6.9, 'pin', S(`Связывает ${ACC[first.type]} ${first.square}, за ${{ n: 'ним', b: 'ним', r: 'ней', q: 'ним' }[first.type]} стоит ${NOM[x.type]}.`, `Связывает ${ACC[first.type]}`, first.square)); break; } }
  }
  for (const x of all(c, col)) { if (x.square === to || !'brq'.includes(x.type)) continue; const t = all(c, foe).filter(y => who(c, y.square, col).includes(x.square) && !who(c0, y.square, col).includes(x.square)).sort((a, b) => VAL[b.type] - VAL[a.type])[0]; if (t && t.type !== 'k') { add(6, 'open', S(`После него ${NOM[x.type]} ${x.square} давит на ${t.square}.`, 'После него', big(x.type, x.square), 'давит на', t.square)); break; } }
  if (p === 'p') {
    const foeP = pawns(c, foe), touch = foeP.filter(s => who(c, s, col).includes(to)), mid = touch.find(s => 'cdef'.includes(s[0]));
    if (touch.length && !m.captured) add(mid ? 6.2 : 4.5, 'break', S(mid ? `Подрывает центр, бьёт по пешке ${mid}.` : `Цепляет пешку ${touch[0]}, чтобы вскрыть линию.`, mid ? 'Подрывает центр, бьёт по пешке' : 'Чтобы вскрыть линию, цепляет пешку', mid || touch[0]));
    if (castled(c, foe) && Math.abs(fi(to) - fi(foeK)) < 2 && rel(to, col) >= 4 && Math.abs(fi(to) - fi(ownK)) > 1 && !m.captured) add(6.4, 'storm', S(me ? 'Пешка идёт в атаку на короля соперника.' : 'Пешка идёт в атаку на твоего короля.'));
    if (!m.captured && (to[0] === 'd' || to[0] === 'e') && rel(to, col) === 4 && rel(from, col) < 4) add(5, 'center', S('Занимает центр пешкой.'));
    const free = !foeP.some(s => Math.abs(fi(s) - fi(to)) < 2 && rel(s, col) > rel(to, col)); if (free && rel(to, col) >= 5 && !m.promotion) add(6.6, 'passer', S('Двигает проходную пешку к превращению.'));
  } else if (p !== 'k') {
    if ('nb'.includes(p) && rel(from, col) === 1 && rel(to, col) > 1) add(5.2, 'dev', S(`Вводит в игру ${ACC[p]}.`));
    if (p === 'r') { const k = fileKind(c, fi(to), col); if (k && fi(from) !== fi(to)) add(5.5 + k / 4, 'file', S(k === 2 ? 'Занимает ладьёй открытую линию.' : 'Ставит ладью на полуоткрытую линию.')); if (rel(to, col) === 7 && rel(from, col) !== 7) add(6.5, 'seventh', S('Ладья врывается на вторую от края линию соперника и бьёт пешки сбоку.')); }
    if (p === 'n' && rel(to, col) >= 4 && 'cdef'.includes(to[0]) && !pawns(c, foe).some(s => Math.abs(fi(s) - fi(to)) === 1 && rel(s, col) > rel(to, col)) && who(c, to, col).length) add(5.8, 'post', S('Ставит коня на прочное поле, откуда пешкой его не прогнать.'));
    if ('rqbn'.includes(p) && castled(c, foe) && !real.length && !m.captured) { const zone = [-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => at(fi(foeK) + a, rk(foeK) + b))).filter(Boolean), n = (x, s) => zone.filter(z => who(x, z, col).includes(s)).length; if (n(c, to) >= 2 && n(c, to) > n(c0, from)) add(5.6, 'aim', S(me ? 'Нацеливает фигуру на короля соперника.' : 'Нацеливает фигуру на твоего короля.')); }
  } else if (all(c).filter(x => 'qrbn'.includes(x.type)).length <= 6 && !c0.isCheck()) { const d = s => Math.max(Math.abs(fi(s) - 3.5), Math.abs(rk(s) - 4.5)); if (d(to) < d(from)) add(5, 'kcenter', S('Подводит короля к центру, ведь в эндшпиле он сильная фигура.')); }
  if (c0.isCheck() && !m.captured) add(3, 'parry', S(p === 'k' ? 'Уводит короля от шаха.' : 'Закрывает короля от шаха.'));
  // давление на пешку или фигуру, у которой защитников уже не больше
  if (p !== 'p' && !out.some(x => 'hit fork open forkcheck'.includes(x.k))) { const t = prey.filter(x => who(c, x.square, col).length >= who(c, x.square, foe).length).sort((a, b) => VAL[b.type] - VAL[a.type])[0]; if (t && safe) add(5.4, 'press', S(`Усиливает давление на ${t.square}.`, 'Усиливает давление на', t.square)); }
  // ещё один защитник атакованной фигуре или пешке
  if (p !== 'k' && !out.length) { const t = all(c, col).filter(x => x.type !== 'k' && x.square !== to && who(c, x.square, col).includes(to) && !who(c0, x.square, col).includes(from) && who(c, x.square, foe).length).sort((a, b) => VAL[b.type] - VAL[a.type])[0]; if (t) add(4.8, 'cover', S(`Дополнительно защищает ${ACC[t.type]} ${t.square}.`, `Дополнительно защищает ${ACC[t.type]}`, t.square)); }
  // тихие ходы: зачем они, если ничего заметнее нет
  if (!out.length && !m.captured && !c0.isCheck()) {
    const free = (x, s) => { const f = x.fen().split(' '); f[1] = col; f[3] = '-'; try { return new Chess(f.join(' ')).moves({ square: s }).length; } catch { return 0; } };
    if (p === 'p') { const b = all(c, col).find(x => x.type === 'b' && free(c, x.square) - free(c0, x.square) >= 2); if (b) add(4.5, 'free', S('Открывает дорогу слону.')); else if (rel(to, col) >= 4 && !'de'.includes(to[0])) add(4, 'space', S('abc'.includes(to[0]) ? 'Захватывает пространство на ферзевом фланге.' : 'Захватывает пространство на королевском фланге.')); }
    if (p === 'r') { const w = pawns(c, col).find(s => fi(s) === fi(to) && rel(s, col) > rel(to, col)); if (w && fi(from) !== fi(to)) add(4.2, 'behind', S(`Ладья встаёт за пешку ${w} и поддержит её ход.`, 'Ладья поддерживает пешку', w)); }
    if (p === 'q') { const b = all(c, col).find(x => (x.type === 'b' || x.type === 'r') && who(c, x.square, col).includes(to) && who(c0, x.square, col).indexOf(from) < 0 && (x.type === 'b') === (fi(x.square) !== fi(to) && rk(x.square) !== rk(to))); if (b) add(4.4, 'battery', S(b.type === 'b' ? 'Ставит ферзя и слона на одну диагональ.' : 'Ставит ферзя и ладью на одну линию.')); }
    if (p === 'k' && castled(c, col)) { const f = fi(from), bad = all(c, foe).some(x => 'rq'.includes(x.type) && fi(x.square) === f); add(3, 'kstep', S(bad ? 'Уводит короля с опасной линии.' : 'Ставит короля на более надёжное место.')); }
  }
  // подготовка: следующий ход той же стороны стал возможен благодаря этому
  if (next) {
    const n = toMove(next), pc = c.get(n.from), was = c0.moves({ verbose: true }).some(x => x.from === n.from && x.to === n.to), castle = pc?.type === 'k' && Math.abs(fi(n.from) - fi(n.to)) === 2, on = (a, b, x) => { const dx = Math.sign(fi(b) - fi(a)), dy = Math.sign(rk(b) - rk(a)); for (let k = 1; k < 8; k++) { const q = at(fi(a) + dx * k, rk(a) + dy * k); if (!q || q === b) return q === x; if (q === x) return true; } return false; };
    if (castle && !was) add(5.6, 'precastle', S('Готовит рокировку.')); else if (pc?.color === col && n.from !== to && !castle && !c.get(n.to)) {
      if (pc.type === 'p' && was && who(c, n.to, col).length > who(c0, n.to, col).length && who(c0, n.to, foe).length) add(6.1, 'prep', S(`Готовит ход ${n.to}.`, 'Готовит ход', n.to)); else if (!was && !c0.isCheck() && pc.type !== 'k' && on(n.from, n.to, from)) add(5.7, 'room', S(`Освобождает место для хода ${big(pc.type, n.to)}.`, 'Освобождает место для хода', big(pc.type, n.to)));
    }
  }
  const seen = new Set(); return out.sort((a, b) => b.w - a.w).filter(x => !seen.has(x.k) && seen.add(x.k)).filter((x, _, L) => !(x.k === 'guard' && L.some(y => y.k === 'retake'))).map(x => Object.assign(x.x, { k: x.k, w: x.w }));
}

export function flaws(fen, u, best) { // что испортил или чего не сделал сыгранный ход
  const c0 = new Chess(fen), col = c0.turn(), foe = other(col), c = new Chess(fen), m = c.move(toMove(u)), b = new Chess(fen), mb = b.move(toMove(best)), out = [], add = (w, k, x) => out.push(Object.assign(x, { w, k })), k = king(c, col), p = m.piece, mv = all(c0).length;
  const L0 = loose(c0, col), L1 = loose(c, col), Lb = loose(b, col), open = c.isCheck() ? [] : L1.filter(s => !Lb.includes(s) || s === m.to).sort((x, y) => VAL[c.get(y).type] - VAL[c.get(x).type]);
  if (open.length) { const s = open[0], t = c.get(s).type; if (s === m.to && see(c, s, foe) <= VAL[m.captured || 'k'] % 100) { } else if (s === m.to) add(8, 'drop', S(`${NOM[t][0].toUpperCase() + NOM[t].slice(1)} встаёт под удар на ${s}.`, `${NOM[t][0].toUpperCase() + NOM[t].slice(1)} встаёт под удар на`, s)); else if (L0.includes(s)) add(8, 'ignored', S(`Ход не замечает угрозу: под боем ${NOM[t]} ${s}.`, 'Ход не замечает угрозу: под боем', big(t, s))); else add(8, 'unguard', S(`Без защиты остаётся ${NOM[t]} ${s}.`, 'Без защиты остаётся', big(t, s))); }
  const files = [-1, 0, 1].map(d => fi(k) + d); if (p === 'p' && castled(c, col) && files.includes(fi(m.from)) && rel(m.from, col) === 2) add(6, 'shield', S('Ослабляет пешечное прикрытие своего короля.'));
  if (p === 'k' && castled(c0, col) && !castled(c, col) && !c0.isCheck() && mv > 16) add(6, 'kwalk', S('Король выходит из укрытия, пока на доске много фигур.'));
  if (p === 'k' && !m.isKingsideCastle() && !m.isQueensideCastle() && (col === 'w' ? /[KQ]/ : /[kq]/).test(fen.split(' ')[2])) add(6, 'norook', S('Король теряет право на рокировку.'));
  const dbl = x => { const P = pawns(x, col); return P.length - new Set(P.map(fi)).size; }, iso = x => { const P = pawns(x, col).map(fi); return P.filter(f => !P.includes(f - 1) && !P.includes(f + 1)).length; }; if (dbl(c) > dbl(c0)) add(4.5, 'double', S('Пешки сдваиваются, и их труднее защищать.')); else if (iso(c) > iso(c0) && p === 'p') add(4, 'iso', S('Пешка остаётся без поддержки соседей.'));
  const n = (x, s) => { const f = x.fen().split(' '); f[1] = col; f[3] = '-'; try { return new Chess(f.join(' ')).moves({ square: s }).length; } catch { return 9; } };
  if ('nbrq'.includes(p)) { const a = n(c0, m.from), z = n(c, m.to); if (p === 'n' && 'ah'.includes(m.to[0])) add(5.5, 'rim', S('Конь уходит на край доски, там у него мало ходов.')); else if (z + 2 < a && z < 5 && p !== 'q') add(5, 'passive', S(`${{ b: 'Слон', r: 'Ладья', n: 'Конь' }[p]} встаёт пассивно: свободных ходов почти не остаётся.`)); }
  for (const x of all(c, col)) if ('brq'.includes(x.type) && x.square !== m.to && !m.captured && !c0.isCheck()) { const d = n(c0, x.square) - n(c, x.square); if (d >= 3 && n(b, x.square) - n(c, x.square) >= 3) { add(5.2, 'block', S(`Перекрывает дорогу своей фигуре: ${NOM[x.type]} ${x.square}.`, 'Перекрывает дорогу своей фигуре:', big(x.type, x.square))); break; } }
  const home = x => all(x, col).filter(y => 'nb'.includes(y.type) && rel(y.square, col) === 1).length; if (mv >= 26 && home(c0) >= 2 && !m.captured && (p === 'q' || (p !== 'p' && p !== 'k' && rel(m.from, col) > 1))) add(5.1, 'tempo', S(p === 'q' ? 'Ферзь ходит рано, а лёгкие фигуры ещё не вышли в игру.' : 'Одна и та же фигура ходит повторно, а другие ещё не вышли в игру.'));
  if (p === 'p' && 'ah'.includes(m.to[0]) && !m.captured && mv > 14 && !ideas(fen, u).some(x => 'kick hit break storm passer guard'.includes(x.k))) add(4.8, 'edge', S('Ход крайней пешкой ничему не угрожает и тратит время.'));
  if (m.captured && mb.captured && m.to === mb.to) add(5, 'wrong', S('Брать нужно было другой фигурой.'));
  else if (!m.captured && mb.captured && see(c0, mb.to, col) > 0) add(7.5, 'nottake', S(`Ход не забирает ${ACC[mb.captured]} ${mb.to}.`, `Ход не забирает ${ACC[mb.captured]}`, mb.to));
  return out.sort((x, y) => y.w - x.w);
}
const feat = (fen, pv, col) => { // чем кончается вариант
  const c = new Chess(fen); for (const u of pv) { try { c.move(toMove(u)); } catch { break; } } const foe = other(col), k = king(c, col), fk = king(c, foe), P = pawns(c, col), air = (kk, cc) => castled(c, cc) ? [-1, 0, 1].filter(d => fi(kk) + d >= 0 && fi(kk) + d < 8 && fileKind(c, fi(kk) + d, cc)).length : rel(kk, cc) > 1 || (fi(kk) > 2 && fi(kk) < 5) ? 2 : 0;
  const mob = x => { const f = c.fen().split(' '); f[1] = x; f[3] = '-'; try { return new Chess(f.join(' ')).moves().length; } catch { return null; } }, pair = x => all(c, x).filter(y => y.type === 'b').length > 1, sum = x => all(c, x).reduce((a, y) => a + (y.type === 'k' ? 0 : VAL[y.type]), 0), queens = all(c).some(y => y.type === 'q'), pass = x => pawns(c, x).filter(s => !pawns(c, other(x)).some(t => Math.abs(fi(s) - fi(t)) < 2 && rel(t, x) > rel(s, x))).length;
  const h = c.history({ verbose: true }).at(-1); return { calm: !h?.captured && !c.isCheck(), mat: sum(col) - sum(foe), air: air(k, col), fair: air(fk, foe), mob: mob(col), fmob: mob(foe), pair: pair(col), fpair: pair(foe), queens, pass: pass(col), fpass: pass(foe), dbl: P.length - new Set(P.map(fi)).size, n: all(c).length };
};
export function outcome(before, best, after, reply) { // сравнение концовок двух вариантов: [[текст, части]] для сыгранного хода
  const col = new Chess(before).turn(), A = feat(before, best, col), B = feat(after, reply, col), out = [], add = (w, k, t) => out.push(Object.assign(S(t), { w, k }));
  const calm = A.calm && B.calm; if (calm && B.queens && B.air > A.air && B.air > 1) add(4.7, 'air', 'В итоге твой король остаётся с открытыми линиями рядом.');
  if (B.fpass > A.fpass && B.n < 18) add(5.5, 'fpass', 'В итоге соперник получает проходную пешку.'); if (A.pass > B.pass && A.n < 18) add(5.4, 'pass', 'Правильный ход давал тебе проходную пешку.');
  if (B.fpair && !A.fpair) add(4.6, 'fpair', 'В итоге у соперника остаётся пара слонов, а она сильна в открытой позиции.'); if (calm && B.dbl > A.dbl) add(4.5, 'dbl', 'В итоге у тебя остаются сдвоенные пешки.');
  if (A.mob && B.mob && A.mob - A.fmob - (B.mob - B.fmob) >= 12) add(4.4, 'mob', 'В итоге фигуры соперника стоят заметно активнее твоих.');
  return out.sort((a, b) => b.w - a.w);
}

// Полное объяснение ошибки: bad — чем плох ход, good — зачем нужен лучший
export function why(before, u, pv, after, rpv, back = null) {
  const best = pv[0], reply = rpv[0], F1 = flaws(before, u, best), good = ideas(before, best, { me: true, next: pv[2], back }), bad = F1.slice(0, 2), out = { bad, good: good.slice(0, 2), reply: [] };
  const san = (f, x) => ru(new Chess(f).move(toMove(x)).san), say = x => sayMove(x);
  if (reply) {
    const took = new Chess(before).get(u.slice(2, 4)) ? u.slice(2, 4) : null, rec = took && reply.slice(2, 4) === took; if (rec && !bad.length) bad.push(Object.assign(S('Размен здесь выгоден сопернику.'), { k: 'swapout', w: 4.9 }));
    const R = ideas(after, reply, { me: false, next: rpv[2], back: took }).filter(x => !['parry', 'save', 'room'].includes(x.k)), b = new Chess(before), r = toMove(reply), rs = san(after, reply); b.move(toMove(best)); const col = other(b.turn()), can = b.moves({ verbose: true }).some(x => x.from === r.from && x.to === r.to);
    if (R.length) out.reply = rec ? [[`Соперник берёт в ответ ${rs}.`, ['Соперник берёт в ответ', say(rs)]], ...R.filter(x => x.k !== 'retake').slice(0, 1)] : [[`Соперник отвечает ${rs}.`, ['Соперник отвечает', say(rs)]], ...R.slice(0, bad.length ? 1 : 2)];
    const had = new Chess(before), cap = !!new Chess(after).get(r.to), quiet = !cap && !b.isCheck();
    if (who(had, r.to, col).length > who(new Chess(after), r.to, col).length && quiet && bad.length < 2) bad.push(Object.assign(S(`Ход отпускает поле ${r.to}, и соперник его занимает.`, 'Ход отпускает поле', r.to), { k: 'let', w: 5 }));
    if (!can && quiet) out.good.push(Object.assign(S(`Не даёт сопернику сыграть ${rs}.`, 'Не даёт сопернику сыграть', say(rs)), { k: 'stop', w: 6 })); else if (quiet && who(b, r.to, col).length > who(had, r.to, col).length) out.good.push(Object.assign(S(`Держит поле ${r.to}, куда хочет пойти соперник.`, 'Держит под контролем поле', r.to), { k: 'hold', w: 5.6 }));
  }
  if (out.good.length < 2 && pv[2] && pv[2].slice(2, 4) !== pv[1].slice(2, 4)) { const c = new Chess(before); try { c.move(toMove(pv[0])); c.move(toMove(pv[1])); const f = c.fen(), n = ideas(f, pv[2], { me: true, next: pv[4] }).filter(x => !['parry', 'save', 'guard', 'room'].includes(x.k))[0], s = san(f, pv[2]); if (n) out.good.push(Object.assign([`Дальше план ${s}: ${n[0][0].toLowerCase() + n[0].slice(1)}`, ['Дальше план', say(s), ...n[1]]], { k: 'plan', w: 3 })); } catch { } }
  if (!out.good.length) out.good.push(Object.assign(S('Это спокойный ход: он ничего не отдаёт сопернику.'), { k: 'calm', w: 1 }));
  if (!out.bad.length) out.bad = [...outcome(before, pv, after, rpv).slice(0, 1)];
  if (!out.bad.length && out.reply.length < 2) out.bad.push(Object.assign(S('Ход упускает более важное дело, оно показано ниже.'), { k: 'miss', w: 1 }));
  return out;
}
export function marksOf(L, u) { // что показать на доске к этим фразам: стрелки и выделенные поля
  const to = u.slice(2, 4), lines = new Set(), marks = new Set();
  for (const y of L) { const p = y[1], s = p.at(-1); if (y.sq) y.sq.forEach(q => lines.add(to + q)); else if (y.k === 'open') lines.add(p[1].slice(-2) + p[3]); else if (!/^[a-h][1-8]$/.test(s) || s === to) continue; else if (['hit', 'kick', 'pin', 'press', 'break', 'forkcheck', 'guard', 'cover'].includes(y.k)) (y.k === 'guard' ? marks : lines).add(y.k === 'guard' ? s : to + s); else if (['prep', 'hold'].includes(y.k)) marks.add(s); }
  return { lines: [...lines], marks: [...marks] };
}
export const lineIdea = (fen, u, next, me, back) => ideas(fen, u, { me, next, back })[0]?.[0] || ''; // подпись к ходу при показе варианта
export function ideaPhrases() { // постоянные части для записи голоса; ходы и поля записаны отдельно
  const some = ['p', 'n', 'b', 'r', 'q'], out = ['Ставит мат.', 'Прячет короля и вводит в игру ладью.', 'Меняет пешки и вскрывает линию.', 'Проводит пешку в ферзи.', 'Даёт шах.', 'Уводит короля из-под боя.', 'Нападает сразу на две фигуры.', 'После него', 'давит на', 'Подрывает центр, бьёт по пешке', 'Чтобы вскрыть линию, цепляет пешку', 'Пешка идёт в атаку на короля соперника.', 'Пешка идёт в атаку на твоего короля.', 'Занимает центр пешкой.', 'Двигает проходную пешку к превращению.', 'Занимает ладьёй открытую линию.', 'Ставит ладью на полуоткрытую линию.', 'Ладья врывается на вторую от края линию соперника и бьёт пешки сбоку.', 'Ставит коня на прочное поле, откуда пешкой его не прогнать.', 'Нацеливает фигуру на короля соперника.', 'Нацеливает фигуру на твоего короля.', 'Подводит короля к центру, ведь в эндшпиле он сильная фигура.', 'Усиливает давление на', 'Готовит рокировку.', 'Готовит ход', 'Освобождает место для хода', 'Ход не замечает угрозу: под боем', 'Без защиты остаётся', 'Ослабляет пешечное прикрытие своего короля.', 'Король выходит из укрытия, пока на доске много фигур.', 'Король теряет право на рокировку.', 'Пешки сдваиваются, и их труднее защищать.', 'Пешка остаётся без поддержки соседей.', 'Конь уходит на край доски, там у него мало ходов.', 'Перекрывает дорогу своей фигуре:', 'Ферзь ходит рано, а лёгкие фигуры ещё не вышли в игру.', 'Одна и та же фигура ходит повторно, а другие ещё не вышли в игру.', 'Ход крайней пешкой ничему не угрожает и тратит время.', 'Брать нужно было другой фигурой.', 'В итоге твой король остаётся с открытыми линиями рядом.', 'В итоге соперник получает проходную пешку.', 'Правильный ход давал тебе проходную пешку.', 'В итоге у соперника остаётся пара слонов, а она сильна в открытой позиции.', 'В итоге у тебя остаются сдвоенные пешки.', 'В итоге фигуры соперника стоят заметно активнее твоих.', 'Соперник отвечает', 'Не даёт сопернику сыграть', 'Держит под контролем поле', 'Ход отпускает поле', 'Дальше план', 'Это спокойный ход: он ничего не отдаёт сопернику.', 'Берёт в ответ.', 'Открывает дорогу слону.', 'Захватывает пространство на ферзевом фланге.', 'Захватывает пространство на королевском фланге.', 'Ладья поддерживает пешку', 'Ставит ферзя и слона на одну диагональ.', 'Ставит ферзя и ладью на одну линию.', 'Уводит короля с опасной линии.', 'Ставит короля на более надёжное место.', 'Соперник берёт в ответ', 'Размен здесь выгоден сопернику.', 'Уводит короля от шаха.', 'Закрывает короля от шаха.', ...[...F].flatMap(f => [sayMove(f + '8Ф'), sayMove(f + '1Ф')]), 'Ход упускает более важное дело, оно показано ниже.', 'Чем плох ход', 'Идея хода'];
  for (const a of some) { for (const t of ['Забирает', 'Бьёт', 'Прогоняет', 'Нападает на', 'Защищает', 'Ход не забирает', 'Связывает', 'Дополнительно защищает', 'Даёт шах и одновременно нападает на']) out.push(`${t} ${ACC[a]}`); out.push(`Забирает ${ACC[a]}.`, `Вводит в игру ${ACC[a]}.`, `Уводит ${ACC[a]} из-под боя.`, `${NOM[a][0].toUpperCase() + NOM[a].slice(1)} встаёт под удар на`); for (const b of some) if (Math.abs(VAL[a] - VAL[b]) < 1) out.push(`Меняет ${ACC[a]} на ${ACC[b]}.`); }
  for (const x of ['Слон', 'Ладья', 'Конь']) out.push(`${x} встаёт пассивно: свободных ходов почти не остаётся.`); for (const s of [...F].flatMap(f => [f + 1, f + 8])) out.push(s); return out;
}
