// Разбор партии движком: оценка каждого хода, вид ошибки и объяснение, что случилось.
import { Chess } from '../vendor/chess.js';
import { ru } from './ui.js';
import { P, HEAD, STORY, amount, sayMove } from './phrases.js';
export const VER = 1;
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, BIG = 30000;
export const win = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp)))) - 1); // шансы на победу, %
const mateN = cp => Math.max(1, BIG - Math.abs(cp)), isMate = cp => Math.abs(cp) > 29000;
const mv = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
export function replay(m) { const c = new Chess(), out = []; for (const s of m.split(' ')) { try { out.push(c.move(s)); } catch { break; } } return out; }
export const phaseOf = fen => { const b = fen.split(' ')[0], big = b.replace(/[^nbrqNBRQ]/g, '').length, r = b.split('/'); return big <= 6 ? 2 : big <= 10 || r[0].replace(/[^nbrqk]/g, '').length < 4 || r[7].replace(/[^NBRQK]/g, '').length < 4 ? 1 : 0; }; // 0 дебют, 1 середина, 2 эндшпиль

// Все позиции партии: быстрый проход, затем глубже там, где оценка скачет. step(готово, всего, E)
export async function analyse(g, team, { step, alive = () => true } = {}) {
  const ms = replay(g.m), F = [new Chess().fen(), ...ms.map(m => m.after)], n = F.length, E = Array(n).fill(null); let done = 0, total = n;
  const one = async (e, i, go) => { const c = new Chess(F[i]); if (c.isCheckmate()) { E[i] = [-BIG, '', '', null]; return; } if (c.isStalemate() || c.isInsufficientMaterial()) { E[i] = [0, '', '', null]; return; }
    for (;;) { if (!alive()) throw new Error('стоп'); const r = await e.think(F[i], { go, pv: 2, low: true }); if (r.cut && alive()) { await new Promise(x => setTimeout(x, 60)); continue; } const [a, b] = r.lines; if (a) E[i] = [a.cp, a.pv[0], a.pv.slice(0, 10).join(' '), b ? b.cp : null]; else throw new Error('нет оценки'); return; } };
  const pass = async (ids, go) => { let k = 0; await Promise.all(team.map(async e => { while (k < ids.length) { const i = ids[k++]; await one(e, i, go); if (!alive()) throw new Error('стоп'); step?.(++done, total, E); } })); };
  await pass(F.map((_, i) => n - 1 - i), 'depth 12 movetime 400');
  const deep = new Set(); for (let i = 0; i < n - 1; i++) if (win(E[i][0]) - (100 - win(E[i + 1][0])) >= 4 && E[i][1]) { deep.add(i); if (E[i + 1][1]) deep.add(i + 1); } // спорные места проверяем глубже
  total += deep.size; await pass([...deep].sort((a, b) => b - a), 'depth 16 movetime 600');
  return E;
}

const bal = (c, me) => { let s = 0; for (const r of c.board()) for (const x of r) if (x) s += (x.color === me ? 1 : -1) * VAL[x.type]; return s; };
export function gain(fen, pv) { // что получает ходящий по главному варианту: n в итоге, f сразу после первого размена, caps: что взято
  const c = new Chess(fen), me = c.turn(), b0 = bal(c, me), caps = new Set(), lost = new Set(); let last = b0, first = null; const L = pv.split(' ').filter(Boolean);
  for (let i = 0; i < L.length; i++) { let m; try { m = c.move(mv(L[i])); } catch { break; } if (m.captured) (i % 2 ? lost : caps).add(m.captured); const next = L[i + 1]; if (!(next && c.get(next.slice(2, 4)))) { last = bal(c, me); first ??= last; } }
  return { n: last - b0, f: (first ?? last) - b0, caps, lost };
}
const undef = (c, sq, col) => !c.attackers(sq, col).length;
function forks(fen, u) { // ход создаёт двойной удар?
  const c = new Chess(fen); let m; try { m = c.move(mv(u)); } catch { return null; } if (m.piece === 'k') return null; const foe = m.color === 'w' ? 'b' : 'w'; let n = 0;
  for (const r of c.board()) for (const x of r) if (x && x.color === foe && c.attackers(x.square, m.color).includes(m.to) && (x.type === 'k' || VAL[x.type] > VAL[m.piece] || (x.type !== 'p' && undef(c, x.square, foe)))) n++;
  return n > 1 && (undef(c, m.to, foe) || VAL[m.piece] < 3 || c.isCheck()) ? m.piece : null;
}
export const TAGS = { mate: 'Пропущенный мат', hang: 'Фигура под боем', take: 'Невыгодное взятие', fork: 'Двойной удар', tactic: 'Тактика в несколько ходов', missMate: 'Упущенный мат', missWin: 'Упущенный выигрыш материала', slow: 'Позиционная ошибка' };

// Ходы с оценками: [{i, m, k, loss, acc, w, cp, best, spent, left, phase, own}] w — шансы ученика после хода
export function judge(g, E, bookPly = 0) {
  const ms = replay(g.m), out = [];
  ms.forEach((m, i) => {
    const b = E[i], a = E[i + 1]; if (!b || !a) { out.push({ i, m, k: '', w: null, own: m.color === g.me }); return; }
    const wb = win(b[0]), wa = 100 - win(a[0]), u = m.from + m.to + (m.promotion || ''), top = b[1] === u, loss = top ? 0 : Math.max(0, wb - wa), own = m.color === g.me, second = b[3] === null ? null : win(b[3]), prev = ms[i - 1];
    const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-.04354 * loss) - 3.1669)), again = prev?.captured && prev.to === m.to;
    const k = loss >= 15 ? 'blun' : loss >= 10 ? 'mist' : loss >= 5 ? 'inacc' : i < bookPly ? 'book' : top && second !== null && wb - second >= 12 && wb > 35 && !again ? 'only' : top ? 'best' : 'good';
    const ck = g.ck, inc = g.inc, left = ck?.[i], before = i < 2 ? g.base : ck?.[i - 2], spent = ck && i > 1 ? Math.max(0, Math.round((before + inc - left) * 10) / 10) : null;
    out.push({ i, m, k, loss, acc, own, cp0: b[0], w: own ? wa : 100 - wa, cp: (own ? -1 : 1) * a[0], best: b[1], pv: b[2], reply: a[1], rpv: a[2], spent, left, phase: phaseOf(m.before) });
  }); return out;
}
export function accuracy(J, own) { // общая точность, как на Lichess: взвешенное и гармоническое среднее
  const L = J.filter(x => x.k), W = [50, ...L.map(x => x.w)], size = Math.max(2, Math.min(8, Math.round(L.length / 10))); let sw = 0, s = 0, h = 0, n = 0;
  L.forEach((x, i) => { if (x.own !== own) return; const f = W.slice(Math.max(0, Math.min(i + 1 - (size >> 1), W.length - size)), Math.max(0, Math.min(i + 1 - (size >> 1), W.length - size)) + size), av = f.reduce((a, b) => a + b, 0) / f.length, sd = Math.max(.5, Math.min(12, Math.sqrt(f.reduce((a, b) => a + (b - av) ** 2, 0) / f.length))); sw += sd; s += sd * x.acc; h += 1 / Math.max(1, x.acc); n++; });
  return n ? Math.round((s / sw + n / h) / 2 * 10) / 10 : null;
}
export function explain(g, x, prev) { // {tag, say: [[текст, [части]]], reply}
  const { m } = x, say = [], bad = 'blun mist inacc'.includes(x.k), sanAt = (fen, u) => { try { return ru(new Chess(fen).move(mv(u)).san); } catch { return ''; } }, t = s => [s, [sayMove(s)]]; if (!x.k) return { tag: '', say };
  const add = p => say.push(p), mvp = (p, s) => s && add([p(s)[0], [p(s)[1][0], sayMove(s)]]); let tag = '';
  if (bad) {
    const c = new Chess(m.after), r = x.reply, foe = m.color === 'w' ? 'b' : 'w', cap = r && c.get(r.slice(2, 4)), g1 = r ? gain(m.after, x.rpv) : { n: 0, f: 0 }, g0 = x.best ? gain(m.before, x.pv) : { n: 0 }, taken = m.captured ? VAL[m.captured] : 0, hurt = g1.n - taken, me = x.own;
    const cpA = me ? x.cp : -x.cp, fk = r && g1.n >= 2 ? forks(m.after, r) : null, b0 = x.cp0; // cpA, b0: для сделавшего ход
    if (isMate(cpA) && cpA < 0) { tag = 'mate'; add(mateN(cpA) > 5 ? (me ? P.attack() : P.attackYou()) : me ? P.mateIn(mateN(cpA)) : P.mateYou(mateN(cpA))); }
    else if (isMate(b0) && b0 > 0 && mateN(b0) < 6) { tag = 'missMate'; if (me) add(P.missMate(mateN(b0))); else add(P.opSlow()); }
    else if (cap && g1.f - taken >= 1 && hurt >= 1 && !(fk && cap.type === 'p')) { if (m.captured && r.slice(2, 4) === m.to) { tag = 'take'; add(me ? P.badTake(cap.type) : P.opHang(cap.type)); } else { tag = 'hang'; add(me ? (r.slice(2, 4) === m.to ? P.hangMoved : P.hangLeft)(cap.type) : P.opHang(cap.type)); } }
    else if (fk) { tag = 'fork'; add((me ? P.fork : P.yourFork)(fk)); if (hurt >= 1) add((me ? P.lose : P.win)(amount(hurt, g1))); }
    else if (hurt >= 1) { tag = 'tactic'; add((me ? P.lose : P.win)(amount(hurt, g1))); }
    else if (taken && g1.n - g1.f >= 2) { tag = 'tactic'; add((me ? P.lose : P.win)(amount(g1.n - g1.f, g1))); }
    else if (g0.n > taken && g0.n - Math.max(0, taken - g1.n) >= 1) { tag = 'missWin'; add(me ? P.missWin(amount(g0.n - Math.max(0, taken - g1.n), g0)) : P.opSlow()); }
    else { tag = 'slow'; add(me ? P.slow() : P.opSlow()); }
    if (me) { const w0 = win(b0), w1 = win(cpA); if (w0 >= 75 && w1 < 40) add(P.wonLost()); else if (w0 >= 80 && w1 < 65) add(P.wonEven()); else if (w0 > 40 && w0 < 65 && w1 < 22) add(P.evenLost()); }
    if (me) { mvp(P.was, sanAt(m.before, x.best)); if (tag !== 'missMate' && tag !== 'missWin' && r) mvp(P.reply, sanAt(m.after, r)); if (g.base && x.spent !== null && x.spent < 2 && g.base >= 180 && x.left > g.base * .15 && x.k !== 'inacc') add(P.quick()); else if (g.base && x.left !== undefined && x.left < Math.max(10, g.base * .08)) add(P.zeit()); }
    else if (r) mvp(P.yours, sanAt(m.after, r));
  } else if (x.own) { const slip = prev && !prev.own && (prev.k === 'blun' || prev.k === 'mist'); if (slip && prev.w - x.w < 5) add(P.punished()); if (x.k === 'only') add(P.only()); if (x.k === 'book') add(P.book()); }
  return { tag, say, head: HEAD[x.k] };
}
export function story(g, J) { // чем запомнилась партия: {head, text, at}
  const L = J.filter(x => x.k), w = L.map(x => x.w), hi = Math.max(50, ...w.slice(0, -1)), lo = Math.min(50, ...w.slice(0, -1)), worst = own => L.filter(x => x.own === own).sort((a, b) => b.loss - a.loss)[0], mine = worst(true), his = worst(false), end = w.at(-1) ?? 50; let k, at = null;
  if (g.res === 1) { k = L.length < 24 && lo > 35 ? 'clean' : lo < 20 ? 'comeback' : lo < 38 ? 'fight' : 'clean'; at = his; }
  else if (g.res === 0) { k = hi > 80 ? 'thrown' : g.why === 'timeout' && end > 35 ? 'flagUp' : mine && mine.loss >= 25 ? (win(mine.cp0) >= 35 ? 'collapse' : 'slide') : 'outplayed'; at = mine; }
  else { k = hi > 82 ? 'drawMiss' : lo < 18 ? 'drawSaved' : 'drawOk'; at = k === 'drawMiss' ? mine : his; }
  return { k, head: STORY[k], text: STORY[k + 'T'], at: at && at.loss >= 10 ? at.i : null };
}
export function summary(g, E, bookPly) { // короткая запись для профиля и тренировки
  const J = judge(g, E, bookPly), side = own => { const L = J.filter(x => x.own === own && x.k), cnt = k => L.filter(x => x.k === k).length, ph = [0, 1, 2].map(p => { const q = L.filter(x => x.phase === p); return [q.length, q.reduce((a, x) => a + x.acc, 0), q.filter(x => x.k === 'blun' || x.k === 'mist').length]; }); return { acc: accuracy(J, own), n: L.length, blun: cnt('blun'), mist: cnt('mist'), inacc: cnt('inacc'), only: cnt('only'), top: L.filter(x => 'best only book'.includes(x.k)).length, ph }; };
  const miss = [], tags = [{}, {}]; J.forEach((x, i) => { if (x.k !== 'blun' && x.k !== 'mist') return; const e = explain(g, x, J[i - 1]); const t = tags[x.own ? 0 : 1]; t[e.tag] = (t[e.tag] || 0) + 1; if (x.own && x.best && !(x.w > 90) && !(win(x.cp0) < 8)) miss.push({ i, k: x.k, loss: Math.round(x.loss), tag: e.tag, san: x.m.san, best: new Chess(x.m.before).move(mv(x.best)).san, fen: x.m.before, say: e.say, spent: x.spent, low: !!g.base && x.left < Math.max(10, g.base * .1), ph: x.phase }); });
  const w = J.filter(x => x.k).map(x => x.w), s = story(g, J); return { me: side(true), op: side(false), miss, tags, hi: Math.max(...w.slice(0, -1), 50), lo: Math.min(...w.slice(0, -1), 50), story: s.k, w: w.map(x => Math.round(x)) };
}
