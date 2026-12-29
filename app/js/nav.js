// Память места. Каждая запись истории браузера помнит ход линии, открытый разбор «А если?» и его ходы,
// поэтому стрелка «Назад», жест телефона и кнопка возврата приводят туда, где ты был.
export const st = () => history.state || {};
export const keep = x => { try { history.replaceState({ ...st(), ...x }, ''); } catch { } }; // браузер ограничивает частые записи
let top = null, hash = '', busy = false;
export const openNow = () => !!top;
export function overlay(close, xp) { // открыт разбор поверх страницы; close вернёт страницу
  top = close; hash = location.hash; busy = false; if (st().xp) keep({ xp: { ...st().xp, ...xp } }); else history.pushState({ ...st(), xp }, '');
}
export function closeTop() { if (!top || busy) return false; busy = true; history.back(); return true; }
export const cancel = () => { if (top) { top = () => { }; busy = true; history.back(); } }; // разбор убрали не кнопкой, а, например, сменой вкладки
export const drop = () => { top = null; busy = false; };
addEventListener('popstate', () => { const f = top; if (!f || st().xp) return; drop(); if (location.hash === hash) f(); });
// Стрелка в шапке: сначала закрывает разбор, потом возвращает на прошлый экран, если пришли с него
addEventListener('click', e => {
  const a = e.target.closest?.('.top>a.ic'); if (!a) return;
  if (top) { e.preventDefault(); closeTop(); } else if (st().from === a.getAttribute('href')) { e.preventDefault(); history.back(); }
});
