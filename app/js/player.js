// Проигрыватель линии: «Изучение» (листаешь ходы с пояснениями) и «На память» (ходишь сам, соперник отвечает).
import { $, $$, esc, rich, icon, ru, numbered, plural, evalText, sound, ownError, flipSide } from './ui.js';
import { Board, Chess, arrows, pvText } from './board.js';
import { S, card, grade } from './store.js';
import { think, stop } from './engine.js';
import { candidates } from './analyse.js';
import { explore, evalBar } from './explore.js';
import { coach, autoRead } from './coach.js';
import { hush } from './speech.js';
import { load, go, index, dueLines } from './app.js';
import { st, keep } from './nav.js';
import { loadAlts, altAt, altList } from './alts.js';

const pos = fen => fen.split(' ').slice(0, 4).join(' ');

export async function linePlayer(view, { oid, lid, review, live = () => true }) {
  let queue = review ? dueLines().map(x => [x.o.id, x.l.id]) : null, total = queue?.length, stopCur = null, gone = false;
  const run = async (o, l, practice) => { stopCur?.(); stopCur = null; const d = await load(index.openings.some(x => x.id === o) ? 'openings' : 'endgames', o); if (!gone && live()) stopCur = mount(view, d, l, practice, queue && { left: () => queue.length, total, next }); };
  const next = async () => { const q = queue.shift(); if (q) await run(q[0], q[1], true); else go('today'); };
  if (review) { if (!queue.length) { view.innerHTML = '<div class="wrap empty"><h1>Повторять пока нечего</h1><p>Все линии ещё свежи в памяти. Самое время выучить новую.</p><a class="btn" href="#today">На главную</a></div>'; return () => { }; } await next(); }
  else await run(oid, lid, false);
  return () => { gone = true; stopCur?.(); stop(); };
}

function mount(view, d, lid, practice, rev) {
  const opening = !!d.eco;
  const line = d.lines.find(l => l.id === lid); if (!line) throw new Error('нет линии ' + lid);
  const start = line.fen || new Chess().fen(), slip = ownError(d, line), other = d.side === 'white' ? 'чёрных' : 'белых';
  let me = d.side[0];
  // пояснение могло быть записано в другой линии с тем же началом
  const notes = new Map(), alt = new Map();
  for (const l of [line, ...d.lines.filter(x => x !== line && (x.fen || start) === start)]) { const c = new Chess(start); for (const m of l.moves) { const p = pos(c.fen()), k = p + m.m; if (m.n && !notes.has(k)) notes.set(k, m); if (!alt.has(p)) alt.set(p, new Map()); if (!alt.get(p).has(m.m)) alt.get(p).set(m.m, l); c.move(m.m); } }
  const g = new Chess(start), b0 = g.turn() === 'b', n0 = g.moveNumber();
  const P = [{ fen: start }]; for (const m of line.moves) { const src = notes.get(pos(g.fen()) + m.m) || m, v = g.move(m.m); P.push({ fen: g.fen(), san: v.san, from: v.from, to: v.to, color: v.color, cap: !!v.captured, q: m.q, n: m.n || src.n, a: m.a || (m.n ? null : src.a), s: m.s || (m.n ? null : src.s) }); }
  const N = P.length - 1, num = i => numbered(i - 1, P[i].san, b0, n0) + (P[i].q || '');
  let A = null, quiet = () => { }; loadAlts(d).then(x => { A = x; if (!dead && !practice && !xp) others(); });
  let i = 0, errs = 0, tries = 0, timer = null, req = 0, dead = false, last = null;

  view.innerHTML = `<div class="lesson play"><header class="top"><a class="ic" href="#${rev ? 'today' : opening ? 'o-' + d.id : 'e-' + d.id}" aria-label="Назад">${icon('back')}</a><h1><small>${opening ? `<span class="sidePawn" role="img" aria-label="${me === 'w' ? 'За белых' : 'За чёрных'}"><piece class="pawn ${me === 'w' ? 'white' : 'black'}"></piece></span>` : ''}${rev ? `Повторение ${rev.total - rev.left()} из ${rev.total}. ` : ''}${esc(d.name)}</small>${esc(line.name)}</h1><button class="ic" id="flip" aria-label="Перевернуть доску">${icon('flip')}</button></header>
  <div class="stage"><div class="board" id="b" role="img"></div></div>
  <div class="side">${opening && !rev ? `<div class="seg tabs"><button data-md="0">Изучение</button><button data-md="1">На память</button></div>` : ''}<div class="strip mv" id="strip"></div><div class="talk" id="talk" aria-live="polite"></div><div class="ctl" id="ctl"></div></div></div>`;
  const board = new Board($('#b', view), { side: d.side }); $('#flip', view).onclick = () => board.flip();
  const talk = $('#talk', view), ctl = $('#ctl', view), strip = $('#strip', view); const snd = k => sound(k, S.set.sound);
  const drawStrip = upto => { strip.innerHTML = P.slice(1, upto + 1).map((p, k) => `<button data-i="${k + 1}" ${k + 1 === i ? 'aria-current="true"' : ''} class="${/^\?/.test(p.q || '') ? 'bad' : p.color === me ? 'my' : ''}">${(k + (b0 ? 1 : 0)) % 2 && k ? ru(p.san) + (p.q || '') : num(k + 1)}</button>`).join(''); const c = $('[aria-current]', strip); if (c) strip.scrollLeft = c.offsetLeft - strip.clientWidth / 2 + c.offsetWidth / 2; };
  const showPos = (extra = {}) => { const p = P[i]; board.show({ fen: p.fen, last: p.from && [p.from, p.to], shapes: arrows(p.a || []), marks: p.s || [], ...extra }); };

  // ---------- изучение
  function learn() {
    clearTimeout(timer); keep({ i }); const p = P[i], end = i === N;
    showPos({ play: true, bad: /^\?/.test(p.q || '') ? p.to : null });
    drawStrip(N);
    talk.innerHTML = '<div id="evb" data-mute>' + evalBar(null) + '</div>' + coach() + (i === 0 ? `<h2>${esc(line.name)}</h2><p>${rich(line.summary)}</p>` : `<h2>${num(i)}${p.color === d.side[0] ? '' : `<small> ход ${other}</small>`}</h2>${p.n ? `<p>${rich(p.n)}</p>` : ''}${end && line.plan ? `<h3>${opening ? 'Что делать дальше' : 'Что запомнить'}</h3><p>${rich(line.plan)}</p>` : ''}`); talk.scrollTop = 0; autoRead(talk); others();
    ctl.innerHTML = `<button class="ic" data-c="0" aria-label="В начало" ${i ? '' : 'disabled'}>${icon('first')}</button><button class="ic" data-c="-" aria-label="Ход назад" ${i ? '' : 'disabled'}>${icon('prev')}</button>` + (end ? (opening ? `<button class="btn" data-c="t">Проверить себя</button><button class="btn line" data-c="g">Доиграть</button>` : `<a class="btn" href="#e-${d.id}">К эндшпилю</a>`) : `<button class="btn" data-c="+">${i ? 'Дальше' : 'Начать'}</button>`) + `<button class="btn line alt" data-c="x">${icon('branch')}А если?</button>`;
    analyse();
  }
  function others() { // чем ещё ходят вместо хода линии
    quiet(); const p = P[i]; if (!i || !A) return; let box = $('#ot', talk); if (!box) { box = document.createElement('section'); box.id = 'ot'; box.dataset.mute = ''; talk.append(box); }
    quiet = altList(box, A, { fen: P[i - 1].fen, mine: p.color === me, san: p.san, board, snd, restore: () => showPos({ play: true, bad: /^\?/.test(p.q || '') ? p.to : null }), open: m => branch(m, null, i - 1) });
  }
  async function analyse() { // оценка под доской считается сама
    const my = ++req, fen = P[i].fen, c = new Chess(fen), put = (cp, ex) => { const e = $('#evb', view); if (e) e.innerHTML = evalBar(cp, ex); }; if (c.isGameOver()) return put(c.isCheckmate() ? (c.turn() === d.side[0] ? -30000 : 30000) : 0, c.isDraw());
    try { const r = await candidates(fen, { alive: () => my === req && !dead }); if (r) put((c.turn() === d.side[0] ? 1 : -1) * r[0].cp, r[0].exact); } catch { const e = $('#evb', view); if (e && my === req) e.innerHTML = ''; }
  }
  let xp = null;
  function branch(first, resume, at = i) { // свои ходы вместо линии
    quiet(); req++; hush(); const box = document.createElement('div'), hide = [talk, ctl, strip, $('.tabs', view)].filter(Boolean); hide.forEach(x => x.hidden = true); talk.after(box); const mv = board.onMove;
    const off = explore(box, board, { fen: P[at].fen, me: d.side[0], data: d, first, title: at ? `После ${num(at)}` : 'С начала', where: { at }, resume, back: i ? `К ходу ${num(i)}` : 'К линии', onExit: () => { xp = null; box.remove(); hide.forEach(x => x.hidden = false); board.onMove = mv; learn(); } }); xp = off;
  }
  const step = n => { const m = Math.max(0, Math.min(N, n)); if (m === i) return; const fwd = m === i + 1; i = m; req++; if (fwd) snd(P[i].cap ? 'capture' : 'move'); learn(); };

  // ---------- на память
  function begin() { clearTimeout(timer); req++; i = Math.max(0, slip); errs = tries = 0; last = null; if (slip >= 0) { say(`<div><h2>Накажи ошибку</h2><p>Эту ошибку легко допустить самому, поэтому сыграй за соперника, ${me === 'w' ? 'белыми' : 'чёрными'}, и запомни, чем она карается.</p></div>`); last = talk.lastElementChild; return turn(); } say(`<h2>Играй ${d.side === 'white' ? 'белыми' : 'чёрными'}</h2><p>Вспомни ходы линии «${esc(line.name)}». Соперник отвечает сам.</p>`); turn(); }
  const say = (html, mood = '') => { talk.innerHTML = coach(mood) + html; talk.scrollTop = 0; autoRead(talk); };
  function turn(extra) {
    drawStrip(i); if (i === N) return finish(); const mine = P[i + 1].color === me;
    showPos({ play: mine, shapes: [], marks: [], ...extra });
    ctl.innerHTML = `<button class="btn line" data-c="h" ${mine ? '' : 'disabled'}>${icon('hint')}Подсказка</button><button class="btn line" data-c="r">${icon('redo')}Заново</button>`;
    if (!mine) timer = setTimeout(() => { i++; snd(P[i].cap ? 'capture' : 'move'); tries = 0; if (last) last.insertAdjacentHTML('beforeend', `<p class="reply">Ответ: <b>${num(i)}</b>${/^\?/.test(P[i].q || '') ? ' Это ошибка, накажи её.' : ''}</p>`); turn(); }, i ? 750 : 500);
  }
  board.onMove = (m, fen) => {
    const want = P[i + 1]; if (!want) { if (!practice) branch(m); return; }
    if (!practice) { if (m.san === want.san) step(i + 1); else branch(m); return; }
    if (m.san === want.san) {
      i++; snd(want.cap ? 'capture' : 'move'); say(`<div><h2 class="okh">${icon('check')}${num(i)}</h2>${want.n ? `<p>${rich(want.n)}</p>` : ''}</div>`, 'happy'); last = talk.lastElementChild; tries = 0; showPos(); return turn();
    }
    tries++; if (tries === 1) errs++; snd('bad'); const before = P[i].fen, ax = altAt(A, before, m.san), l2 = alt.get(pos(before))?.get(m.san);
    say(`<h2 class="badh">${ru(m.san)}: не этот ход</h2>${ax ? `<p>${rich(ax.text)}</p>` : ''}<p>${l2 ? `Так играют в линии «${esc(l2.name)}», а сейчас другая.` : tries > 1 ? 'Правильный ход показан стрелкой.' : 'Попробуй ещё раз или возьми подсказку.'}</p><p class="eng" id="why"><button class="link" data-c="w">Чем плох этот ход?</button></p>`, 'oops');
    showPos({ play: true, shapes: tries > 1 ? arrows([want.from + want.to]) : [], marks: [] }); if (ax) $('#why', view).remove();
    why = () => explain(before, fen, m.san);
  };
  let why = null;
  async function explain(before, after, san) {
    const el = $('#why', view), my = ++req; el.textContent = 'Движок считает…';
    try { const c = new Chess(after); if (c.isGameOver()) { el.textContent = c.isCheckmate() ? 'Вообще-то это мат! Но линия идёт иначе.' : 'После него сразу ничья.'; return; }
      const b = await think(after, { go: 'movetime 700' }); if (my !== req || dead) return; const a = await think(before, { go: 'movetime 500' }); if (my !== req || dead) return; const now = -b.lines[0].cp, best = Math.max(a.lines[0].cp, now), loss = best - now;
      el.textContent = (loss < 40 ? `Ход ${ru(san)} играбелен, просто линия идёт иначе.` : loss < 120 ? `Ход ${ru(san)} немного слабее.` : `Ход ${ru(san)} заметно ухудшает позицию.`) + ` Оценка для тебя: ${evalText(now)}. Ответ соперника: ${pvText(after, b.lines[0].pv, 4)}`;
    } catch { if (my === req && !dead) el.textContent = 'Движок не запустился. Попробуй ещё раз.'; }
  }
  function hint() { const w = P[i + 1]; if (!w || w.color !== me) return; tries++; if (tries === 1) errs++; showPos({ play: true, shapes: tries > 1 ? arrows([w.from + w.to]) : [], marks: [w.from] }); say(`<h2>${tries > 1 ? ru(w.san) : 'Подсказка'}</h2><p>${tries > 1 ? esc(w.n || 'Сделай этот ход.') : 'Ходит выделенная фигура. Нажми ещё раз, чтобы увидеть ход.'}</p>`); last = null; }
  function finish() {
    const c = grade(d.id, line.id, errs), days = Math.round((new Date(c.due + 'T12:00') - new Date().setHours(12, 0, 0, 0)) / 864e5); snd('good'); showPos({ shapes: arrows(P[N].a || []) });
    const when = days <= 1 ? 'завтра' : `через ${days} ${plural(days, 'день', 'дня', 'дней')}`;
    say(`<h2 class="okh">${icon('check')}${errs ? `Линия пройдена, ошибок: ${errs}` : 'Без ошибок'}</h2><p>Повторим ${when}.</p>${line.plan ? `<h3>Что делать дальше</h3><p>${rich(line.plan)}</p>` : ''}`, 'happy');
    ctl.innerHTML = (rev ? `<button class="btn" data-c="n">${rev.left() ? 'Следующая' : 'Готово'}</button>` : nextId() ? '<button class="btn" data-c="nl">Следующая линия</button>' : `<a class="btn" href="#o-${d.id}">К дебюту</a>`) + `<button class="btn line" data-c="g">Доиграть</button><button class="ic" data-c="r" aria-label="Пройти заново">${icon('redo')}</button>`;
  }
  const nextId = () => { const k = d.lines.indexOf(line); return [...d.lines.slice(k + 1), ...d.lines.slice(0, k)].find(l => !(card(d.id, l.id)?.box > 0))?.id; };

  ctl.onclick = e => { const c = e.target.closest('[data-c]')?.dataset.c; if (!c) return; ({ 0: () => step(0), '-': () => step(i - 1), '+': () => step(i + 1), t: () => mode(true), g: () => go(`g-${d.id}--${line.id}`), x: () => branch(), h: hint, r: begin, n: () => rev.next(), nl: () => go(`l-${d.id}--${nextId()}`) })[c]?.(); };
  talk.onclick = e => { if (e.target.closest('[data-c="w"]')) why?.(); };
  strip.onclick = e => { const b = e.target.closest('[data-i]'); if (b && !practice) step(+b.dataset.i); };
  const key = e => { if (practice || e.target.closest?.('[role=dialog]')) return; if (e.key === 'ArrowRight') step(i + 1); if (e.key === 'ArrowLeft') step(i - 1); }; addEventListener('keydown', key);
  let was = rev ? null : st(); // куда вернулись
  function mode(p) { hush(); practice = p; const side = p && slip >= 0 ? flipSide(d.side) : d.side; me = side[0]; board.side = side; $$('[data-md]', view).forEach(x => x.setAttribute('aria-pressed', (x.dataset.md === '1') === p)); if (p) begin(); else { i = 0; if (was) { i = Math.max(0, Math.min(N, was.i || 0)); const x = was.xp; was = null; if (x) return branch(null, x.path, x.at ?? i); } req++; learn(); } }
  $$('[data-md]', view).forEach(x => x.onclick = () => mode(x.dataset.md === '1'));
  const cleanup = () => { if (dead) return; dead = true; quiet(); xp?.(); clearTimeout(timer); req++; removeEventListener('keydown', key); board.destroy(); };
  mode(practice); return cleanup;
}
