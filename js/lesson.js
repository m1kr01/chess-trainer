// Страницы дебюта и эндшпиля: доска сверху, под ней карточки. Листаешь карточку — позиция на доске меняется.
import { $, $$, esc, rich, icon, ru, sound } from './ui.js';
import { Board, Chess, arrows, mini } from './board.js';
import { S, card, isDue, isFav, toggleFav } from './store.js';
import { explore, turnFor } from './explore.js';
import { coach, read } from './coach.js';
import { hush } from './speech.js';
import { st } from './nav.js';

const START = new Chess().fen();
export const orient = s => s === 'black' ? 'black' : 'white';

function shell(view, d, back, tabs, mem, head) {
  const key = 'tab' + d.id; let live = null; const cur = tabs.some(t => t[0] === mem[key]) ? mem[key] : tabs[0][0];
  view.innerHTML = `<div class="lesson"><header class="top"><a class="ic" href="#${back}" aria-label="Назад">${icon('back')}</a><h1>${esc(d.name)}</h1>${head || '<span class="ic"></span>'}</header>
    <div class="stage"><div class="board" id="b" role="img"></div></div>
    <div class="side"><div class="seg tabs" role="tablist">${tabs.map(([id, n]) => `<button role="tab" data-t="${id}" aria-selected="${id === cur}">${n}</button>`).join('')}</div><div id="pane" role="tabpanel"></div></div></div>`;
  const board = new Board($('#b', view), { side: orient(d.side) });
  const show = id => { mem[key] = id; live?.(); live = null; board.onMove = null; $('#b', view).hidden = false; $('.lesson', view).dataset.tab = id; const p = $('#pane', view); p.className = ''; p.innerHTML = ''; live = tabs.find(t => t[0] === id)[2](p, board) || null; };
  const T = $$('[data-t]', view);
  T.forEach((b, i) => { b.onclick = () => { T.forEach(x => x.setAttribute('aria-selected', x === b)); show(b.dataset.t); }; b.onkeydown = e => { const j = i + ({ ArrowRight: 1, ArrowLeft: -1 }[e.key] || 0); if (j !== i && T[j]) { T[j].focus(); T[j].click(); } }; });
  show(cur); return () => { live?.(); board.destroy(); };
}

// Карточки с позициями. cards: [{kicker,title,text,fen,a,s,html,wire,red}]
function story(pane, board, cards, mem, key, data) {
  const me = data.side[0]; let xp = null; cards = cards.map(c => c.wire ? c : { ...c, ...turnFor(c.fen, me, c.a) });
  pane.className = 'story';
  pane.innerHTML = `<div class="cards" tabindex="0" aria-label="Карточки, листай вбок">${cards.map((c, i) => `<article data-i="${i}" data-say>${coach()}${c.kicker ? `<small class="kick">${esc(c.kicker)}</small>` : ''}<h2>${esc(c.title)}</h2>${c.html || ''}<p>${rich(c.text)}</p>${c.html2 || ''}</article>`).join('')}</div>
  <div class="pager"><button class="ic" data-p="-1" aria-label="Предыдущая карточка">${icon('prev')}</button><button class="btn line try">${icon('branch')}Попробовать <small>${''}</small></button><button class="ic" data-p="1" aria-label="Следующая карточка">${icon('next')}</button></div>`;
  const box = $('.cards', pane), arts = $$('article', box); let i = -1;
  const show = c => board.show({ fen: c.fen, play: !c.wire, shapes: c.shapes || arrows(c.a), marks: c.s || [] });
  const open = (first, resume) => { const c = cards[i], box2 = document.createElement('div'); hush(); $$(':scope > *', pane).forEach(x => x.hidden = true); pane.append(box2); const off = explore(box2, board, { fen: c.fen, me: c.wire ? new Chess(c.fen).turn() : me, data, first, title: c.title, note: c.flipped ? 'Представим, что сейчас твой ход. Попробуй идею и посмотри, чем ответит соперник.' : '', resume, back: 'К карточке', onExit: () => { xp = null; box2.remove(); $$(':scope > *', pane).forEach(x => x.hidden = false); box.scrollLeft = i * box.clientWidth; show(c); listen(); } }); xp = () => { off(); box2.remove(); }; };
  const listen = () => { board.onMove = m => open(m); board.onCancel = () => show(cards[i]); };
  const paint = n => { if (n === i || !cards[n]) return; i = n; mem[key] = n; const c = cards[n]; show(c); $('.try small', pane).textContent = `${n + 1}/${cards.length}`; if (S.set.auto) read(arts[n], true); $('[data-p="-1"]', pane).disabled = !n; $('[data-p="1"]', pane).disabled = n === cards.length - 1; arts.forEach((a, k) => a.inert = k !== n); };
  const to = (n, smooth = true) => { n = Math.max(0, Math.min(cards.length - 1, n)); box.scrollTo({ left: n * box.clientWidth, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' }); if (!smooth) paint(n); };
  let raf; box.onscroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => paint(Math.round(box.scrollLeft / box.clientWidth))); };
  $$('[data-p]', pane).forEach(b => b.onclick = () => to(i + +b.dataset.p)); box.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); to(i + d); } };
  $('.try', pane).onclick = () => open(); listen(); cards.forEach((c, k) => c.wire?.(arts[k], board)); const ro = new ResizeObserver(() => { if (i >= 0) box.scrollLeft = i * box.clientWidth; }); ro.observe(box);
  const first = Math.min(mem[key] || 0, cards.length - 1); const was = st().xp; requestAnimationFrame(() => { to(first, false); if (was && was.fen === cards[first].fen) open(null, was.path); }); return () => { ro.disconnect(); cancelAnimationFrame(raf); xp?.(); };
}
// у карточки без позиции остаётся предыдущая
const fill = (cards, fen) => { let f = fen; return cards.map(c => ({ ...c, fen: f = c.fen || f })); };

const KIND = { main: 'Главные варианты', side: 'Другие ответы соперника', trap: 'Ловушки' };
export const status = (o, l) => { const c = card(o, l); return !c ? '' : isDue(c) ? '<em class="due">повторить</em>' : c.box ? `<em class="ok">${icon('check')}</em>` : ''; };
const lastFen = l => { const c = new Chess(); l.moves.forEach(m => c.move(m.m)); return c.fen(); };
const movesText = (ms, n = 7) => { const c = new Chess(); let s = ''; ms.slice(0, n).forEach((m, i) => { c.move(m.m); s += (i % 2 ? ' ' : (i ? ' ' : '') + (i / 2 + 1) + '.') + ru(m.m); }); return s + (ms.length > n ? '…' : ''); };

export function openingPage(view, o, mem) {
  const ideas = (p, b) => story(p, b, fill([{ title: o.character || 'Суть', text: o.idea.summary, fen: o.fen }, ...o.idea.points, { ...o.structure, kicker: 'Пешечная структура' }], o.fen), mem, 'i' + o.id, o);
  const plans = (p, b) => story(p, b, fill([...o.plans.you.map(x => ({ ...x, kicker: 'Твой план' })), ...o.plans.opponent.map(x => ({ ...x, kicker: 'Чего хочет соперник' }))], o.structure.fen), mem, 'p' + o.id, o);
  const lines = (p, b) => {
    b.show({ fen: o.fen }); p.className = 'pad';
    p.innerHTML = `<a class="btn wide" href="#q-${o.id}">${icon('play')}Тест: как ответишь?</a>` + ['main', 'side', 'trap'].map(k => { const ls = o.lines.filter(l => l.kind === k); return ls.length ? `<h2>${KIND[k]}</h2><div class="lines">${ls.map(l => `<a class="wm" href="#l-${o.id}--${l.id}">${mini(lastFen(l), o.side)}<span><b>${esc(l.name)}${status(o.id, l.id)}</b><span class="mv">${movesText(l.moves)}</span><small>${esc(l.summary)}</small></span></a>`).join('')}</div>` : ''; }).join('');
  };
  const tree = (p, b) => explore(p, b, { fen: START, me: o.side[0], data: o, resume: st().tree });
  const faq = (p, b) => story(p, b, o.faq.map(f => ({ kicker: 'Вопрос', title: f.q, text: f.text, fen: f.fen, a: f.a, s: f.s, html2: f.line ? `<a class="btn line wide" href="#l-${o.id}--${f.line}">Посмотреть вариант</a>` : '' })), mem, 'f' + o.id, o);
  const off = shell(view, o, 'openings', [['ideas', 'Идеи', ideas], ['lines', 'Варианты', lines], ['plans', 'Планы', plans], ...(o.faq ? [['faq', 'Вопросы', faq]] : []), ['tree', 'Дерево', tree]], mem, `<button class="ic fav" aria-pressed="${isFav(o.id)}" aria-label="В репертуар">${icon('star')}</button>`);
  $('.fav', view).onclick = async e => { const on = toggleFav(o.id); e.currentTarget.setAttribute('aria-pressed', on); (await import('./ui.js')).toast(on ? 'Добавлено в репертуар: линии появятся на главной' : 'Убрано из репертуара'); };
  return off;
}

export function endgamePage(view, e, mem) {
  const goal = e.result === 'win' ? 'Цель: победа' : 'Цель: ничья';
  const idea = (p, b) => story(p, b, fill([{ kicker: goal, title: 'Суть', text: e.idea.summary, fen: e.fen }, ...e.idea.points], e.fen), mem, 'i' + e.id, e);
  const method = (p, b) => story(p, b, fill(e.method.map((m, i) => ({ ...m, kicker: `Шаг ${i + 1} из ${e.method.length}` })), e.fen), mem, 'm' + e.id, e);
  const errs = (p, b) => story(p, b, e.mistakes.map(m => {
    const uci = s => { const x = new Chess(m.fen).move(s); return x.from + x.to; }, sh = [...arrows([uci(m.bad)], 'red'), ...arrows([uci(m.good)], 'green')];
    return { ...m, shapes: sh, html: `<div class="pair"><button data-w="bad"><small>Ошибка</small>${ru(m.bad)}</button><button data-w="good"><small>Верно</small>${ru(m.good)}</button></div>`, wire: (el, bd) => $$('[data-w]', el).forEach(x => x.onclick = () => { const on = x.getAttribute('aria-pressed') === 'true'; $$('[data-w]', el).forEach(y => y.setAttribute('aria-pressed', false)); if (on) { bd.show({ fen: m.fen, shapes: sh, marks: m.s || [] }); return; } x.setAttribute('aria-pressed', true); const c = new Chess(m.fen), v = c.move(m[x.dataset.w]); bd.show({ fen: c.fen(), last: [v.from, v.to], bad: x.dataset.w === 'bad' ? v.to : null }); sound('move', S.set.sound); }) };
  }), mem, 'x' + e.id, e);
  const demos = (p, b) => { b.show({ fen: e.fen }); p.className = 'pad'; p.innerHTML = `<div class="lines">${e.lines.map(l => `<a href="#l-${e.id}--${l.id}"><b>${esc(l.name)}</b><small>${esc(l.summary)}</small></a>`).join('')}</div>`; };
  const drills = (p, b) => { b.show({ fen: e.fen }); p.className = 'pad'; p.innerHTML = `<a class="btn wide" href="#q-${e.id}">${icon('play')}Тест: как сыграешь?</a><p>Доиграй позицию против Stockfish. Если упустишь результат, тренер сразу скажет и предложит вернуть ход.</p><div class="lines drills">${e.drills.map(d => { const s = S.drills[e.id + '/' + d.id]; return `<a href="#d-${e.id}--${d.id}">${mini(d.fen, d.side)}<span><b>${esc(d.name)}${s?.ok ? `<em class="ok">${icon('check')}</em>` : ''}</b><small>${d.goal === 'win' ? 'Выиграть' : 'Удержать ничью'} ${d.side === 'white' ? 'белыми' : 'чёрными'}${s ? `. Попыток: ${s.tries}` : ''}</small></span></a>`; }).join('')}</div>`; };
  return shell(view, e, 'endings', [['ideas', 'Суть', idea], ['method', 'Метод', method], ['demos', 'Примеры', demos], ['errors', 'Ошибки', errs], ['drills', 'Задания', drills]], mem);
}
