// Профиль игрока: чистые расчёты по партиям и готовым разборам. Сравниваем с соперниками и с ожиданием по рейтингу.
import { name } from './games.js';
import { TAGS } from './review.js';
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, pc = x => Math.round(x * 100);
export function score(L) { // результат против ожидаемого по разнице рейтингов
  const n = L.length, w = L.filter(g => g.res === 1).length, l = L.filter(g => g.res === 0).length, s = n ? (w + (n - w - l) / 2) / n : 0, e = n ? avg(L.map(g => 1 / (1 + 10 ** ((g.op - g.my) / 400)))) : 0; return { n, w, d: n - w - l, l, s, e, diff: s - e, z: n ? (s - e) / (.48 / Math.sqrt(n)) : 0 };
}
const group = (L, f) => { const m = new Map(); for (const x of L) { const k = f(x); if (k === null) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };
export function openings(L) { return [...group(L, g => name(g).name)].map(([n, gs]) => ({ name: n, gs, ref: name(gs[0]), ...score(gs) })).sort((a, b) => b.n - a.n); }
export function clocks(L) { // часы после 20-го хода и время на первые десять ходов
  const me = [], op = [], T = L.filter(g => g.ck && g.base >= 60 && g.ck.length > 39); for (const g of T) { const a = g.me === 'w' ? 38 : 39, b = 77 - a; me.push(g.ck[a] / g.base); op.push(g.ck[b] / g.base); } return { n: T.length, me: avg(me), op: avg(op) };
}
export function tilt(L) { // следующая партия сразу после поражения и после победы
  const T = L.filter(g => g.cls !== 'daily' && g.start).sort((a, b) => a.start - b.start), after = { 0: [], 1: [] }; for (let i = 1; i < T.length; i++) if (T[i].start - T[i - 1].end < 1200 && T[i].start >= T[i - 1].end - 5 && T[i - 1].res !== .5) after[T[i - 1].res].push(T[i]); return { loss: score(after[0]), win: score(after[1]) };
}
const PART = ['Ночью', 'Утром', 'Днём', 'Вечером'];
export const dayparts = L => [...group(L.filter(g => g.cls !== 'daily' && g.start), g => new Date(g.start * 1000).getHours() / 6 | 0)].map(([k, gs]) => ({ k, name: PART[k], ...score(gs) })).sort((a, b) => (a.k || 4) - (b.k || 4));
export function repertoire(L, T) { // где заканчиваются варианты тренажёра
  const K = L.map(g => ({ g, t: T.get(g.id) })).filter(x => x.t), mine = K.filter(x => x.t.by === 'me' && !x.t.end), spots = [...group(mine, x => x.t.o + '|' + x.t.ply + '|' + x.g.m.split(' ').slice(0, x.t.ply).join(' '))].map(([, v]) => ({ t: v[0].t, g: v[0].g, n: v.length, played: [...group(v, x => x.g.m.split(' ')[x.t.ply])].sort((a, b) => b[1].length - a[1].length)[0][0], ...(({ s, e }) => ({ s, e }))(score(v.map(x => x.g))) })).sort((a, b) => b.n - a.n);
  return { n: K.length, mine: mine.length, depth: avg(K.map(x => (x.t.ply >> 1) + 1)), all: spots, spots: spots.filter(x => x.n > 1).slice(0, 5), slips: K.filter(x => x.t.bad) };
}
export function deep(L, A) { // сводка по разобранным партиям
  const D = L.map(g => ({ g, s: A.get(g.id)?.s })).filter(x => x.s); if (!D.length) return null; const side = k => { const m = D.reduce((a, x) => a + x.s[k].n, 0), sum = f => D.reduce((a, x) => a + f(x.s[k]), 0); return { acc: avg(D.map(x => x.s[k].acc).filter(x => x !== null)), moves: m, blun: sum(s => s.blun) / D.length, mist: sum(s => s.mist) / D.length, inacc: sum(s => s.inacc) / D.length, only: sum(s => s.only), ph: [0, 1, 2].map(p => { const n = sum(s => s.ph[p][0]); return { n, acc: n ? sum(s => s.ph[p][1]) / n : null, bad: n ? sum(s => s.ph[p][2]) / n * 40 : null }; }) }; };
  const tags = Object.keys(TAGS).map(t => ({ t, name: TAGS[t], me: D.reduce((a, x) => a + (x.s.tags[0][t] || 0), 0), op: D.reduce((a, x) => a + (x.s.tags[1][t] || 0), 0) })).filter(x => x.me + x.op).sort((a, b) => b.me - a.me);
  const up = D.filter(x => x.s.hi >= 85), down = D.filter(x => x.s.lo <= 15), miss = D.flatMap(x => x.s.miss.map(m => ({ ...m, g: x.g })));
  return { n: D.length, me: side('me'), op: side('op'), tags, miss, conv: { n: up.length, won: up.filter(x => x.g.res === 1).length }, save: { n: down.length, held: down.filter(x => x.g.res > 0).length }, quick: miss.filter(m => m.spent !== null && m.spent < 3 && !m.low).length, low: miss.filter(m => m.low).length, timed: miss.filter(m => m.spent !== null).length };
}
const f1 = x => x.toFixed(1).replace('.', ',');
export function insights(L, A, T) { // сильные и слабые стороны: {good, title, text, w, act:[адрес, подпись]}
  const out = [], put = (good, w, title, text, act) => out.push({ good, w, title, text, act }), vs = s => `${pc(s.s)}% очков при ожидаемых ${pc(s.e)}%`;
  const col = ['w', 'b'].map(c => score(L.filter(g => g.me === c))); ['белыми', 'чёрными'].forEach((n, i) => { const s = col[i]; if (s.n >= 15 && Math.abs(s.z) > 1.4 && Math.abs(s.diff) > .05) put(s.diff > 0, Math.abs(s.z), s.diff > 0 ? `Сильная игра ${n}` : `Трудно ${n}`, `${vs(s)}, партий: ${s.n}.`, s.diff > 0 ? null : ['openings', 'Подобрать дебют']); });
  for (const c of ['w', 'b']) for (const o of openings(L.filter(g => g.me === c))) if (o.n >= 7 && ((Math.abs(o.z) > 1.2 && Math.abs(o.diff) > .08) || (Math.abs(o.z) > 1.5 && Math.abs(o.diff) > .03))) { const id = c === 'w' ? o.ref.white : o.ref.black; put(o.diff > 0, Math.abs(o.z) + .2, o.name + (c === 'w' ? ', белыми' : ', чёрными'), `${vs(o)}, партий: ${o.n}.`, o.diff < 0 && id ? ['o-' + id, 'Учить этот дебют'] : null); }
  const lost = L.filter(g => g.res === 0 && g.cls !== 'daily'), flag = lost.filter(g => g.why === 'timeout').length, fw = L.filter(g => g.res === 1 && g.cls !== 'daily'), fwn = fw.filter(g => g.why === 'timeout').length;
  if (lost.length >= 15) { const a = flag / lost.length, b = fw.length ? fwn / fw.length : 0; if (a > .22 && a > b + .05) put(false, 1.5 + a * 3, 'Поражения по времени', `${pc(a)}% поражений случились из-за времени. Соперники просрочили только в ${pc(b)}% твоих побед.`); else if (b > a + .1) put(true, 1.5 + b, 'Хорошо держишь темп', `По времени проиграно ${pc(a)}% партий, а соперники просрочили в ${pc(b)}% твоих побед.`); }
  const ck = clocks(L); if (ck.n >= 15 && Math.abs(ck.me - ck.op) > .06) put(ck.me > ck.op, 1 + Math.abs(ck.me - ck.op) * 6, ck.me > ck.op ? 'Запас времени к 20-му ходу' : 'Мало времени к 20-му ходу', `Остаётся ${pc(ck.me)}% часов, у соперников ${pc(ck.op)}%.`);
  const ti = tilt(L); if (ti.loss.n >= 12 && ti.win.n >= 12 && ti.loss.diff < ti.win.diff - .1 && ti.loss.z < -1) put(false, Math.abs(ti.loss.z) + .4, 'Реванш сразу после поражения', `В следующей партии только ${pc(ti.loss.s)}% очков, а после победы ${pc(ti.win.s)}%. Сделай перерыв.`);
  for (const d of dayparts(L)) if (d.n >= 15 && d.z < -1.6) put(false, Math.abs(d.z) - .2, `${d.name} результат хуже`, `${vs(d)}, партий: ${d.n}.`);
  const D = deep(L, A); if (D && D.n >= 8) {
    const PH = ['Дебют', 'Середина игры', 'Эндшпиль'], act = [['openings', 'К дебютам'], ['q-my', 'Тест по своим ошибкам'], ['endings', 'К эндшпилям']]; D.me.ph.forEach((p, i) => { const o = D.op.ph[i], d = p.acc - o.acc; if (p.n >= 60 && o.n >= 60 && Math.abs(d) >= 2.5) put(d > 0, 1 + Math.abs(d) / 2.5, `${PH[i]} ${d > 0 ? 'сильнее' : 'слабее'}, чем у соперников`, `Точность ходов ${f1(p.acc)}% против ${f1(o.acc)}%.`, d < 0 ? act[i] : null); });
    const mb = D.me.blun, ob = D.op.blun; if (Math.abs(mb - ob) > .35) put(mb < ob, 1.2 + Math.abs(mb - ob) * 1.5, mb < ob ? 'Зеваешь реже соперников' : 'Зеваешь чаще соперников', `${f1(mb)} зевка за партию, у соперников ${f1(ob)}.`, mb < ob ? null : ['q-my', 'Тест по своим ошибкам']);
    for (const t of D.tags) if (t.me + t.op >= 8 && t.t !== 'slow') { const r = (t.me - t.op) / Math.sqrt(t.me + t.op); if (Math.abs(r) > 1.2) put(r < 0, .8 + Math.abs(r), { mate: ['Пропускаешь маты', 'Редко пропускаешь маты'], hang: ['Оставляешь фигуры под боем', 'Следишь за своими фигурами'], take: ['Невыгодные взятия', 'Хорошо считаешь размены'], fork: ['Пропускаешь двойные удары', 'Замечаешь двойные удары'], tactic: ['Пропускаешь тактику в несколько ходов', 'Хорошо считаешь варианты'], missMate: ['Не замечаешь свой мат', 'Не упускаешь мат'], missWin: ['Не забираешь материал', 'Не упускаешь материал'] }[t.t][r < 0 ? 1 : 0], `${t.me} раз в разобранных партиях, у соперников ${t.op}.`, r > 0 ? ['q-my', 'Тест по своим ошибкам'] : null); }
    if (D.conv.n >= 5) { const c = D.conv.won / D.conv.n; if (c < .72) put(false, 1.4 + (0.72 - c) * 5, 'Упускаешь выигранное', `Из ${D.conv.n} партий с решающим перевесом выиграно ${D.conv.won}.`, ['endings', 'Учиться доводить до победы']); else if (c > .86) put(true, 1 + c, 'Доводишь до победы', `Из ${D.conv.n} партий с решающим перевесом выиграно ${D.conv.won}.`); }
    if (D.save.n >= 5) { const c = D.save.held / D.save.n; if (c > .3) put(true, 1 + c * 2, 'Не сдаёшься', `Из ${D.save.n} проигранных позиций спасено ${D.save.held}.`); }
    if (D.timed >= 10) { if (D.quick / D.timed > .3) put(false, 1.3 + D.quick / D.timed * 2, 'Спешка', `${D.quick} из ${D.timed} ошибок сделаны быстрее чем за 3 секунды, хотя время было.`); if (D.low / D.timed > .3) put(false, 1.2 + D.low / D.timed * 2, 'Ошибки в цейтноте', `${D.low} из ${D.timed} ошибок сделаны, когда времени почти не осталось.`); }
  }
  const rp = repertoire(L, T), sp = rp.all.filter(x => x.n >= 4 && x.s < x.e - .1).sort((a, b) => (b.e - b.s) * Math.sqrt(b.n) - (a.e - a.s) * Math.sqrt(a.n))[0]; if (sp) put(false, 1 + Math.min(1.5, sp.n / 8), 'Одно и то же отступление от теории', `${sp.t.name}, ход ${(sp.t.ply >> 1) + 1}: повторилось ${sp.n} раз, набрано ${pc(sp.s)}% очков.`, [`l-${sp.t.o}--${sp.t.line}`, 'Открыть вариант']);
  out.sort((a, b) => b.w - a.w); return { good: out.filter(x => x.good).slice(0, 5), bad: out.filter(x => !x.good).slice(0, 6), D, rp };
}
