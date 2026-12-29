// Тест «Как ответишь?»: соперник делает ход, ты отвечаешь. Другой хороший ход тоже засчитывается.
import { $, $$, esc, rich, icon, ru, plural, sound, ownError } from './ui.js';
import { Board, Chess, arrows, pvText } from './board.js';
import { S, quizDone, day } from './store.js';
import { book, pos, compare, bad, words } from './analyse.js';
import { evalText } from './ui.js';
import { explore } from './explore.js';
import { coach, autoRead } from './coach.js';
import { stop } from './engine.js';
import { sayMove } from './phrases.js';
import { st, keep } from './nav.js';
import { loadAlts, altAt } from './alts.js';

const note = x => x.n ? `<p${x.v ? ` data-v="${esc(x.v.join('|'))}"` : ''}>${rich(x.n)}</p>${x.more ? note(x.more) : ''}` : '';
import { dailyList, saveDaily } from './daily.js';
const SIZE = 10, any = a => a[Math.random() * a.length | 0];
function questions(d) { // все позиции, где ходит ученик, без повторов
  if (d.questions) return d.questions;
  const Q = new Map(), me = d.side[0], B = book(d);
  for (const l of d.lines) {
    if (ownError(d, l) >= 0) continue; const c = new Chess(l.fen || undefined); let prev = null;
    l.moves.forEach((m, i) => { const at = c.fen(), k = pos(at); if (c.turn() === me && (!d.eco || i > 3) && !/^\?/.test(m.q || '') && !Q.has(k)) Q.set(k, { d, fen: at, me, prev, line: l, key: d.id + '|' + k }); const v = c.move(m.m); prev = { ...v, q: m.q, n: m.n }; });
  }
  for (const q of Q.values()) q.ok = new Map([...B.get(pos(q.fen))].filter(([, x]) => !/^\?/.test(x.q || '')));
  for (const m of d.mistakes || []) if (!Q.has(pos(m.fen))) Q.set(pos(m.fen), { d, fen: m.fen, me: new Chess(m.fen).turn(), key: d.id + '|' + pos(m.fen), ok: new Map([[m.good, { n: m.text, lines: [] }]]), trap: m.bad });
  return [...Q.values()].filter(q => q.ok.size);
}
export function quiz(view, ds, back, daily = false) {
  let pool = ds.flatMap(questions); const w = q => { const s = S.quiz[q.key]; if (q.was && s?.last && s.due > day()) return Math.random() * .1; return Math.random() * (!s ? 2 : s.last ? .6 : 4); };
  const batch = daily && dailyList(pool), session = batch?.session;
  const list = batch ? batch.list : pool.map(q => [w(q), q]).sort((a, b) => b[0] - a[0]).slice(0, SIZE).map(x => x[1]); if (!list.length) throw new Error('нет вопросов');
  let i = session?.at || 0, right = session?.right || 0, miss = [], dead = false, req = 0, timer, off = null, done = false, helped = false;
  view.innerHTML = `<div class="lesson play"><header class="top"><a class="ic" href="#${back}" aria-label="Назад">${icon('back')}</a><h1><small id="qn"></small>${daily ? '5 минут в день' : 'Как ответишь?'}</h1><button class="ic" id="flip" aria-label="Перевернуть доску">${icon('flip')}</button></header>
  <div class="stage"><div class="board" id="b" role="img"></div></div><div class="side"><span class="bar qb"><i></i></span><div class="talk" id="talk" aria-live="polite"></div><div class="ctl" id="ctl"></div></div></div>`;
  const board = new Board($('#b', view), { side: list[0].me === 'w' ? 'white' : 'black' }), talk = $('#talk', view), ctl = $('#ctl', view); $('#flip', view).onclick = () => board.flip(); const snd = k => sound(k, S.set.sound);
  const say = (mood, html) => { talk.innerHTML = coach(mood) + html; talk.scrollTop = 0; autoRead(talk); };
  const qmove = q => { const c = new Chess(q.prev.before); return c.moveNumber() + (q.prev.color === 'w' ? '.' : '...') + ru(q.prev.san); };
  function ask() {
    req++; off?.(); off = null; clearTimeout(timer); done = helped = false; const q = list[i]; ctl.hidden = false; $('#qn', view).textContent = `Вопрос ${i + 1} из ${list.length}. ${ds.length > 1 ? q.d.name : ds[0].name}`; $('.qb i', view).style.width = i / list.length * 100 + '%';
    board.side = q.me === 'w' ? 'white' : 'black'; board.onMove = answer; board.onCancel = () => show(q);
    if (q.prev) { board.show({ fen: q.prev.before }); timer = setTimeout(() => { snd(q.prev.captured ? 'capture' : 'move'); show(q); }, 550); } else show(q);
    say('think', `<h2>${q.prev ? `Соперник сыграл ${qmove(q)}` : `Ход ${q.me === 'w' ? 'белых' : 'чёрных'}`}</h2>${q.was ? `<p data-v="В партии было|${esc(sayMove(ru(q.was)))}|Найди ход сильнее.">В партии с ${esc(q.game.who)} было ${ru(q.was)}. Найди ход сильнее.</p>` : '<p>Что ответишь? Сходи на доске.</p>'}`);
    ctl.innerHTML = `<button class="btn line" data-c="opts">${icon('hint')}Дать варианты</button><button class="btn line" data-c="skip">Не знаю</button>`;
  }
  const show = (q, x = {}) => board.show({ fen: q.fen, last: q.prev && [q.prev.from, q.prev.to], play: !done, ...x });
  function options() { // правильный ход и правдоподобные другие
    const q = list[i], c = new Chess(q.fen), good = any([...q.ok.keys()]), legal = c.moves(), seen = new Set(pool.flatMap(x => [...x.ok.keys()])), oth = legal.filter(m => !q.ok.has(m)); const pick = [q.trap, ...oth.filter(m => seen.has(m)).sort(() => Math.random() - .5), ...oth.sort(() => Math.random() - .5)].filter((m, k, a) => m && a.indexOf(m) === k).slice(0, 3);
    helped = true; const all = [good, ...pick].sort(() => Math.random() - .5); $('.opts', talk)?.remove(); talk.insertAdjacentHTML('beforeend', `<div class="opts" data-mute>${all.map(m => `<button data-o="${esc(m)}">${ru(m)}</button>`).join('')}</div>`); $('[data-c=opts]', ctl).disabled = true;
  }
  async function answer(m) {
    if (done) return; clearTimeout(timer); const q = list[i], known = q.ok.get(m.san), my = ++req; done = true;
    if (known) return result(q, m, true, `${known.n ? note(known) : `<p>${helped || q.was ? 'Верно.' : 'Именно так и играют в этом варианте.'}</p>`}`);
    board.show({ fen: m.after, last: [m.from, m.to] }); say('think', `<h2>${ru(m.san)}</h2><p>Проверяю, чем ответит соперник…</p>`); ctl.innerHTML = '';
    const ax = altAt(await loadAlts(q.d), q.fen, m.san); if (my !== req || dead) return;
    let r = null; try { r = await compare(q.fen, m.san, () => my === req && !dead); } catch { } if (my !== req || dead) return;
    const [g, x] = [...q.ok][0], ok = !!r && !bad(r) && r.loss < (r.exact ? 1e9 : 45), ans = r?.reply.length ? ` Ответ соперника: ${pvText(m.after, r.reply, 3)}.` : '';
    result(q, m, ok, ok ? `<p>Тоже хороший ход: ${r.exact ? 'результат сохранён' : `оценка ${evalText(r.now)}`}. ${q.was ? 'Движок предпочитает' : 'В тренажёре мы играем'} ${ru(g)}.</p>${note(x)}` : `${ax ? `<p>${rich(ax.text)}</p>` : ''}<p>${r ? (r.exact ? `После него: ${words(r.now, true).toLowerCase()}.` : `Оценка для тебя: ${evalText(r.now)}, а могла быть ${evalText(r.best)}.`) + ans : q.was ? 'Есть ход сильнее.' : 'В варианте играют иначе.'}</p><h3>Верно: ${ru(g)}</h3>${note(x)}`, g);
  }
  function result(q, m, ok, html, g) {
    if (ok && !(daily && helped)) right++; else miss.push(q);
    if (daily) saveDaily({ ...session, at: i + 1, right });
    quizDone(q.key, ok && !helped); snd(ok ? 'good' : 'bad'); say(ok ? 'happy' : 'oops', `<h2 class="${ok ? 'okh' : 'badh'}">${ok ? icon('check') : ''}${m ? ru(m.san) : 'Запоминай'}${ok ? '' : m ? ': есть ход лучше' : ''}</h2>${html}`);
    if (ok) board.show({ fen: m.after, last: [m.from, m.to] }); else { const v = new Chess(q.fen).move(g); show(q, { shapes: arrows([v.from + v.to]), bad: null }); }
    ctl.innerHTML = `<button class="btn" data-c="next">${i + 1 < list.length ? 'Дальше' : 'Итог'}</button><button class="btn line" data-c="xp">${icon('branch')}Разобрать</button>${q.game && back !== 'm-' + q.game.id ? `<a class="ic" href="#m-${q.game.id}" aria-label="Открыть партию">${icon('games')}</a>` : ''}`;
  }
  function total() {
    $('.qb i', view).style.width = '100%'; $('#qn', view).textContent = daily ? 'Тренировка дня' : ds.length > 1 ? 'Весь репертуар' : ds[0].name; const all = right === list.length, lines = [...new Map(miss.filter(q => q.line).map(q => [q.line.id, q])).values()]; snd(right * 2 >= list.length ? 'good' : 'bad');
    say(right * 10 >= list.length * 7 ? 'happy' : '', `<h2>${daily ? 'Без подсказки' : 'Верно'} ${right} из ${list.length}</h2><p>${daily ? (all ? 'Все пять позиций решены самостоятельно.' : 'Позиции с ошибками и подсказками вернутся на повторение.') : all ? (ds[0].own ? 'Чисто. Эти ошибки уже исправлены.' : 'Чисто. Можно брать следующий дебют.') : right * 10 >= list.length * 7 ? 'Хороший результат. Ошибки вернутся в следующих тестах.' : 'Есть над чем поработать. Эти позиции я спрошу ещё раз.'}</p>${lines.length ? `<h3>Повтори варианты</h3><div class="lines" data-mute>${lines.map(q => `<a href="#l-${q.d.id}--${q.line.id}"><b>${esc(q.line.name)}</b>${q.prev ? `<small>Ошибка после ${qmove(q)}</small>` : ''}</a>`).join('')}</div>` : ''}`);
    if (daily) { ctl.innerHTML = '<a class="btn" href="#today">К плану дня</a>'; return; }
    ctl.innerHTML = `<button class="btn" data-c="again">Ещё ${SIZE} ${plural(SIZE, 'вопрос', 'вопроса', 'вопросов')}</button><a class="btn line" href="#${back}">Закончить</a>`;
  }
  talk.addEventListener('click', e => { const o = e.target.closest('[data-o]')?.dataset.o; if (o && !done) answer(new Chess(list[i].fen).move(o)); });
  ctl.onclick = e => { const c = e.target.closest('[data-c]')?.dataset.c; if (!c) return; const q = list[i]; ({
    opts: options, skip: () => { if (done) return; clearTimeout(timer); done = true; req++; const [g, x] = [...q.ok][0]; result(q, null, false, `<h3>Верно: ${ru(g)}</h3>${note(x)}`, g); },
    next: () => { i++; if (i < list.length) ask(); else { req++; total(); } }, again: () => quizRestart(),
    xp: () => { ctl.hidden = true; const box = document.createElement('div'); talk.hidden = true; talk.after(box); const x = explore(box, board, { fen: q.fen, me: q.me, data: q.d, title: 'Разбор вопроса', back: 'К вопросу', onExit: () => { off = null; box.remove(); talk.hidden = ctl.hidden = false; board.onMove = answer; show(q); } }); off = () => { x(); box.remove(); talk.hidden = false; }; }
  })[c]?.(); };
  let inner = null; const quizRestart = () => { clean(); inner = quiz(view, ds, back); }; const clean = () => { if (dead) return; dead = true; req++; clearTimeout(timer); off?.(); stop(); board.destroy(); };
  if (st().xp) keep({ xp: undefined }); if (i === list.length) { board.show({ fen: list.at(-1).fen }); total(); } else ask(); return () => { clean(); inner?.(); };
}
