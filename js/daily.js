// Локальный список на один день. Ответы по-прежнему учитываются в общем S.quiz.
import { S, day, card, isDue } from './store.js';
import { pos } from './analyse.js';

const key = 'forpost-daily';
export function current() {
  try {
    const d = JSON.parse(localStorage.getItem(key));
    if (d?.date === day() && d.reset === S.reset && Array.isArray(d.keys) &&
        d.keys.length === 5 && Number.isInteger(d.at) && d.at >= 0 && d.at <= 5 &&
        Number.isInteger(d.right) && d.right >= 0 && d.right <= d.at) return d;
  } catch {}
}
export function saveDaily(d) {
  try { localStorage.setItem(key, JSON.stringify(d)); } catch {}
}
export function dailyList(pool) {
  const prior = current(), byKey = new Map(pool.map(q => [q.key, q]));
  if (prior && prior.keys.every(k => byKey.has(k)))
    return { list: prior.keys.map(k => byKey.get(k)), session: prior };
  const seen = new Set(), list = [], today = day();
  function take(items, until) {
    for (const q of items) {
      if (list.length >= until) break;
      const p = pos(q.fen);
      if (!seen.has(p)) { seen.add(p); list.push(q); }
    }
  }
  const due = q => !S.quiz[q.key]?.due || S.quiz[q.key].due <= today;
  const rank = q => !due(q) ? 4 : S.quiz[q.key]?.last === false ? 0 :
    S.quiz[q.key] ? 1 : q.line && isDue(card(q.d.id, q.line.id)) ? 2 : 3;
  const ordered = pool.map(q => ({ q, r: rank(q), tie: Math.random() }))
    .sort((a,b) => a.r - b.r || a.tie - b.tie).map(x => x.q);
  take(ordered.filter(q => q.was && due(q)), 2);
  take(ordered.filter(q => !q.was), 5);
  take(ordered, 5);
  const session = { date: today, reset: S.reset, keys: list.map(q => q.key), at: 0, right: 0 };
  saveDaily(session);
  return { list, session };
}
