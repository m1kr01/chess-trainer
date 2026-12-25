// Очередь анализа: разбирает партии по одной в фоне, пока открыто приложение.
import { G, theoryBook, theory, saveAn } from './games.js';
import { analyse, summary, VER } from './review.js';
import { crew } from './engine.js';
export const R = { queue: [], cur: null, frac: 0, E: null, done: 0, total: 0, err: '', pace: 0 };
const subs = new Set(); export const onRun = f => { subs.add(f); return () => subs.delete(f); }; const ping = () => subs.forEach(f => f());
export const ready = id => { const a = G.an.get(id); return a?.v === VER ? a : null; };
let busy = false, turn = 0, lock = null;
export const bookPly = t => t ? t.ply + (t.end ? 1 : 0) : 0;
async function loop() {
  if (busy) return; busy = true; R.err = ''; const team = crew(); try { lock = await navigator.wakeLock?.request('screen'); } catch { }
  while (R.queue.length) {
    const id = R.queue.shift(), g = G.games.find(x => x.id === id), my = turn, nick = G.nick; if (!g || ready(id)) { R.done++; continue; }
    R.cur = id; R.frac = 0; R.E = null; ping(); const t0 = Date.now();
    try {
      let t = null; try { t = theory(g, await theoryBook(g.me)); } catch { }
      const E = await analyse(g, team.list, { alive: () => my === turn && nick === G.nick, step: (d, n, e) => { R.frac = Math.max(R.frac, d / n); R.E = e; ping(); } });
      if (nick === G.nick) { await saveAn({ id, v: VER, E, s: summary(g, E, bookPly(t)), bp: bookPly(t) }); R.done++; R.pace = R.pace ? R.pace * .7 + (Date.now() - t0) * .3 : Date.now() - t0; }
    } catch (e) { if (my === turn && nick === G.nick) { console.error(e); R.err = 'Движок не запустился. Проверь связь и попробуй ещё раз.'; R.queue = []; } else if (nick !== G.nick) R.queue = []; }
  }
  team.free(); lock?.release?.().catch(() => { }); lock = null; busy = false; R.cur = null; R.E = null; R.total = R.done = 0; ping();
}
export function many(ids) { const add = ids.filter(id => !ready(id) && !R.queue.includes(id) && id !== R.cur); if (!add.length) return; R.queue.push(...add); R.total += add.length; ping(); loop(); }
export function now(id) { // открытая партия важнее очереди
  if (ready(id) || R.cur === id) return; R.queue = R.queue.filter(x => x !== id); const old = R.cur; if (old) { R.queue.unshift(old); turn++; } R.queue.unshift(id); R.total = Math.max(R.total, R.done + R.queue.length); loop();
}
export function halt() { R.queue = []; turn++; ping(); }
