// Свободный разбор: делаешь ход, видишь ответы соперника с оценкой, выбираешь ветку и идёшь дальше.
import { $, $$, esc, rich, icon, ru, evalText, sound, plural } from './ui.js';
import { Chess, arrows, pvText } from './board.js';
import { candidates, book, pos, words } from './analyse.js';
import { S } from './store.js';
import { stop } from './engine.js';
import { why, ideas, lineIdea } from './ideas.js';
import { threat } from './deep.js';
import { ask } from './ask.js';
import { st, keep, overlay, closeTop, cancel } from './nav.js';
import { loadAlts, altAt, altsAt, share, kind, often } from './alts.js';

export const evalBar = (cp, exact) => { const p = cp === null ? 50 : exact ? 50 + 45 * Math.sign(cp) : 50 + 48 * (2 / (1 + Math.exp(-cp / 220)) - 1); return `<div class="ev"${cp === null ? ' data-wait' : ''}><span class="evb"><i style="width:${p.toFixed(0)}%"></i></span><span>${cp === null ? 'Считаю…' : words(cp, exact)}</span>${cp === null || exact ? '' : `<b>${evalText(cp)}</b>`}</div>`; };

export function explore(pane, board, { fen, me, data, first, title, note, onExit, back = 'Вернуться', where = {}, resume }) {
  const B = book(data), path = []; let req = 0, dead = false, rows = [], now = null, A = null, timer = null; const nodes = new Map(); // позиция -> {best, exact}
  const cls = pane.className; pane.className = 'pad xp';
  const cur = () => path.length ? path.at(-1).fen : fen;
  const push = m => { path.push({ san: m.san, fen: m.after, from: m.from, to: m.to, promotion: m.promotion, captured: m.captured, color: m.color, before: m.before }); sound(m.captured ? 'capture' : 'move', S.set.sound); draw(); };
  const play = san => push(new Chess(cur()).move(san));
  const num = p => { const c = new Chess(p.before); return c.moveNumber() + (p.color === 'w' ? '.' : '...') + ru(p.san); };

  function verdict(last, rowsNow) { // чем был последний ход
    const known = B.get(pos(last.before))?.get(last.san), was = nodes.get(pos(last.before)), now = rowsNow?.length ? -rowsNow[0].cp : null, mine = last.color === me;
    let t = '', k = '', x = ''; const ax = !known && altAt(A, last.before, last.san); if (ax) { const [w, cl] = kind(ax.loss); return `<p class="vd ${cl === 'mid' || (cl === 'ok' && !mine) ? '' : (cl === 'bad') === mine ? 'bad' : 'ok'}">${mine ? { ok: 'Так можно.', mid: 'Немного слабее.', bad: w === 'зевок' ? 'Это зевок.' : 'Это ошибка.' }[cl] : { ok: 'Нормальный ответ.', mid: 'Не лучший ответ.', bad: 'Соперник ошибся. Найди наказание.' }[cl]}${ax.pct >= 1 ? ` <small>Так играют ${often(ax.pct)}</small>` : ''}</p><p>${rich(ax.text)}</p>${ax.pv.length > 1 ? '<button class="link" data-run>Показать, что дальше</button>' : ''}`; }
    if (known) t = known.q && /^\?/.test(known.q) ? (mine ? 'Это ошибка из варианта-предупреждения.' : 'Соперник ошибся. Найди наказание.') : `Ход из варианта «${known.lines[0].name}».`, k = known.q && /^\?/.test(known.q) ? (mine ? 'bad' : 'ok') : 'ok';
    if (was && now !== null && !(known && k === 'bad')) {
      const loss = Math.min(was.best, 1500) - Math.max(-1500, Math.min(now, 1500)), slip = was.exact && rowsNow[0].exact ? Math.sign(was.best) !== Math.sign(now) : loss > 100;
      if (!known) { t = mine ? (slip ? (loss > 220 || was.exact ? 'Это ошибка.' : 'Неточность.') : loss < 35 ? 'Сильный ход.' : 'Нормальный ход.') : slip ? 'Соперник ошибся. Найди наказание.' : 'Нормальный ответ.'; k = slip === mine && slip ? 'bad' : 'ok'; }
      const u = last.from + last.to + (last.promotion || ''), back = path.at(-2)?.captured ? path.at(-2).to : null, say = L => L.map(y => y[0]).join(' ');
      if (mine && slip && was.top && was.top !== last.san && was.pv) { const w = why(last.before, u, was.pv, last.fen, rowsNow[0].pv || [], back); x = `<p>${esc(say([...w.bad, ...w.reply]))}</p><p><b>Сильнее ${ru(was.top)}.</b> ${esc(say(w.good))}</p>`; }
      else if (!known?.n && !(slip && !mine)) { const L = ideas(last.before, u, { me: mine, next: rowsNow[0].pv?.[1], back }).slice(0, 2); if (L.length) x = `<p>${esc(say(L))}</p>`; }
    }
    return (t ? `<p class="vd ${k}">${esc(t)}</p>` : '') + (known?.n ? `<p>${rich(known.n)}</p>` : '') + x;
  }
  function paint(list) {
    const c = new Chess(cur()), mine = c.turn() === me, last = path.at(-1), known = B.get(pos(cur())), end = c.isGameOver();
    const cp = end ? (c.isCheckmate() ? (mine ? -30000 : 30000) : 0) : list?.length ? (mine ? 1 : -1) * list[0].cp : null, exact = end ? c.isDraw() : !!list?.[0]?.exact;
    rows = list ? list.slice() : known ? [...known.keys()].map(san => ({ san })) : [];
    if (known) rows.sort((a, b) => known.has(b.san) - known.has(a.san) || (b.cp ?? 0) - (a.cp ?? 0)); rows = rows.slice(0, 8);
    const best = list?.[0]?.cp;
    const row = r => { const k = known?.get(r.san), al = !k && altAt(A, cur(), r.san), fr = share(A, cur(), r.san), loss = best === undefined || r.cp === undefined ? 0 : Math.min(best, 1500) - Math.max(r.cp, -1500), v = r.cp === undefined ? '' : r.exact ? words(mine ? r.cp : -r.cp, true).replace(' у тебя', '').replace(' у соперника', mine ? ' соперника' : ' его') : evalText(mine ? r.cp : -r.cp);
      const tag = k ? (k.lines.length > 1 ? `${k.lines.length} ${plural(k.lines.length, 'вариант', 'варианта', 'вариантов')}` : k.lines[0].name) : al && al.loss >= 40 ? { mid: 'слабее', bad: mine ? kind(al.loss)[0] : `${kind(al.loss)[0]}, накажи` }[kind(al.loss)[1]] : loss > 100 ? (mine ? 'слабее' : 'ошибка, накажи') : r.uci ? lineIdea(cur(), r.uci, r.pv?.[2], mine, last?.captured ? last.to : null) || (list && r === list[0] ? 'Лучший ход' : 'Спокойный ход') : '';
      return `<button data-m="${esc(r.san)}"${k ? ' class="known"' : ''}><b>${c.turn() === 'b' ? '…' : ''}${ru(r.san)}</b><small>${esc(tag)}${fr >= 1 ? `<span class="pct"><i style="width:${Math.min(100, fr)}%"></i></span><span class="pn">${often(fr)}</span>` : ''}</small><i class="${r.cp === undefined ? '' : loss > 100 ? 'lo' : ''}">${v}</i></button>`; };
    const here = data ? data.lines.filter(l => known && [...known.values()].some(x => x.lines.includes(l))) : [];
    pane.innerHTML = `<div class="crumbs"><span class="mv">${path.length ? path.map((p, i) => i && p.color === 'b' ? ru(p.san) : num(p)).join(' ') : esc(title || 'Ходи на доске или выбирай ниже')}</span></div>
      ${evalBar(cp, exact)}${last ? verdict(last, end ? [{ cp: c.isCheckmate() ? -30000 : 0 }] : list) : note ? `<p>${esc(note)}</p>` : ''}
      ${end ? `<p><b>${c.isCheckmate() ? 'Мат.' : 'Ничья.'}</b></p>` : `<h3>${mine ? 'Твой ход' : 'Как ответит соперник'}</h3><div class="next">${rows.map(row).join('') || '<p class="eng">Подбираю ходы…</p>'}</div>${!mine && list ? `<button class="btn line wide" data-r>Ответь за соперника</button>` : ''}`}
      ${here.length === 1 && path.length ? `<a class="btn line wide" href="#l-${data.id}--${here[0].id}">Весь вариант: ${esc(here[0].name)}</a>` : ''}${list?.[0]?.pv && !end ? '<div class="more"><button class="link" data-ask>Спросить у ИИ</button></div>' : ''}
      ${onExit || path.length ? `<div class="xbar"><button class="ic" data-0 aria-label="В начало разбора" ${path.length > 1 ? '' : 'disabled'}>${icon('first')}</button><button class="ic" data-u aria-label="Ход назад" ${path.length ? '' : 'disabled'}>${icon('prev')}</button>${onExit ? `<button class="btn" data-x2>${icon('undo')}${esc(back)}</button>` : ''}</div>` : ''}`; now = list;
    board.show({ fen: cur(), last: last && [last.from, last.to], play: !end, shapes: end ? [] : arrows(rows.slice(0, 3).map(r => { const m = new Chess(cur()).move(r.san); return m.from + m.to; }), mine ? 'green' : 'blue') });
  }
  const save = () => { const p = path.map(x => x.san); keep(onExit ? { xp: { ...st().xp, path: p } } : { tree: p }); };
  async function draw() {
    save(); clearTimeout(timer); const my = ++req, at = cur(), alive = () => my === req && !dead; stop(); paint(null); pane.scrollTop = 0; const c = new Chess(at); if (c.isGameOver()) return;
    try {
      const last = path.at(-1); if (last && !nodes.has(pos(last.before))) { const p = await candidates(last.before, { n: 2, alive }); if (!p) return; nodes.set(pos(last.before), { best: p[0].cp, exact: p[0].exact, top: p[0].san, pv: p[0].pv }); }
      const list = await candidates(at, { extra: [...new Set([...(B.get(pos(at))?.keys() || []), ...altsAt(A, at).map(x => x.san)])].slice(0, 8), natural: c.turn() !== me, alive }); if (!list || !alive()) return;
      nodes.set(pos(at), { best: list[0].cp, exact: list[0].exact, top: list[0].san, pv: list[0].pv }); const y = pane.scrollTop; paint(list); pane.scrollTop = y;
      if (c.turn() === me && last && !list[0].exact) { const t = await threat(at, list[0].cp, { last, alive }); if (t && alive()) { $('.xp>h3', pane.parentElement)?.insertAdjacentHTML('beforebegin', `<p class="thr">${esc(t.say.map(y => y[0]).join(' '))}</p>`); board.draw([...arrows(rows.slice(0, 1).map(r => r.uci).filter(Boolean)), ...arrows([t.u], 'red')]); } }
    } catch { if (alive()) { const e = $('.ev', pane); if (e) e.innerHTML = '<span>Движок не запустился. Ходы из вариантов доступны.</span>'; } }
  }
  function run() { // разыграть продолжение после разобранного хода
    const last = path.at(-1), ax = last && altAt(A, last.before, last.san); if (!ax) return; const L = ax.pv.slice(0, 5); let n = 0;
    const go = () => { const u = L[n++]; if (!u || dead) return; let m; try { m = new Chess(cur()).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { return; } push(m); if (L[n]) timer = setTimeout(go, 1300); }; go();
  }
  pane.onclick = e => {
    if (e.target.closest('[data-run]')) return run(); clearTimeout(timer);
    if (e.target.closest('[data-x2]')) return closeTop();
    if (e.target.closest('[data-u]')) { path.pop(); return draw(); } if (e.target.closest('[data-0]')) { path.length = 0; return draw(); }
    if (e.target.closest('[data-ask]') && now) { const s = new Chess(cur()).turn() === me ? 1 : -1; return ask({ fen: cur(), me, cp0: s * now[0].cp, best: now[0].pv, alts: now.slice(1, 3).filter(x => x.pv).map(x => ({ ...x, cp: s * x.cp })) }); }
    const m = e.target.closest('[data-m]')?.dataset.m; if (m) return play(m);
    if (e.target.closest('[data-r]')) { const best = Math.max(...rows.map(r => r.cp)), w = rows.map(r => Math.exp((Math.max(r.cp, -2000) - best) / 130)); let x = Math.random() * w.reduce((a, b) => a + b); play((rows.find((_, i) => (x -= w[i]) < 0) || rows[0]).san); }
  };
  board.onMove = m => push(m); board.onCancel = () => draw();
  const off = () => { if (dead) return; dead = true; clearTimeout(timer); if (onExit) cancel(); req++; stop(); pane.onclick = null; board.onMove = null; board.onCancel = null; pane.className = cls; };
  if (onExit) overlay(() => { off(); onExit(); }, { fen, title, ...where, path: [] });
  if (resume?.length) { const c = new Chess(fen); try { for (const s of resume) { const m = c.move(s); path.push({ san: m.san, fen: m.after, from: m.from, to: m.to, promotion: m.promotion, captured: m.captured, color: m.color, before: m.before }); } } catch { } }
  loadAlts(data).then(x => { A = x; if (!dead && Object.keys(x).length) draw(); });
  if (first) push(first); else draw(); return off;
}
// Если на картинке стрелкой показан ход ученика, а очередь соперника, отдаём ход ученику.
export function turnFor(fen, me, a) {
  const c = new Chess(fen), p = a?.[0] && c.get(a[0].slice(0, 2)); if (!p || p.color !== me || c.turn() === me || c.isCheck()) return { fen, flipped: false };
  const f = fen.split(' '); f[1] = me; f[3] = '-'; try { const x = new Chess(f.join(' ')); if (!x.isGameOver()) return { fen: x.fen(), flipped: true }; } catch { } return { fen, flipped: false };
}
