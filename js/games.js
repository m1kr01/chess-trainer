// Партии с chess.com: загрузка по нику, хранение на устройстве, сравнение с вариантами тренажёра.
import { Chess } from './board.js';
import { S, isFav, setting } from './store.js';
import { book, pos } from './analyse.js';
import { index, load } from './app.js';
import { openingName } from './names.js';
import { voiceKey } from './speech.js';

// ---------- хранилище (IndexedDB, а если его нет, память)
const ram = new Map(); let dbp = null;
const db = () => dbp ||= new Promise(res => { try { const r = indexedDB.open('forpost-games', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null); } catch { res(null); } });
const tx = async (mode, f) => { const d = await db(); if (!d) return f(null); return new Promise((res, rej) => { const t = d.transaction('kv', mode), out = f(t.objectStore('kv')); t.oncomplete = () => res(out?.result ?? out); t.onerror = t.onabort = () => rej(t.error); }); };
class Full extends Error { }
const put = pairs => tx('readwrite', s => { for (const [k, v] of pairs) s ? s.put(v, k) : ram.set(k, v); }).catch(() => { throw new Full(); });
const all = pre => tx('readonly', s => s ? s.getAll(IDBKeyRange.bound(pre, pre + '\uffff')) : [...ram].filter(([k]) => k.startsWith(pre)).map(x => x[1]));
const wipe = pre => tx('readwrite', s => { if (s) s.delete(IDBKeyRange.bound(pre, pre + '\uffff')); else for (const k of ram.keys()) if (k.startsWith(pre)) ram.delete(k); });

export const G = { nick: '', games: [], an: new Map(), meta: null, loading: false, left: false, err: '' }; // открытый профиль
const subs = new Set(); export const onGames = f => { subs.add(f); return () => subs.delete(f); }; const ping = () => subs.forEach(f => f());
export const cleanNick = s => s.trim().replace(/^.*chess\.com\/(?:[a-z]{2}\/)?member\//i, '').replace(/[?#/].*$/, '').replace(/^@/, '').toLowerCase();

const API = 'https://api.chess.com/pub/player/';
class Miss extends Error { }
async function get(u, again = 2) {
  const r = await fetch(u, { signal: AbortSignal.timeout(25000), cache: 'no-cache' }).catch(e => { if (again) return null; throw e; });
  if (r?.status === 404 || r?.status === 410) throw new Miss();
  if (!r || r.status === 429 || r.status >= 500) { if (!again) throw new Error('сеть'); await new Promise(x => setTimeout(x, 1500)); return get(u, again - 1); }
  if (!r.ok) throw new Error(r.status); return r.json();
}
const sec = t => t.split(':').reduce((a, x) => a * 60 + +x, 0);
export function parse(j, nick) { // запись партии без лишнего
  if (j.rules !== 'chess' || !j.pgn || /\[SetUp "1"\]/.test(j.pgn)) return null;
  const me = j.white.username.toLowerCase() === nick ? 'w' : 'b', a = me === 'w' ? j.white : j.black, b = me === 'w' ? j.black : j.white, body = j.pgn.slice(j.pgn.lastIndexOf(']\n') + 1), m = [], ck = [];
  for (const [t] of body.matchAll(/\{[^}]*\}|[^\s{}]+/g)) { if (t[0] === '{') { const c = /%clk ([\d:.]+)/.exec(t); if (c) ck[m.length - 1] = Math.round(sec(c[1]) * 10) / 10; } else if (!/^(\d+\.+|\$\d+|1-0|0-1|1\/2-1\/2|\*)$/.test(t)) m.push(t.replace(/^\d+\.+/, '')); }
  if (m.length < 2) return null; const [base, inc] = j.time_control.includes('/') ? [0, 0] : j.time_control.split('+').map(Number);
  return { id: /game\/(\w+)\/([\w-]+)/.exec(/\[Link "([^"]+)"/.exec(j.pgn)?.[1] || j.url)?.slice(1).join('') || String(j.uuid).replace(/[^\w-]/g, ''), url: /^https:\/\//.test(j.url) ? j.url : '', end: j.end_time, start: j.start_time || (/\[UTCDate "([\d.]+)"\]/.exec(j.pgn) ? Date.parse(/\[UTCDate "([\d.]+)"\]/.exec(j.pgn)[1].replace(/\./g, '-') + 'T' + (/\[UTCTime "([\d:]+)"\]/.exec(j.pgn)?.[1] || '00:00:00') + 'Z') / 1000 : 0), cls: j.time_class, base, inc: inc || 0, rated: j.rated, me, my: +a.rating || 0, op: +b.rating || 0, who: b.username, res: a.result === 'win' ? 1 : b.result === 'win' ? 0 : .5, why: a.result === 'win' ? b.result : a.result, eco: /openings\/([^"]+)"/.exec(j.pgn)?.[1] || '', m: m.join(' '), ck: ck.length === m.length ? ck : null, fen: j.fen };
}
const twin = g => `${g.end}|${g.who}|${g.m}`; // одна и та же партия могла прийти с разными номерами
const PACK = 300, statsOf = s => Object.fromEntries(['rapid', 'blitz', 'bullet', 'daily'].filter(k => s['chess_' + k]).map(k => [k, { now: s['chess_' + k].last?.rating, best: s['chess_' + k].best?.rating }]));
async function pull(n, more) { // свежие месяцы, затем более старые, пока не наберётся n партий
  const base = API + encodeURIComponent(n), first = !G.meta;
  const [prof, stats, arch] = await Promise.all([get(base), get(base + '/stats').catch(() => ({})), get(base + '/games/archives')]); if (G.nick !== n) return;
  const months = arch.archives.reverse(), done = new Set(G.meta?.done || []), have = new Map(G.games.map(g => [g.id, g])), twins = new Set(G.games.map(twin)), goal = first ? PACK : more ? have.size + PACK : 0; let skipped = G.meta?.skipped || 0;
  for (let i = 0; i < months.length; i++) {
    const u = months[i], fresher = G.meta && u >= G.meta.newest; if (i > 0 && (done.has(u) || (!fresher && have.size >= goal))) continue;
    const js = (await get(u)).games; if (G.nick !== n) return; const fresh = [];
    for (const j of js) { let g = null; try { g = parse(j, n); } catch { } if (!g) { skipped += i ? 1 : 0; continue; } if (!have.has(g.id) && !twins.has(twin(g))) { have.set(g.id, g); twins.add(twin(g)); fresh.push(g); } }
    if (i > 0) done.add(u); await put(fresh.map(g => [`g|${n}|${g.id}`, g])); G.games = [...have.values()].sort((a, b) => b.end - a.end); ping();
  }
  G.left = months.some((u, i) => i > 0 && !done.has(u));   G.meta = { n, name: prof.url?.split('/').pop() || prof.username, pic: prof.avatar || '', joined: prof.joined, at: Date.now(), done: [...done], newest: months[0] || '', skipped, left: G.left, stats: statsOf(stats), tactics: stats.tactics?.highest?.rating };
  await put([['m|' + n, G.meta]]);
}
export async function refresh(more = false) {
  if (!G.nick || G.loading) return; const n = G.nick; G.loading = true; G.err = ''; ping();
  try { await pull(n, more); } catch (e) { console.warn(e); if (G.nick === n) G.err = e instanceof Miss ? 'miss' : e instanceof Full ? 'disk' : 'net'; }
  G.loading = false; if (G.nick !== n) return; ping();
}
let opening = null;
export function open(n = S.set.nick) { // профиль из памяти устройства, затем обновление с сайта
  if (!n) return Promise.resolve(); if (opening && G.nick === n) return opening;
  Object.assign(G, { nick: n, games: [], an: new Map(), meta: null, left: false, err: '', loading: false });
  return opening = (async () => { try { const [m, gs, an] = await Promise.all([all('m|' + n), all(`g|${n}|`), all(`a|${n}|`)]); if (G.nick !== n) return; G.meta = m.find(x => x.n === n) || null; for (const a of an) G.an.set(a.id, a); const one = new Map(), extra = []; for (const g of gs) { const k = twin(g), o = one.get(k); if (!o) one.set(k, g); else if (G.an.has(g.id) && !G.an.has(o.id)) { one.set(k, g); extra.push(o); } else extra.push(g); } // из двойников остаётся тот, у которого есть разбор
      G.games = [...one.values()].sort((a, b) => b.end - a.end); G.left = !!G.meta?.left; for (const g of extra) G.an.delete(g.id); if (extra.length) await tx('readwrite', s => { for (const g of extra) for (const t of 'ga') s ? s.delete(`${t}|${n}|${g.id}`) : ram.delete(`${t}|${n}|${g.id}`); }); } catch (e) { console.warn(e); } ping(); })();
}
export async function connectNick(raw) { const n = cleanNick(raw); if (!/^[\w-]{2,40}$/.test(n)) { G.err = 'miss'; ping(); return false; } await open(n); await refresh(); if (G.err === 'miss' || (G.err && !G.games.length)) { const e = G.err; opening = null; G.nick = ''; G.err = e; ping(); return false; } setting('nick', n); return true; }
// ---------- партии из файла: PGN с chess.com, ответ его API или файл Форпоста
const CODES = [[/checkmate/, 'checkmated'], [/resign/, 'resigned'], [/abandon/, 'abandoned'], [/timeout vs|insufficient.*time|time.*insufficient/, 'timevsinsufficient'], [/on time/, 'timeout'], [/repetition/, 'repetition'], [/stalemate/, 'stalemate'], [/insufficient/, 'insufficient'], [/50/, '50move'], [/agree/, 'agreed']];
export function fromPgn(text) { // несколько партий подряд -> записи в виде ответа chess.com
  return text.replace(/\r/g, '').split(/\n(?=\[Event )/).map(t => {
    const h = Object.fromEntries([...t.matchAll(/^\[(\w+) "(.*)"\]$/gm)].map(m => [m[1], m[2]])); if (!h.White || !h.Black || !h.Result || h.Result === '*' || h.Variant) return null;
    const tc = h.TimeControl || '-', [b, i] = tc.split('+').map(Number), total = b + 40 * (i || 0), cls = tc.includes('/') || !(b > 0) ? 'daily' : total < 180 ? 'bullet' : total < 600 ? 'blitz' : 'rapid', at = (d, c) => d ? Date.parse(d.replace(/\./g, '-') + 'T' + (c || '00:00:00') + 'Z') / 1000 : 0;
    const why = CODES.find(c => c[0].test((h.Termination || '').toLowerCase()))?.[1] || (h.Result === '1/2-1/2' ? 'agreed' : 'resigned'), r = { '1-0': ['win', why], '0-1': [why, 'win'] }[h.Result] || [why, why], start = at(h.UTCDate || h.Date, h.UTCTime || h.StartTime), end = at(h.EndDate, h.EndTime) || start;
    return { rules: 'chess', pgn: t, url: h.Link || '', uuid: 'file' + voiceKey(end + h.White + '|' + h.Black + t.slice(t.lastIndexOf(']\n') + 1)), time_control: tc === '-' ? '0' : tc, time_class: cls, rated: true, start_time: start, end_time: end, fen: h.CurrentPosition || '', white: { username: h.White, rating: +h.WhiteElo || 1200, result: r[0] }, black: { username: h.Black, rating: +h.BlackElo || 1200, result: r[1] } };
  }).filter(Boolean);
}
export async function importFiles(files, nick = '') { // {n, add} или {err}
  let raw = [], pack = null; for (const f of files) { const t = await f.text(); try { const j = JSON.parse(t); if (j.forpost) pack = j; raw.push(...(j.games || [])); } catch { raw.push(...fromPgn(t)); } }
  if (!raw.length) return { err: 'В файле нет партий. Нужен файл PGN с chess.com.' };
  const who = new Map(); for (const j of raw) for (const p of [j.white, j.black]) { const k = p.username.toLowerCase(); who.set(k, (who.get(k) || 0) + 1); }
  let n = pack?.nick || cleanNick(nick); if (!who.has(n)) { const [a, b] = [...who].sort((x, y) => y[1] - x[1]); if (n || (b && a[1] === b[1])) return { err: n ? `В файле нет партий игрока ${n}.` : 'Непонятно, кто из игроков ты. Впиши ник и выбери файл ещё раз.' }; n = a[0]; }
  if (G.nick !== n) { opening = null; await open(n); } const have = new Map(G.games.map(g => [g.id, g])), twins = new Set(G.games.map(twin)), fresh = [];
  for (const j of raw) { let g = null; try { if (j.fen === '') { const c = new Chess(); c.loadPgn(j.pgn); j.fen = c.fen(); } g = parse(j, n); } catch { } if (g && who.get(n) && [j.white, j.black].some(p => p.username.toLowerCase() === n) && !have.has(g.id) && !twins.has(twin(g))) { have.set(g.id, g); twins.add(twin(g)); fresh.push(g); } }
  await put(fresh.map(g => [`g|${n}|${g.id}`, g])); G.games = [...have.values()].sort((a, b) => b.end - a.end); if (!G.games.length) return { err: 'В файле нет обычных партий.' };
  const last = new Date(G.games[0].end * 1000), mine = raw.flatMap(j => [j.white, j.black]).find(p => p.username.toLowerCase() === n), s = pack?.stats, pr = pack?.profile, old = G.meta;
  G.meta = { done: [], skipped: 0, left: false, stats: {}, ...old, n, name: pr?.url?.split('/').pop() || old?.name || mine?.username || n, pic: pr?.avatar || old?.pic || '', at: Date.now(), newest: old?.newest || `${API}${n}/games/${last.getUTCFullYear()}/${String(last.getUTCMonth() + 1).padStart(2, '0')}`, ...(s ? { stats: statsOf(s), tactics: s.tactics?.highest?.rating } : {}) };
  G.err = ''; await put([['m|' + n, G.meta]]); setting('nick', n); ping(); return { n, add: fresh.length };
}
export async function forget() { const n = G.nick; setting('nick', ''); opening = null; Object.assign(G, { nick: '', games: [], an: new Map(), meta: null, err: '', loading: false }); for (const p of [`g|${n}|`, `a|${n}|`]) await wipe(p); await wipe('m|' + n); }
export const stale = () => !G.meta || Date.now() - G.meta.at > 6e5;
export async function saveAn(a) { G.an.set(a.id, a); await put([[`a|${G.nick}|${a.id}`, a]]).catch(() => { G.err = 'disk'; }); ping(); }
const london = m => /^d4 /.test(m) && (w => w.includes('Bf4') && !w.includes('c4') && !w.includes('Nc3'))(m.split(' ').filter((_, i) => i % 2 === 0).slice(0, 4)); // chess.com часто зовёт её «Zukertort» или «Indian Game»
export const name = g => openingName(london(g.m) ? 'London-System' : g.eco);

// ---------- сравнение с вариантами тренажёра
const books = {}; const trie = new Map();
export const theoryBook = side => books[side] ||= (async () => { // позиция -> [{d, x}] по всем дебютам этого цвета
  const ds = await Promise.all(index.openings.filter(o => o.side[0] === side).map(o => load('openings', o.id))), B = new Map();
  for (const d of ds) { for (const [k, x] of book(d)) { if (!B.has(k)) B.set(k, []); B.get(k).push({ d, x }); } await new Promise(r => setTimeout(r)); } return B;
})().catch(e => { delete books[side]; throw e; });
const okMoves = x => [...x].filter(([, y]) => !/^\?/.test(y.q || '')).map(([m]) => m);
export function theory(g, B) { // где партия разошлась с вариантами: {o, ply, by, want, line, end, bad}
  const ms = g.m.split(' ').slice(0, 36); let c = null, key = '', hit = null, slip = null;
  for (let i = 0; i <= ms.length; i++) {
    let k = trie.get(key); if (k === undefined) { if (!c) { c = new Chess(); for (let j = 0; j < i; j++) c.move(ms[j]); } k = pos(c.fen()); trie.set(key, k); } else c = null;
    const h = B.get(k); if (h) { hit = { i, h }; const q = h.map(y => y.x.get(ms[i])).find(Boolean)?.q; if (!slip && q && /^\?/.test(q) && (i % 2 ? 'b' : 'w') === g.me) slip = { ply: i, q }; }
    if (i === ms.length) break; if (c) c.move(ms[i]); key += ' ' + ms[i];
  }
  if (!hit || hit.i < 3) return null; const mv = ms[hit.i], order = hit.h.map(y => ({ ...y, n: (y.x.has(mv) ? 1e4 : 0) + (isFav(y.d.id) ? 100 : 0) + [...y.x.values()].reduce((a, v) => a + v.lines.length, 0) })).sort((a, b) => b.n - a.n)[0], known = order.x.get(mv), want = okMoves(order.x);
  return { o: order.d.id, name: order.d.name, ply: hit.i, by: (hit.i % 2 ? 'b' : 'w') === g.me ? 'me' : 'op', want: want.slice(0, 3), note: order.x.get(want[0])?.n || '', line: (known || order.x.get(want[0]) || [...order.x.values()][0]).lines[0].id, end: !!known || !mv || !want.length, bad: slip };
}
