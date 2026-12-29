import { current } from './daily.js';
import { versionCheck } from './version.js';
import { $, $$, esc, icon, ru, plural, sheet, dismissSheet, toast } from './ui.js';
import { S, card, isDue, isFav, toggleFav, connect, onSync, sync, streak, day, setting, resetAll, backup, restore, full } from './store.js';
import { applyLook, mini } from './board.js';
import { LEVELS } from './engine.js';
import { openingPage, endgamePage } from './lesson.js';
import { linePlayer } from './player.js';
import { enginePlay } from './play.js';
import { quiz } from './quiz.js';
import { gamesPage, todayBlock, ownSet } from './gamesui.js';
import { matchPage } from './match.js';
import { open as openGames, G } from './games.js';
import { st, keep, drop, openNow } from './nav.js';

export let index = { openings: [], endgames: [] };
const cache = {};
export const load = (kind, id) => cache[kind + id] ||= fetch(`data/${kind}/${id}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { delete cache[kind + id]; throw e; });
export const go = h => { if (location.hash.slice(1) === h) route(); else location.hash = h; };

const TABS = [['today', 'Сегодня', 'today'], ['openings', 'Дебюты', 'openings'], ['endings', 'Эндшпили', 'endings'], ['games', 'Партии', 'games'], ['progress', 'Прогресс', 'progress']];
const GROUPS = { white: 'За белых', 'vs-e4': 'Против 1.e4', 'vs-d4': 'Против 1.d4', 'vs-flank': 'Против 1.c4 и 1.Кf3' };
const EG = { mates: 'Маты', pawn: 'Пешечные', rook: 'Ладейные', minor: 'Лёгкие фигуры', queen: 'Ферзевые' };
const LV = ['', 'простой', 'средний', 'сложный'];
const mem = {}; // положение прокрутки и фильтры
export const learned = o => o.lines.filter(l => card(o.id, l.id)?.box > 0).length;
const solved = e => e.drills.filter(d => S.drills[e.id + '/' + d.id]?.ok).length;
export const dueLines = () => index.openings.flatMap(o => o.lines.filter(l => isDue(card(o.id, l.id))).map(l => ({ o, l }))).sort((a, b) => card(a.o.id, a.l.id).due < card(b.o.id, b.l.id).due ? -1 : 1);
const bar = (n, of) => `<span class="bar"><i style="width:${of ? n / of * 100 : 0}%"></i></span>`;

function nextLine() { // следующая новая линия: сначала репертуар, поровну между дебютами
  const favs = index.openings.filter(o => isFav(o.id)), pool = (favs.length ? favs : index.openings.filter(o => o.id === 'italian')).filter(o => learned(o) < o.lines.length).sort((a, b) => learned(a) / a.lines.length - learned(b) / b.lines.length);
  const o = pool[0]; return o && { o, l: o.lines.find(l => !(card(o.id, l.id)?.box > 0)) };
}
function nextDrill() { for (const e of index.endgames) for (const d of e.drills) if (!S.drills[e.id + '/' + d.id]?.ok) return { e, d }; }

function today(view) {
  const daily = current(), count = daily?.at || 0;
  const due = dueLines(), n = nextLine(), d = nextDrill(), rev = due[0], main = rev || n, st = streak(), done = S.days[day()] || 0;
  const head = rev ? `Пора повторить ${due.length} ${plural(due.length, 'линию', 'линии', 'линий')}` : n ? (Object.keys(S.cards).length ? 'Следующая линия' : 'Начнём с дебюта') : 'Весь репертуар выучен';
  const slot = g => { const os = index.openings.filter(o => o.group === g && isFav(o.id)); return `<li><a href="#openings" data-group="${g}"><span>${GROUPS[g]}</span><b>${os.length ? esc(os.map(o => o.name).join(', ')) : 'Выбрать дебют'}</b>${icon('next')}</a></li>`; };
  view.innerHTML = `<section class="hero"><div class="wrap">
    <header><div class="wordmark"><svg aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" d="M3 2h4v4h3V2h4v4h3V2h4v7l-4 3 2 6h-5v-3a2 2 0 0 0-4 0v3H5l2-6-4-3zM3 20h18v2H3z"/></svg>Форпост</div><h1>${head}</h1>${main ? `<p>${esc(main.o.name)}. ${esc(main.l.name)}</p>` : '<p>Добавь новый дебют в репертуар или займись эндшпилем.</p>'}</header>
    ${main ? `<a class="heroboard" href="#l-${main.o.id}--${main.l.id}" aria-label="Открыть линию">${mini(main.o.fen, main.o.side)}</a>` : ''}
    <div class="acts">${rev ? `<a class="btn light" href="#review">Повторить</a>${n ? `<a class="btn ghost" href="#l-${n.o.id}--${n.l.id}">Новая линия</a>` : ''}` : n ? `<a class="btn light" href="#l-${n.o.id}--${n.l.id}">Учить линию</a><a class="btn ghost" href="#o-${n.o.id}">О дебюте</a>` : '<a class="btn light" href="#openings">К дебютам</a>'}</div>
  </div></section>
  <div class="wrap">
    ${done ? `<p class="pulse"><b>${done}</b> ${plural(done, 'подход', 'подхода', 'подходов')} сегодня${st > 1 ? `, <b>${st}</b> ${plural(st, 'день', 'дня', 'дней')} подряд` : ''}</p>` : ''}
    <a class="daily" href="#q-daily"><span><b>5 минут в день</b><small>${count === 5 ? 'Готово · без подсказки ' + daily.right + ' из 5' : count ? 'Продолжить · решено ' + count + ' из 5' : '5 позиций · дебюты и твои ошибки'}</small>${bar(count, 5)}</span>${icon(count === 5 ? 'check' : count ? 'next' : 'play')}</a>
    ${todayBlock()}
    ${d ? `<h2>Эндшпиль дня</h2><a class="item big" href="#d-${d.e.id}--${d.d.id}">${mini(d.d.fen, d.d.side)}<span><b>${esc(d.d.name)}</b><small>${esc(d.e.name)}. ${d.d.goal === 'win' ? 'Нужно выиграть' : 'Нужно удержать ничью'} против движка.</small></span>${icon('next')}</a>` : ''}
    <h2>Твой репертуар</h2>${index.openings.some(o => isFav(o.id)) ? `<a class="btn wide" href="#q-mix">${icon('play')}Тест: как ответишь?</a>` : ''}<ul class="slots">${Object.keys(GROUPS).map(slot).join('')}</ul>
  </div>`;
  $$('[data-group]', view).forEach(a => a.onclick = () => mem.group = a.dataset.group);
}

function openings(view) {
  const g = mem.group ||= 'white';
  view.innerHTML = `<div class="wrap"><h1>Дебюты</h1><div class="seg openingGroups" role="group" aria-label="За кого играешь">${Object.entries(GROUPS).map(([k, v]) => `<button aria-pressed="${k === g}" data-g="${k}">${v}</button>`).join('')}</div>
  <div class="list">${index.openings.filter(o => o.group === g).map(o => { const n = learned(o); return `<a class="item" href="#o-${o.id}">${mini(o.fen, o.side)}<span><b>${esc(o.name)}${isFav(o.id) ? `<em title="В репертуаре">${icon('star')}</em>` : ''}</b><small class="mv1">${(o.mv || []).map((m, i) => (i % 2 ? '' : i / 2 + 1 + '.') + ru(m)).join(' ')}</small><small>${esc(o.tagline)}</small><small class="meta"><i class="lv" data-l="${o.level}" aria-hidden="true"></i>${LV[o.level]} · ${n ? `${n} из ${o.lines.length}` : `${o.lines.length} ${plural(o.lines.length, 'линия', 'линии', 'линий')}`}</small>${n ? bar(n, o.lines.length) : ''}</span></a>`; }).join('')}</div></div>`;
  $$('[data-g]', view).forEach(b => b.onclick = () => { mem.group = b.dataset.g; openings(view); $(`[data-g="${mem.group}"]`, view).focus(); });
}

function endings(view) {
  view.innerHTML = `<div class="wrap"><h1>Эндшпили</h1>${Object.entries(EG).map(([g, name]) => { const es = index.endgames.filter(e => e.group === g); return es.length ? `<h2>${name}</h2><div class="list">${es.map(e => { const n = solved(e); return `<a class="item" href="#e-${e.id}">${mini(e.fen, e.side)}<span><b>${esc(e.name)}</b><small>${esc(e.tagline)}</small><small class="meta">${LV[e.level]} · ${n ? `решено ${n} из ${e.drills.length}` : `${e.drills.length} ${plural(e.drills.length, 'задание', 'задания', 'заданий')}`}</small>${n ? bar(n, e.drills.length) : ''}</span></a>`; }).join('')}</div>` : ''; }).join('')}</div>`;
}

function progress(view) {
  const all = index.openings.reduce((a, o) => a + o.lines.length, 0), l = index.openings.reduce((a, o) => a + learned(o), 0), dAll = index.endgames.reduce((a, e) => a + e.drills.length, 0), dn = index.endgames.reduce((a, e) => a + solved(e), 0);
  const wd = (new Date().getDay() + 6) % 7, cells = Array.from({ length: 84 }, (_, i) => { const k = day(i - 77 - wd), n = S.days[k] || 0; return i - 77 > wd ? '<i class="no"></i>' : `<i data-n="${n > 9 ? 3 : n > 3 ? 2 : n ? 1 : 0}" title="${k}: ${n}"></i>`; }).join('');
  const started = index.openings.filter(o => learned(o)), due = dueLines().length, soon = {}; for (const c of Object.values(S.cards)) if (c.due > day()) soon[c.due] = (soon[c.due] || 0) + 1;
  const nx = Object.keys(soon).sort()[0], cs = S.set, sel = (k, opts, v) => `<div class="seg" role="group">${opts.map(([id, n]) => `<button data-set="${k}" data-val="${id}" aria-pressed="${String(v) === String(id)}">${n}</button>`).join('')}</div>`;
  view.innerHTML = `<div class="wrap"><h1>Прогресс</h1>
  <dl class="nums"><div><dt>Линий выучено</dt><dd>${l}<small> из ${all}</small></dd></div><div><dt>Заданий решено</dt><dd>${dn}<small> из ${dAll}</small></dd></div></dl>
  <p class="note2">${due ? `Сегодня ждут повторения: ${due}.` : nx ? `Ближайшее повторение ${nx === day(1) ? 'завтра' : nx.split('-').reverse().slice(0, 2).join('.')}: ${soon[nx]} ${plural(soon[nx], 'линия', 'линии', 'линий')}.` : 'Выучи первую линию, и здесь появится расписание повторений.'}</p>
  <h2>Двенадцать недель</h2><div class="heat" role="img" aria-label="Занятия по дням за двенадцать недель. Подряд: ${streak()}">${cells}</div>
  ${started.length ? `<h2>По дебютам</h2><ul class="rows">${started.map(o => `<li><a href="#o-${o.id}"><span>${esc(o.name)}</span><small>${learned(o)} из ${o.lines.length}</small>${bar(learned(o), o.lines.length)}</a></li>`).join('')}</ul>` : ''}
  <h2>Версия приложения</h2>
  <p class="note2">Форпост · ${document.querySelector('meta[name=build]').content}</p>
  <button class="btn line" id="update">Проверить обновления</button>
  <p role="status" id="versionStatus"></p>
  <h2>Настройки</h2>
  <div class="field"><span>На широком экране</span>${sel('layout', [['classic','Классический'], ['large','Большая доска']], cs.layout === 'large' ? 'large' : 'classic')}
    <small class="layoutHint">Классический оставляет больше места для объяснений и вариантов. В режиме большой доски кнопки хода будут под ней. На узком экране вид останется прежним.</small>
  </div>
  <div class="field"><span>Тема</span>${sel('theme', [['auto','Как на устройстве'], ['light','Светлая'], ['dark','Тёмная']], cs.theme || 'auto')}</div>
  <div class="field"><span>Цвет интерфейса</span>${sel('palette', [['green','Лес'], ['sea','Море'], ['coffee','Кофе']], cs.palette || 'green')}</div>
  <div class="field"><span>Движение фигур</span>${sel('motion', [['off','Без анимации'], ['fast','Быстро'], ['smooth','Плавно']], cs.motion || 'smooth')}<small class="motionNote">На устройстве включено уменьшение движения. Анимации отключены.</small></div>
  <div class="field"><span>Фигуры</span>${sel('pieces', [['cburnett', 'Классика'], ['merida', 'Мерида'], ['staunty', 'Стаунтон']], cs.pieces)}</div>
  <div class="field"><span>Доска</span>${sel('board', [['green', 'Турнирная'], ['wood', 'Дерево'], ['blue', 'Синяя']], cs.board)}</div>
  <div class="field"><span>Буквы и цифры у доски</span>${sel('coords', [['off', 'Выключены'], ['in', 'На клетках'], ['out', 'Вокруг доски']], cs.coords)}</div>
  <div class="field"><span>Размер текста</span>${sel('text', [['norm', 'Обычный'], ['big', 'Крупный']], cs.text)}</div>
  <div class="field"><span>Сила движка в партиях</span>${sel('level', LEVELS.map((x, i) => [i, x.name]), cs.level)}</div>
  <h2>Тренер Гамбит</h2>
  <div class="field"><span>Персонаж</span>${sel('coach', [['true', 'Показывать'], ['false', 'Скрыть']], cs.coach)}</div>
  <div class="field"><span>Читает вслух</span>${sel('auto', [['false', 'По нажатию'], ['true', 'Сам']], cs.auto)}</div>
  <div class="field"><span>Скорость речи</span>${sel('rate', [['0.9', 'Медленно'], ['1', 'Обычно'], ['1.2', 'Быстро']], cs.rate)}</div>
  <div class="field"><span>Звук ходов</span>${sel('sound', [['true', 'Включён'], ['false', 'Выключен']], cs.sound)}</div>
  <div class="preview">${mini('r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R')}</div>
  <p class="note2">${sync === 'on' ? 'Прогресс сохраняется в твоём аккаунте и виден на всех устройствах.' : sync === 'error' ? 'Не удалось сохранить прогресс в аккаунт. Он остался на этом устройстве, следующая запись повторит попытку.' : 'Прогресс сохраняется в этом браузере.'}</p>
  ${full ? '<p class="err">Браузер не даёт сохранить прогресс: память заполнена. Скачай копию и освободи место.</p>' : ''}<div class="acts"><button class="btn line" id="bk">Скачать копию</button><label class="btn line filepick">Восстановить<input type="file" id="rs" accept=".json,application/json"></label></div>
  <button class="btn line" id="reset">Сбросить прогресс</button>
  <p class="note2">Движок Stockfish 19 (GPLv3), доска Chessground (GPLv3), правила chess.js (BSD). Фигуры: Colin M.L. Burnett, Armando Hernandez Marroquin (GPLv2+), sadsnake1 (CC BY-NC-SA 4.0). Голос: Silero TTS (CC BY-NC 4.0).</p></div>`;
  versionCheck(view);
  $$('[data-set]', view).forEach(b => b.onclick = () => { const k = b.dataset.set, v = b.dataset.val; setting(k, ['sound', 'coach', 'auto'].includes(k) ? v === 'true' : ['level', 'rate'].includes(k) ? +v : v); applyLook(); $$(`[data-set="${k}"]`, view).forEach(x => x.setAttribute('aria-pressed', x === b)); });
  $('#bk', view).onclick = async () => { const f = new File([backup()], `forpost-${day()}.json`, { type: 'application/json' }); if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } } const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('#rs', view).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { restore(await f.text()); applyLook(); route(); toast('Прогресс восстановлен'); } catch { toast('Это не копия прогресса Форпоста'); e.target.value = ''; } };
  $('#reset', view).onclick = () => sheet('<h2>Сбросить весь прогресс?</h2><p>Выученные линии, решённые задания и репертуар удалятся на всех устройствах. Вернуть их нельзя.</p><div class="acts"><button class="btn danger" data-v="y">Сбросить</button><button class="btn line" data-x>Оставить</button></div>', (v, c) => { if (v) { resetAll(); c(); route(); toast('Прогресс сброшен'); } });
}

let leave = null, at = '', turn = 0; const STALE = Symbol('ушли со страницы');
async function route() {
  const h = location.hash.slice(1) || 'today', view = $('#view'); if (at) mem['y' + at] = view.scrollTop;
  if (st().from === undefined) keep({ from: at && at !== h ? '#' + at : '' }); drop(); leave?.(); leave = null; dismissSheet(); at = h;
  const deep = /^([oelgdqm])-(.+?)(?:--(.+))?$/.exec(h), focus = h === 'review' || !!deep;
  document.body.classList.toggle('focus', focus);
  const tab = deep ? (deep[1] === 'm' || deep[2] === 'my' ? 'games' : 'ed'.includes(deep[1]) || index.endgames.some(e => e.id === deep[2]) ? 'endings' : ['mix','daily'].includes(deep[2]) ? 'today' : 'openings') : h === 'review' ? 'today' : h;
  $$('#tabs a').forEach(a => a.toggleAttribute('data-on', a.hash === '#' + tab) || (a.hash === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  view.className = focus ? 'full' : ''; const my = ++turn, live = () => my === turn, get = async (k, id) => { const d = await load(k, id); if (!live()) throw STALE; return d; };
  try {
    if (h === 'review') { const f = await linePlayer(view, { review: true, live }); if (!live()) return f(); leave = f; }
    else if (deep) {
      const [, k, id, sub] = deep;
      if (k === 'm') { const f = await matchPage(view, id, mem, live); if (!live()) return f(); leave = f; return; }
      if (k === 'o') leave = openingPage(view, await get('openings', id), mem);
      else if (k === 'e') leave = endgamePage(view, await get('endgames', id), mem);
      else if (k === 'l') { const f = await linePlayer(view, { oid: id, lid: sub, live }); if (!live()) return f(); leave = f; }
      else if (k === 'q' && id === 'daily') {
        const saved = current(), ids = new Set((saved?.keys || []).map(k => k.split('|')[0]));
        const courses = index.openings.filter(o => ids.has(o.id) || isFav(o.id) || o.lines.some(l => isDue(card(o.id, l.id))));
        if (!courses.length) courses.push(index.openings.find(o => o.id === 'italian'));
        const ds = await Promise.all(courses.map(o => get('openings', o.id)));
        const own = await ownSet(undefined, saved || {}).catch(() => null);
        if (!live()) return;
        if (own?.questions.length) ds.push(own);
        leave = quiz(view, ds, 'today', true);
      }
      else if (k === 'q' && id === 'my') { const d = await ownSet(sub); if (!live()) return; if (!d.questions.length) return go('games'); leave = quiz(view, [d], sub && !/^[tp]-/.test(sub) ? 'm-' + sub : 'games'); }
      else if (k === 'q') { const eg = index.endgames.some(e => e.id === id), ids = id === 'mix' ? index.openings.filter(o => isFav(o.id)).map(o => o.id) : [id]; if (!ids.length) return go('openings'); leave = quiz(view, await Promise.all(ids.map(x => get(eg ? 'endgames' : 'openings', x))), id === 'mix' ? 'today' : (eg ? 'e-' : 'o-') + id); }
      else if (k === 'g') { const o = await get('openings', id); leave = enginePlay(view, { opening: o, line: o.lines.find(l => l.id === sub) }); }
      else if (k === 'd') { const e = await get('endgames', id); leave = enginePlay(view, { endgame: e, drill: e.drills.find(d => d.id === sub) }); }
    } else if (h === 'games') leave = gamesPage(view, mem);
    else ({ today, openings, endings, progress }[h] || today)(view);
  } catch (e) {
    if (!live()) return; console.error(e); view.innerHTML = '<div class="wrap empty"><h1>Не открылось</h1><p>Материал не загрузился. Проверь связь и попробуй ещё раз.</p><button class="btn" id="again">Повторить</button><a class="btn line" href="#today">На главную</a></div>'; $('#again', view).onclick = route;
  }
  if (!focus) view.scrollTop = mem['y' + h] || 0;
}
$('#tabs').innerHTML = TABS.map(([h, n, i]) => `<a href="#${h}">${icon(i)}<span>${n}</span></a>`).join('');
applyLook(); addEventListener('hashchange', route); addEventListener('popstate', () => { if (st().xp && !openNow() && (location.hash.slice(1) || 'today') === at) route(); }); // «Вперёд» снова открывает разбор
fetch('data/index.json').then(r => r.json()).then(j => { index = j; route(); if (S.set.nick) openGames().then(() => { if (['', 'today'].includes(location.hash.slice(1)) && G.games.length) route(); }); connect(); onSync(() => { applyLook(); if (['', 'today', 'openings', 'endings', 'progress'].includes(location.hash.slice(1))) route(); }); })
  .catch(() => { $('#view').innerHTML = '<div class="wrap empty"><h1>Нет связи</h1><p>Не получилось загрузить материалы. Обнови страницу.</p></div>'; });
// Работа без интернета (на странице в Claude недоступна) и просьба к браузеру не стирать прогресс.
if (!window.claude && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
navigator.storage?.persist?.().catch(() => { });
