// Графики без библиотек: ход партии и рейтинг. Оба реагируют на палец и мышь.
import { $, esc } from './ui.js';
export function gameGraph(el, { n, pick }) { // график шансов: выше середины лучше у ученика
  el.innerHTML = `<div class="gg" role="slider" tabindex="0" aria-label="Ход партии: шансы на победу" aria-valuemin="1" aria-valuemax="${n}"><svg viewBox="0 0 ${n} 100" preserveAspectRatio="none" aria-hidden="true"><path class="a"/><path class="l"/></svg><span class="mid"></span><div class="dots"></div><i class="cur" hidden></i></div><span class="gt">Ты</span><span class="gbt">Соперник</span>`;
  const box = $('.gg', el); let cur = 0, w = []; const at = e => { const r = box.getBoundingClientRect(); return Math.max(1, Math.min(n, Math.round((e.clientX - r.left) / r.width * n))); };
  box.onpointerdown = e => { box.setPointerCapture(e.pointerId); pick(at(e)); }; box.onpointermove = e => { if (box.hasPointerCapture(e.pointerId)) { const i = at(e); if (i !== cur) pick(i); } };
  box.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); pick(Math.max(1, Math.min(n, cur + d))); } };
  return {
    draw(ws, marks = []) { // ws[i]: шансы после i-го полухода, null пока не посчитано
      w = ws; let a = '', l = '', on = false; const seg = []; ws.forEach((v, i) => { if (v === null || v === undefined) { on = false; return; } if (!on) { seg.push([]); on = true; } seg.at(-1).push([i, 100 - v]); });
      for (const s of seg) { l += 'M' + s.map(p => p.map(x => +x.toFixed(1)).join(' ')).join('L'); a += `M${s[0][0]} 50L` + s.map(p => p.map(x => +x.toFixed(1)).join(' ')).join('L') + `L${s.at(-1)[0]} 50Z`; }
      $('.a', el).setAttribute('d', a); $('.l', el).setAttribute('d', l); $('.dots', el).innerHTML = marks.map(m => `<b class="${m.own ? 'me' : 'op'} ${m.k}" style="left:${m.i / n * 100}%;top:${100 - (ws[m.i] ?? 50)}%"></b>`).join('');
    },
    at(i) { cur = i; const c = $('.cur', el); c.hidden = i < 1; c.style.left = i / n * 100 + '%'; box.setAttribute('aria-valuenow', Math.max(1, i)); if (w[i] !== undefined && w[i] !== null) box.setAttribute('aria-valuetext', `Полуход ${i}, твои шансы ${Math.round(w[i])}%`); }
  };
}
export function ratingChart(el, pts) { // pts: [[время, рейтинг, подпись]]
  if (pts.length < 2) { el.innerHTML = '<p class="note2">Для графика нужно хотя бы две рейтинговые партии.</p>'; return; }
  const v = pts.map(p => p[1]), lo0 = Math.min(...v), hi0 = Math.max(...v), step = [10, 25, 50, 100, 200, 500].find(s => (hi0 - lo0) / s <= 3) || 1000, lo = Math.floor(lo0 / step) * step, hi = Math.max(lo + step, Math.ceil(hi0 / step) * step), n = pts.length - 1, X = i => i / n * 100, Y = r => 100 - (r - lo) / (hi - lo) * 100, d = t => new Date(t * 1000).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  const ticks = []; for (let t = lo; t <= hi; t += step) ticks.push(t);
  el.innerHTML = `<div class="rc" tabindex="0" role="img" aria-label="Рейтинг от ${v[0]} до ${v[n]}, минимум ${lo0}, максимум ${hi0}"><div class="plot">${ticks.map(t => `<span class="gl" style="top:${Y(t)}%"><em>${t}</em></span>`).join('')}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M${pts.map((p, i) => X(i).toFixed(2) + ' ' + Y(p[1]).toFixed(2)).join('L')}"/></svg><i class="cur" hidden></i><b class="pt" style="left:100%;top:${Y(v[n])}%"></b></div><div class="xs"><span>${d(pts[0][0])}</span><span class="tip" aria-live="polite"></span><span>${d(pts[n][0])}</span></div></div>`;
  const plot = $('.plot', el), show = i => { const c = $('.cur', el), b = $('.pt', el), off = i === null; c.hidden = off; const k = off ? n : i; c.style.left = X(k) + '%'; b.style.left = X(k) + '%'; b.style.top = Y(v[k]) + '%'; $('.tip', el).innerHTML = off ? '' : `<b>${v[k]}</b> ${d(pts[k][0])}${pts[k][2] ? ', ' + esc(pts[k][2]) : ''}`; };
  let k = n; const at = e => { const r = plot.getBoundingClientRect(); return Math.max(0, Math.min(n, Math.round((e.clientX - r.left) / r.width * n))); }; plot.onpointermove = plot.onpointerdown = e => show(k = at(e)); plot.onpointerleave = () => show(null);
  $('.rc', el).onkeydown = e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); show(k = Math.max(0, Math.min(n, k + s))); } };
}
