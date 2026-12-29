// Мелкие помощники интерфейса: экранирование, иконки, русская нотация, шторка, подсказка, звук.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Текст для чтения: первая фраза крупнее, ходы и поля нажимаются и показываются на доске.
const MOVE = /(\d+\.(?:\.\.)?\s?|\.\.\.)?((?:(Кр|[ФЛСК])[a-h]?[1-8]?x?|[a-h]x)?([a-h][1-8])(?:=[ФЛСК])?[+#]?)(?![\wа-яё-]|\d)/g;
const link = t => esc(t).replace(MOVE, (all, no, mv, p, sq, i, s) => /[\wа-яА-ЯёЁ-]/.test(s[i - 1] || '') ? all : `<span class="t" data-sq="${sq}" data-pc="${p || ''}">${all}</span>`);
export function rich(t) {
  t = String(t ?? ''); const m = /^.{12,}?[а-яёa-h\d»)][.!?] (?=[А-ЯЁ«\d])/.exec(t); if (!m || t.length - m[0].length < 50) return link(t);
  return `<span class="ld">${link(m[0].trimEnd())}</span> <span class="rs">${link(t.slice(m[0].length))}</span>`;
}

const paths = {
  today: '<path d="M4 6.5h16v13H4zM4 10.5h16M8 4v4M16 4v4"/><path d="m9 15 2 2 4-4"/>',
  openings: '<path d="M9 20h8M8 20c0-4 3-5 3-8H7l-1.5-2L9 6l1-2.5L12 5c4 .5 6 4 6 8 0 3-1 4-1 7"/>',
  endings: '<path d="M7 20h10M8.5 20 9 11h6l.5 9M7 11h10M12 11c-3 0-4-1.6-4-3.2C8 6 10 5.5 12 7c2-1.5 4-1 4 .8 0 1.600-1 3.200-4 3.200zM12 7V3M10.500 4.500h3"/>',
  progress: '<path d="M5 20v-6M12 20V4M19 20V10"/>',
  games: '<path d="M4 5h16v14H4zM8 5v14M4 9.700h16M4 14.300h16"/><path d="m11 16 3-5 2 2.500 3-5"/>',
  down: '<path d="m6 9 6 6 6-6"/>', back: '<path d="m15 5-7 7 7 7"/>', prev: '<path d="m15 5-7 7 7 7"/>', next: '<path d="m9 5 7 7-7 7"/>',
  first: '<path d="m18 5-7 7 7 7M7 5v14"/>', star: '<path d="m12 4 2.500 5.100 5.600.8-4 4 .9 5.600-5-2.700-5 2.700.9-5.600-4-4 5.600-.8z"/>',
  hint: '<path d="M9.500 17.500h5M10 20.500h4M12 3.500a6 6 0 0 0-3.600 10.800c.7.6 1.100 1.200 1.100 2.200h5c0-1 .4-1.600 1.100-2.200A6 6 0 0 0 12 3.500z"/>',
  voice: '<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4z"/><path d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>', branch: '<circle cx="6" cy="12" r="2"/><circle cx="18" cy="5" r="2"/><circle cx="18" cy="19" r="2"/><path d="M8 12h3c3 0 2-7 5-7M11 12c3 0 2 7 5 7"/>',
  undo: '<path d="M8 5 4 9l4 4"/><path d="M4 9h10a5 5 0 0 1 0 10h-4"/>', redo: '<path d="M20 5v5h-5"/><path d="M19.500 10A8 8 0 1 0 20 14"/>',
  flip: '<path d="M8 4v15M8 4 5 7M8 4l3 3M16 20V5M16 20l-3-3M16 20l3-3"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
  play: '<path d="M8 5v14l11-7z"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100"/>',
  engine: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>'
};
export const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${paths[n]}</svg>`;

const L = { K: 'Кр', Q: 'Ф', R: 'Л', B: 'С', N: 'К' };
export const ru = san => san.replace(/O/g, '0').replace(/=([QRBN])/, (_, p) => L[p]).replace(/^[KQRBN]/, p => L[p]);
export const numbered = (ply, san, black0 = false, n0 = 1) => { // ply с нуля
  const k = ply + (black0 ? 1 : 0); return `${n0 + (k >> 1)}${k % 2 ? '...' : '.'}${ru(san)}`;
};
// Линия-предупреждение: номер полухода, где ошибается сам ученик, иначе -1. Такие линии на память играют за соперника.
export const ownError = (d, l) => d.eco ? l.moves.findIndex((m, i) => i % 2 === (d.side === 'white' ? 0 : 1) && /^\?\??$/.test(m.q || '')) : -1;
export const flipSide = s => s === 'white' ? 'black' : 'white';
export const plural = (n, a, b, c) => { const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : d > 1 && d < 5 && (h < 12 || h > 14) ? b : c; };
export const evalText = cp => Math.abs(cp) > 29000 ? `мат в ${Math.max(1, Math.ceil((30000 - Math.abs(cp))))}` : (cp > 0 ? '+' : cp < 0 ? '−' : '') + (Math.abs(cp) / 100).toFixed(1).replace('.', ',');

let tt;
export function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), 3200); }

let closeSheet = null;
export function sheet(html, onClick) { // возвращает функцию закрытия
  const el = $('#sheet'), from = document.activeElement;
  el.innerHTML = `<div class="scrim" data-x></div><div class="panel" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
  el.hidden = false; $('.panel', el).focus();
  const close = () => { el.hidden = true; el.innerHTML = ''; el.onclick = null; removeEventListener('keydown', key); closeSheet = null; from?.focus?.(); };
  const key = e => { if (e.key === 'Escape') { onClick?.(null, close); close(); } if (e.key === 'Tab') { const f = $$('button:not(:disabled),a[href],input', el); if (!f.length) return; const a = f[0], z = f.at(-1), n = document.activeElement; if (e.shiftKey ? n === a || !f.includes(n) : n === z || !f.includes(n)) { e.preventDefault(); (e.shiftKey ? z : a).focus(); } } };
  addEventListener('keydown', key);
  el.onclick = e => { if (e.target.closest('[data-x]')) { onClick?.(null, close); close(); return; } const b = e.target.closest('[data-v]'); if (b) onClick?.(b.dataset.v, close); };
  return closeSheet = close;
}
export const dismissSheet = () => closeSheet?.();

let ac;
export function sound(kind, on = true) {
  if (!on) return;
  try {
    ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime, notes = { move: [[210, 0, .05]], capture: [[150, 0, .07], [260, .02, .04]], good: [[523, 0, .09], [784, .09, .14]], bad: [[170, 0, .16]] }[kind];
    for (const [f, d, len] of notes) { const o = ac.createOscillator(), g = ac.createGain(); o.type = kind === 'good' ? 'sine' : 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.16, t + d); g.gain.exponentialRampToValueAtTime(.001, t + d + len); o.connect(g).connect(ac.destination); o.start(t + d); o.stop(t + d + len + .02); }
  } catch { }
}
