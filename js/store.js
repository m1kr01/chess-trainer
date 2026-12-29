// Прогресс: хранится в браузере и, если доступно, в базе страницы (одинаковый на телефоне и компьютере).
const KEY = 'forpost-v1', GAPS = [0, 1, 3, 7, 16, 35, 90];
const blank = () => ({ v: 1, cards: {}, drills: {}, quiz: {}, days: {}, fav: {}, set: { t: 0, pieces: 'cburnett', board: 'green', coords: 'in', text: 'norm', sound: true, level: 2, coach: true, auto: false, rate: 1 }, reset: 0 });
const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}, whole = j => { const b = blank(), rows = o => Object.fromEntries(Object.entries(obj(o)).filter(([, x]) => x && typeof x === 'object')); for (const k of ['cards', 'drills', 'quiz', 'fav']) b[k] = rows(j[k]); b.days = obj(j.days); b.set = { ...b.set, ...obj(j.set) }; b.reset = +j.reset || 0; return b; }; // повреждённый раздел не мешает остальным
export let S = blank();
try { const j = JSON.parse(localStorage.getItem(KEY)); if (j?.v === 1) S = whole(j); } catch { }

export const day = (shift = 0) => { const d = new Date(); d.setDate(d.getDate() + shift); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export let sync = 'local'; // local | on | error
let ref = null, timer = null, busy = false, again = false; const subs = new Set();
export const onSync = f => { subs.add(f); return () => subs.delete(f); };
const ping = () => subs.forEach(f => f());

function merge(a, b) { // по каждой записи побеждает более поздняя
  const r = blank(); r.reset = Math.max(a.reset || 0, b.reset || 0);
  for (const k of ['cards', 'drills', 'fav', 'quiz']) for (const s of [a, b]) for (const [id, x] of Object.entries(s[k] || {})) if (x.t > r.reset && (!r[k][id] || x.t > r[k][id].t)) r[k][id] = x;
  for (const s of [a, b]) if (s.reset === r.reset) for (const [d, n] of Object.entries(s.days || {})) r.days[d] = Math.max(r.days[d] || 0, n);
  r.set = { ...r.set, ...((b.set?.t || 0) > (a.set?.t || 0) ? b.set : a.set) }; return r;
}
const local = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); full = false; } catch { full = true; ping(); } };
export let full = false; // браузер не дал записать прогресс
export function backup() { return JSON.stringify({ forpost: 'progress', ...S }); }
export function restore(text) { const j = JSON.parse(text); if (j?.forpost !== 'progress' || j.v !== 1) throw new Error('не копия'); const nick = S.set.nick; S = merge(S, whole(j)); if (nick) S.set.nick = nick; save(); }
export function save() { local(); clearTimeout(timer); timer = setTimeout(push, 1200); }
async function push() {
  if (!ref) return; if (busy) { again = true; return; } busy = true;
  try { const snap = await ref.get(); if (snap.exists) S = merge(S, JSON.parse(snap.data().json)); local(); await ref.set({ json: JSON.stringify(S), at: Date.now() }); sync = 'on'; } catch { sync = 'error'; }
  busy = false; ping(); if (again) { again = false; push(); }
}
export async function connect() {
  try {
    if (!window.claude?.use) return;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); const id = await user?.id(); if (!db || !id) return;
    ref = db.doc(`data/users/${id}/progress`); await push();
  } catch { sync = 'error'; ping(); }
}
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && timer) { clearTimeout(timer); push(); } });

const mark = () => { S.days[day()] = (S.days[day()] || 0) + 1; };
export const card = (o, l) => S.cards[o + '/' + l];
export const isDue = c => c && c.box > 0 && c.due <= day();
export function grade(o, l, errors) { // errors: число ошибок и подсказок за проход
  const id = o + '/' + l, c = S.cards[id] || { box: 0, runs: 0 }; let { box } = c, due = c.due;
  if (errors > 1) { box = 1; due = day(1); }
  else if (errors === 1) { box = Math.max(1, box - 1); due = day(GAPS[box]); }
  else if (!box || due <= day()) { box = Math.min(box + 1, GAPS.length - 1); due = day(GAPS[box]); }
  S.cards[id] = { box, due, runs: (c.runs || 0) + 1, t: Date.now() }; mark(); save(); return S.cards[id];
}
export function drillDone(id, ok) { const d = S.drills[id] || { ok: 0, tries: 0 }; S.drills[id] = { ok: d.ok + (ok ? 1 : 0), tries: d.tries + 1, t: Date.now() }; if (ok) mark(); save(); }
export function quizDone(k, ok) { const q = S.quiz[k] || { ok: 0, no: 0 }, late = !q.due || q.due <= day(), box = ok ? Math.min((q.box || 0) + (late ? 1 : 0), GAPS.length - 1) : 0; S.quiz[k] = { ok: q.ok + (ok ? 1 : 0), no: q.no + (ok ? 0 : 1), last: ok, box, due: ok ? (late ? day(GAPS[box]) : q.due) : day(), t: Date.now() }; mark(); save(); }
export function toggleFav(id) { const on = !S.fav[id]?.on; S.fav[id] = { on, t: Date.now() }; save(); return on; }
export const isFav = id => !!S.fav[id]?.on;
export function setting(k, v) { S.set[k] = v; S.set.t = Date.now(); save(); }
export function resetAll() { const set = S.set; S = blank(); S.set = set; S.reset = Date.now(); save(); }
export function streak() { let n = 0, i = S.days[day()] ? 0 : -1; while (S.days[day(i)]) { n++; i--; } return n; }
