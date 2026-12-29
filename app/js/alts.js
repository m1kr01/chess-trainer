// Ходы, которые в этой позиции делают живые игроки 1200–1800, с объяснением: data/alts/<дебют>.json
// позиция -> { n: партий, f: { ход: % }, m: { ход: [%, потеря в сотых, оценка для ученика, ответ и продолжение, текст] } }
import { esc, rich, ru, evalText, icon } from './ui.js';
import { Chess, arrows, pvText } from './board.js';
import { pos } from './analyse.js';
import { recorded } from './speech.js';

export const VOICED = ['pirc', 'london', 'catalan']; // для этих дебютов объяснения озвучены
export const LEVEL = '1200–1800'; // рейтинг игроков, по партиям которых посчитаны проценты
const cache = {};
export const loadAlts = d => !d?.eco ? Promise.resolve({}) : cache[d.id] ||= fetch(`data/alts/${d.id}.json`).then(r => r.ok ? r.json() : {}).catch(() => { delete cache[d.id]; return {}; });
const row = x => x && { pct: x[0], loss: x[1], cp: x[2], pv: x[3] ? x[3].split(' ') : [], text: x[4] };
export const altAt = (A, fen, san) => row(A?.[pos(fen)]?.m?.[san]);
export const altsAt = (A, fen) => Object.entries(A?.[pos(fen)]?.m || {}).map(([san, x]) => ({ san, ...row(x) }));
export const share = (A, fen, san) => { const q = A?.[pos(fen)]; return q?.f?.[san] ?? q?.m?.[san]?.[0] ?? null; }; // как часто так ходят, %
export const kind = loss => loss < 40 ? ['можно', 'ok'] : loss < 100 ? ['слабее', 'mid'] : loss < 250 ? ['ошибка', 'bad'] : ['зевок', 'bad'];
export const often = p => p === null || p === undefined ? '' : p < 1 ? 'редко' : `${Math.round(p)}%`;

// Список «почему не иначе» под ходом линии. Нажатие раскрывает объяснение и показывает ход на доске.
export function altList(box, A, { fen, mine, san, board, restore, open, snd }) {
  const L = altsAt(A, fen); if (!L.length) { box.innerHTML = ''; return () => { }; }
  const c = new Chess(fen), no = c.moveNumber() + (c.turn() === 'w' ? '.' : '...'), here = share(A, fen, san); let on = -1, timer = null;
  box.innerHTML = `<h3>${mine ? 'Почему не иначе' : 'Что ещё здесь играют'}</h3>${here !== null ? `<p class="freq">${no}${ru(san)} выбирают ${often(here)} игроков ${LEVEL}.</p>` : ''}<ul class="alt2">${L.map((x, k) => { const [t, cl] = kind(x.loss); return `<li><button data-a="${k}" aria-expanded="false"><b>${ru(x.san)}</b><em class="${cl}">${t}</em><span class="pct"${x.pct === null ? ' hidden' : ''}>${x.pct === null ? '' : `<i style="width:${Math.max(3, Math.min(100, x.pct))}%"></i>`}</span><small>${often(x.pct)}</small>${icon('down')}</button><div class="ax" data-say hidden></div></li>`; }).join('')}</ul>`;
  const stop = () => { clearTimeout(timer); timer = null; };
  const show = x => { const m = new Chess(fen).move(x.san); board.show({ fen: m.after, last: [m.from, m.to], bad: x.loss >= 100 ? m.to : null, play: false, shapes: arrows(x.pv.slice(0, 1), x.loss < 40 ? 'blue' : mine ? 'red' : 'green') }); return m; };
  function run(x) { stop(); const c = new Chess(show(x).after); let n = 0; const go = () => { const u = x.pv[n]; if (!u || n > 5) return; let m; try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { return; } n++; board.show({ fen: m.after, last: [m.from, m.to], play: false }); snd(m.captured ? 'capture' : 'move'); timer = setTimeout(go, 1150); }; timer = setTimeout(go, 600); }
  box.onclick = e => {
    const b = e.target.closest('[data-a]'), act = e.target.closest('[data-ax]')?.dataset.ax; const x = L[on];
    if (act === 'run') return run(x); if (act === 'xp') { stop(); return open(new Chess(fen).move(x.san)); }
    if (!b) return; stop(); const k = +b.dataset.a, same = k === on; box.querySelectorAll('[data-a]').forEach(y => { y.setAttribute('aria-expanded', !same && y === b); y.nextElementSibling.hidden = same || y !== b; }); on = same ? -1 : k; if (same) return restore();
    const y = L[k], d = b.nextElementSibling; if (!d.innerHTML) d.innerHTML = `<p>${rich(y.text)}</p>${y.pv.length ? `<p class="eng">${!mine ? 'Твой ответ' : y.loss < 40 ? 'Дальше обычно' : y.loss < 100 ? 'Ответ соперника' : 'Наказание'}: ${pvText(new Chess(fen).move(y.san).after, y.pv, 4)}. Оценка для тебя: ${evalText(y.cp)}.</p>` : ''}<div class="more">${y.pv.length ? '<button class="link" data-ax="run">Показать на доске</button>' : ''}<button class="link" data-ax="xp">Разобрать самому</button></div>`, recorded(y.text).then(q => q && !d.querySelector('.say') && d.querySelector('.more').insertAdjacentHTML('beforeend', `<button class="ic say" data-coach aria-label="Прочитать вслух">${icon('voice')}</button>`));
    show(y); snd('move'); const li = b.parentElement, pane = li.closest('.talk'); if (pane) { const r = li.getBoundingClientRect(), q = pane.getBoundingClientRect(); if (r.bottom > q.bottom || r.top < q.top) pane.scrollTo({ top: pane.scrollTop + r.top - q.top - 6, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); }
  };
  return stop;
}
