// Страница одной партии: график, ходы с объяснениями, правильный вариант на доске и свободный разбор.
import { $, $$, esc, icon, ru, numbered, evalText, sound } from './ui.js';
import { Board, Chess, arrows, pvText } from './board.js';
import { S } from './store.js';
import { G, open, theoryBook, theory, name } from './games.js';
import { R, onRun, ready, now, bookPly } from './runner.js';
import { replay, judge, explain, story, win } from './review.js';
import { STORY, sayMove, later } from './phrases.js';
import { explore, evalBar } from './explore.js';
import { coach, autoRead } from './coach.js';
import { hush } from './speech.js';
import { gameGraph } from './graph.js';
import { why, ideas, lineIdea } from './ideas.js';
import { load } from './app.js';
import { WHY, CLS, when } from './gamesui.js';

const HINT = /^(Лучше было|Сильнейший ответ|Самое сильное)/, SIGN = { blun: '??', mist: '?', inacc: '?!', only: '!' };
const dec = x => x === null || x === undefined ? '–' : x.toFixed(1).replace('.', ',');
export async function matchPage(view, id, mem) {
  await open(); const g = G.games.find(x => x.id === id);
  if (!g) { view.innerHTML = '<div class="wrap empty"><h1>Партия не найдена</h1><p>Её нет на этом устройстве. Открой раздел «Партии» и загрузи их заново.</p><a class="btn" href="#games">К партиям</a></div>'; return () => { }; }
  const ms = replay(g.m), N = ms.length, start = new Chess().fen(), fens = [start, ...ms.map(m => m.after)]; let T = null, data = null, J = null, X = [], i = -1, mute = false, dead = false, timer = null, off = null, demo = null;
  view.innerHTML = `<div class="lesson play match"><header class="top"><a class="ic" href="#games" aria-label="Назад">${icon('back')}</a><h1><small>${CLS[g.cls]}, ${when(g.end)}. ${g.res === 1 ? 'Победа' : g.res ? 'Ничья' : 'Поражение'}</small>${esc(g.who)} <small class="in">${g.op}</small></h1><button class="ic" id="flip" aria-label="Перевернуть доску">${icon('flip')}</button></header>
  <div class="stage"><div class="board" id="b" role="img"></div></div><div class="side"><div id="gr"></div><div class="strip mv" id="strip"></div><div class="talk" id="talk" aria-live="polite"></div><div class="ctl" id="ctl"></div></div></div>`;
  const board = new Board($('#b', view), { side: g.me === 'w' ? 'white' : 'black' }), talk = $('#talk', view), ctl = $('#ctl', view), strip = $('#strip', view), snd = k => sound(k, S.set.sound); $('#flip', view).onclick = () => board.flip();
  const graph = gameGraph($('#gr', view), { n: N, pick: k => to(k) }), num = k => numbered(k - 1, ms[k - 1].san), isKey = x => x && (x.k === 'blun' || x.k === 'mist');
  const own = k => ms[k - 1].color === g.me;
  strip.innerHTML = ms.map((m, k) => `<button data-i="${k + 1}">${k % 2 ? ru(m.san) : num(k + 1)}<u></u></button>`).join(''); strip.onclick = e => { const b = e.target.closest('[data-i]'); if (b) to(+b.dataset.i); };

  function wins() { if (J) return [50, ...J.map(x => x.w)]; const E = R.cur === id && R.E; return fens.map((f, k) => E?.[k] ? (new Chess(f).turn() === g.me ? win(E[k][0]) : 100 - win(E[k][0])) : null); }
  function graphIt() { graph.draw(wins(), J ? J.filter(isKey).map(x => ({ i: x.i + 1, k: x.k, own: x.own })) : []); }
  function take() { const a = ready(id); if (!a || J) return !!J; J = judge(g, a.E, a.bp); X = J.map((x, k) => explain(g, x, J[k - 1])); $$('[data-i]', strip).forEach((b, k) => { const s = SIGN[J[k].k] || ''; b.className = isKey(J[k]) ? 'bad' : ''; $('u', b).textContent = s; }); return true; }
  const mark = () => { $$('[aria-current]', strip).forEach(b => b.removeAttribute('aria-current')); const c = $(`[data-i="${i}"]`, strip); if (c) { c.setAttribute('aria-current', 'true'); strip.scrollLeft = c.offsetLeft - strip.clientWidth / 2 + c.offsetWidth / 2; } graph.at(i); };
  const pos = (k, x = {}) => { const m = ms[k - 1]; board.show({ fen: fens[k], last: m && [m.from, m.to], play: !new Chess(fens[k]).isGameOver(), ...x }); };
  const wait = () => `<div class="run" data-mute><span class="bar"><i style="width:${Math.round((R.cur === id ? R.frac : 0) * 100)}%"></i></span><p>${R.err ? esc(R.err) : R.cur === id && R.E ? 'Движок разбирает партию' : 'Готовлю движок…'}</p>${R.err ? '<button class="btn line" data-c="retry">Попробовать снова</button>' : ''}</div>`;

  function theoryHtml() {
    if (!T) return ''; const k = T.ply + 1, mv = ms[T.ply], no = (T.ply >> 1) + 1, L = `<a class="btn line wide" href="#l-${T.o}--${T.line}">Открыть вариант: ${esc(T.name)}</a>`;
    if (T.end || !mv) return `<h3>Дебют</h3><p data-mute>Партия прошла весь вариант из тренажёра, до ${no}-го хода.</p>${L}`;
    return `<h3>Дебют</h3><p data-mute>${T.by === 'me' ? `На ${no}-м ходу вместо ${T.want.map(ru).join(' или ') || 'хода из варианта'} было <button class="link" data-to="${k}">${ru(mv.san)}</button>.` : `На ${no}-м ходу соперник свернул с варианта: <button class="link" data-to="${k}">${ru(mv.san)}</button>. ${T.want.length ? `Обычно играют ${T.want.map(ru).join(' или ')}.` : ''}`}</p>${T.by === 'me' && T.note ? `<p data-mute>${esc(T.note)}</p>` : ''}${L}`;
  }
  function intro() { // сводка
    const have = take(); pos(N); board.onMove = null; if (!have) { talk.innerHTML = coach('think') + `<h2>Смотрю партию</h2>${wait()}<p data-mute>${WHY(g)} ${name(g).name}. Ходы уже можно листать.</p>${theoryHtml()}`; }
    else {
      const s = ready(id).s, st = story(g, J), fix = s.miss.length, row = (n, k, c) => `<tr><td>${s.me[k]}</td><th scope="row"><i class="${c}"></i>${n}</th><td>${s.op[k]}</td></tr>`;
      talk.innerHTML = coach(g.res === 1 ? 'happy' : g.res ? '' : 'oops') + `<h2>${STORY[st.k]}</h2><p>${STORY[st.k + 'T']}</p><p data-mute class="eng">${WHY(g)}</p>
      <table class="duel" data-mute><thead><tr><td><b>${dec(s.me.acc)}</b></td><th scope="col">Точность, %</th><td><b>${dec(s.op.acc)}</b></td></tr></thead><tbody>${row('Зевки', 'blun', 'blun')}${row('Ошибки', 'mist', 'mist')}${row('Неточности', 'inacc', 'inacc')}${row('Сильные ходы', 'only', 'only')}</tbody><tfoot><tr><td>Ты</td><th></th><td>Соперник</td></tr></tfoot></table>
      ${st.at !== null ? `<h3>Переломный момент</h3><p data-mute><button class="link" data-to="${st.at + 1}">${num(st.at + 1)}${SIGN[J[st.at].k] || ''}</button> ${esc(X[st.at].say[0]?.[0] || '')}</p>` : ''}${theoryHtml()}`;
      ctl.innerHTML = `${fix ? `<a class="btn" href="#q-my--${id}">Исправить ошибки</a>` : ''}<button class="btn ${fix ? 'line' : ''}" data-c="${J.some(isKey) ? 'key' : 'first'}">${J.some(isKey) ? 'Важные ходы' : 'С начала'}</button>`; if (!mute) autoRead(talk); return;
    }
    ctl.innerHTML = '<button class="btn" data-c="first">Листать ходы</button>';
  }
  function ctls() { const more = J && J.some((x, k) => k >= i && isKey(x)); ctl.innerHTML = `<button class="ic" data-c="-" aria-label="Ход назад">${icon('prev')}</button><button class="ic" data-c="+" aria-label="Ход вперёд" ${i < N ? '' : 'disabled'}>${icon('next')}</button>${more ? '<button class="btn" data-c="key">Важный ход</button>' : '<button class="btn" data-c="sum">Итог</button>'}<button class="btn line alt" data-c="x">${icon('branch')}А если?</button>`; }
  function step() { // один ход
    clearTimeout(timer); demo = null; const x = take() ? J[i - 1] : null, m = ms[i - 1], e = X[i - 1], bad = x && 'blun mist inacc'.includes(x.k), r = bad && x.reply;
    pos(i, { bad: bad && x.k !== 'inacc' ? m.to : null, shapes: r ? arrows([r], 'blue') : [] }); board.onMove = v => { const f = i; branch(v, f); }; board.onCancel = () => step();
    const th = T && i - 1 === T.ply && !T.end && T.by === 'me' ? `<p data-mute>В тренажёре здесь играют ${T.want.map(ru).join(' или ')}. <a class="link" href="#l-${T.o}--${T.line}">Открыть вариант</a></p>` : '';
    const E = !x && R.cur === id ? R.E?.[i] : null, cp = x ? x.cp : E ? (new Chess(fens[i]).turn() === g.me ? 1 : -1) * E[0] : null, end = new Chess(fens[i]).isGameOver();
    talk.innerHTML = `<div data-mute>${evalBar(end && ms[i - 1].san.includes('#') ? (own(i) ? 30000 : -30000) : cp)}</div>` + coach(!x ? '' : bad ? (x.own ? 'oops' : 'happy') : x.k === 'only' && x.own ? 'happy' : '') + `<h2 class="${bad ? (x.own ? 'badh' : 'okh') : ''}" data-v="${esc((own(i) ? '' : 'Ход соперника|') + sayMove(ru(m.san)) + (e?.head ? '|' + e.head : ''))}"><span class="nb">${num(i)}${x ? SIGN[x.k] || '' : ''}</span><small>${own(i) ? '' : ' ход соперника'}${e?.head ? `${own(i) ? ' ' : ', '}${e.head.toLowerCase()}` : ''}</small></h2>${bad ? talkBad(x, e) : lines(e?.say || [])}${x ? '' : wait()}${th}
      ${bad && x.own ? `<p class="eng" data-mute>Оценка для тебя: ${priceNow(x)}.</p>` : ''}
      ${x && x.spent !== null && x.spent !== undefined ? `<p class="eng" data-mute>${own(i) ? 'На ход ушло' : 'Соперник думал'} ${x.spent < 10 ? dec(x.spent) : Math.round(x.spent)} с, осталось ${clock(x.left)}.</p>` : ''}`;
    talk.scrollTop = 0; ctls(); mark(); if (!mute) autoRead(talk);
  }
  const WY = new Map(), p2 = (L, more = []) => L.length || more.length ? `<p data-v="${esc([...L.flatMap(y => y[1]), ...more].join('|'))}">${L.map(y => esc(y[0])).join(' ')}</p>` : '';
  const priceNow = x => `было ${evalText(x.cp0)}, стало ${evalText(x.cp)}`;
  function talkBad(x, e) { // два блока: чем плох сыгранный ход и зачем нужен лучший
    const m = x.m, P1 = x.pv ? x.pv.split(' ') : [], P2 = x.rpv ? x.rpv.split(' ') : [], me = ru(m.san), box = (cls, title, v, san, body, act, lab) => `<section class="why ${cls}"><h3 data-v="${esc(v + '|' + sayMove(san))}">${title} <span>${san}</span></h3>${body}<button class="link" data-c="${act}">${lab}</button></section>`;
    if (!x.own) { const L = P2[0] ? ideas(m.after, P2[0], { me: true, next: P2[2] }).slice(0, 2) : [], s = P2[0] ? pvText(m.after, P2, 1).replace(/^\d+\.+/, '') : ''; return p2(e.say.filter(y => !HINT.test(y[0]) && !(L.length && /^Позиция соперника/.test(y[0])))) + (s ? box('good', 'Идея', 'Идея хода', s, p2(L), 'punish', 'Показать на доске') : ''); }
    if (!WY.has(x.i)) WY.set(x.i, P1[0] ? why(m.before, m.from + m.to + (m.promotion || ''), P1, m.after, P2, J[x.i - 1]?.m.captured ? J[x.i - 1].m.to : null) : { bad: [], good: [], reply: [] }); const w = WY.get(x.i), has = w.bad.some(y => ['drop', 'ignored', 'unguard'].includes(y.k)), own = e.say.filter(y => !HINT.test(y[0])), won = e.tag === 'missWin' && later(own[0]), skip = e.tag === 'slow' || won || (e.tag === 'hang' && has), keep = skip ? own.slice(1) : own, B = e.tag === 'take' ? w.bad.filter(y => y.k !== 'drop') : w.bad, best = P1[0] ? pvText(m.before, P1, 1).replace(/^\d+\.+/, '') : '', tell = ['mate'].includes(e.tag) ? [] : w.reply;
    return box('bad', 'Чем плох', 'Чем плох ход', me, p2([...keep.slice(0, 1).filter(() => !skip), ...B, ...tell, ...(skip ? keep : keep.slice(1))]), P2.length ? 'punish' : 'back', P2.length ? 'Показать на доске' : '') + (best ? box('good', 'Идея', 'Идея хода', best, p2(won && !w.good.some(y => y.k === 'take') ? [...w.good, won] : w.good), 'best', 'Показать на доске') : '');
  }
  const lines = say => { const see = say.filter(([t]) => !HINT.test(t)), rest = say.filter(([t]) => HINT.test(t)).flatMap(x => x[1]); return see.map(([t, v], k) => `<p data-v="${esc([...v, ...(k === see.length - 1 ? rest : [])].join('|'))}">${esc(t)}</p>`).join(''); }; // ходы из подсказок видны на кнопках, вслух читаются
  const clock = s => s >= 3600 ? `${s / 3600 | 0}:${String((s % 3600) / 60 | 0).padStart(2, '0')}:${String(s % 60 | 0).padStart(2, '0')}` : `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`;
  function show(kind) { // проигрывает вариант на доске и поясняет каждый ход
    clearTimeout(timer); hush(); const x = J[i - 1], from = kind === 'best' ? x.m.before : x.m.after, L = (kind === 'best' ? x.pv : x.rpv).split(' ').slice(0, 6), Q = []; { const c = new Chess(from); for (const [n, u] of L.entries()) { const f = c.fen(), mine = c.turn() === g.me; let m; try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { break; } Q.push({ m, fen: m.after, no: pvText(f, [u], 1), mine, t: lineIdea(f, u, L[n + 2], mine, (q => q?.captured ? q.to : null)(n ? Q[n - 1].m : kind === 'best' ? J[i - 2]?.m : x.m)) }); } }
    const sec = $(kind === 'best' ? '.why.good' : x.own ? '.why.bad' : '.why.good', talk); $('#dl', talk)?.remove(); $$('.why [data-c]', talk).forEach(b => b.hidden = b.closest('.why') === sec); sec.insertAdjacentHTML('beforeend', `<ol id="dl" data-mute>${Q.map((q, n) => `<li hidden><button data-s="${n}"><b>${q.no}</b><span>${esc(q.t)}</span></button></li>`).join('')}</ol><div class="dlc" data-mute><button class="link" data-c="back">Вернуться к партии</button></div>`);
    let n = -1; const li = $$('#dl li', talk), put = k => { n = k; const q = Q[k]; li.forEach((e, z) => { if (z <= k) e.hidden = false; $('button', e).toggleAttribute('aria-current', z === k); }); board.show({ fen: q.fen, last: [q.m.from, q.m.to], play: !new Chess(q.fen).isGameOver() }); li[k].scrollIntoView({ block: 'nearest' }); };
    demo = { kind }; board.onMove = v => branch(v, null, n < 0 ? from : Q[n].fen); board.show({ fen: from, last: null, play: false });
    $('#dl', talk).onclick = e => { const b = e.target.closest('[data-s]'); if (b) { clearTimeout(timer); put(+b.dataset.s); } };
    const go = () => { if (dead || !demo || n + 1 >= Q.length) return; put(n + 1); snd(Q[n].m.captured ? 'capture' : 'move'); timer = setTimeout(go, 900 + Q[n].t.length * 38); }; timer = setTimeout(go, 450);
  }
  function branch(first, k = i, fen) { // свободный разбор с этого места
    clearTimeout(timer); demo = null; hush(); const at = fen || fens[Math.max(0, k)], box = document.createElement('div'), hide = [talk, ctl, strip, $('#gr', view)]; hide.forEach(x => x.hidden = true); talk.after(box);
    const x = explore(box, board, { fen: at, me: g.me, data, first, title: k > 0 && !fen ? `После ${num(k)}` : 'Разбор позиции', onExit: () => { off = null; box.remove(); hide.forEach(x => x.hidden = false); i > 0 ? step() : intro(); mark(); } }); off = () => { x(); box.remove(); };
  }
  function to(k) { if (off) return; const n = Math.max(0, Math.min(N, k)); if (n < 1) { i = -1; clearTimeout(timer); intro(); mark(); return; } if (n === i + 1 || i < 0) snd(ms[n - 1].captured ? 'capture' : 'move'); i = n; step(); }
  const act = { '-': () => to(i - 1), '+': () => to(i + 1), first: () => to(1), sum: () => to(0), key: () => { const k = J.findIndex((x, n) => n >= Math.max(0, i) && isKey(x)); to(k < 0 ? 0 : k + 1); }, x: () => branch(null), best: () => show('best'), punish: () => show('punish'), back: () => step(), retry: () => { now(id); render(); } };
  view.firstElementChild.addEventListener('click', e => { const t = e.target.closest('[data-to]'); if (t && !off) return to(+t.dataset.to); const c = e.target.closest('.talk [data-c],.ctl [data-c]')?.dataset.c; if (c && !off) act[c]?.(); });
  const key = e => { if (off || e.target.closest?.('input')) return; if (e.key === 'ArrowLeft') to(i - 1); if (e.key === 'ArrowRight') to(i < 1 ? 1 : i + 1); }; addEventListener('keydown', key);
  const render = () => { if (dead || off || demo) return; i > 0 ? step() : intro(); graphIt(); };
  let last = 0; const un = onRun(() => { if (dead) return; if (!J && ready(id)) { if (!off) render(); else { take(); graphIt(); } return; } const t = Date.now(); if (J || t - last < 160) return; last = t; graphIt(); const b = $('.run .bar i', view), p = $('.run p', view); if (b) b.style.width = Math.round((R.cur === id ? R.frac : 0) * 100) + '%'; if (p) p.textContent = R.err || (R.cur === id && R.E ? `Движок разбирает партию: ${Math.round(R.frac * 100)}%` : 'Готовлю движок…'); if (R.err && !$('.run button', view) && !off) render(); });
  render(); if (!ready(id)) now(id);
  theoryBook(g.me).then(async B => { T = theory(g, B); if (T) data = await load('openings', T.o); mute = true; if (!dead && !off) render(); mute = false; }).catch(() => { });
  return () => { dead = true; un(); clearTimeout(timer); removeEventListener('keydown', key); off?.(); board.destroy(); };
}
