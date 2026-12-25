// Stockfish в отдельном потоке. Запросы выполняются по одному; новый запрос прерывает текущий поиск.
// Сначала быстрый движок (WebAssembly), если он не запустился, запасной на обычном JavaScript.
const FILES = [['vendor/stockfish-19-lite-single.js', 25000], ['vendor/stockfish-19-asm.js', 60000]];
const wasm = (() => { try { return !!new WebAssembly.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])); } catch { return false; } })();
export function engine() {
  let w = null, ready = null, cur = null, chain = Promise.resolve();
  const boot = () => ready ||= (wasm ? FILES : FILES.slice(1)).reduce((p, f) => p.catch(() => start(...f)), Promise.reject()).catch(e => { ready = null; throw e; });
  function start(file, limit) {
    return new Promise((res, rej) => {
      const me = new Worker(file), die = e => { clearTimeout(t); me.terminate(); if (w === me) { ready = null; cur?.rej(e); cur = null; } rej(e); }, t = setTimeout(() => die(new Error('Движок не ответил')), limit);
      w = me; me.onerror = e => { e.preventDefault?.(); die(new Error('Движок остановился')); };
      me.onmessage = e => {
        const l = String(e.data);
        if (l === 'uciok') { me.postMessage('isready'); return; }
        if (l === 'readyok' && !cur) { clearTimeout(t); res(); return; }
        if (!cur) return;
        const m = l.match(/multipv (\d+) .*?score (cp|mate) (-?\d+).* pv (.+)/);
        if (m && !/(lower|upper)bound/.test(l)) cur.out[m[1] - 1] = { cp: m[2] === 'cp' ? +m[3] : m[3] > 0 ? 30000 - m[3] : -30000 - m[3], pv: m[4].trim().split(' ') };
        if (l.startsWith('bestmove')) { const c = cur; cur = null; c.res({ best: l.split(' ')[1], lines: c.out, cut: c.cut }); }
      };
      me.postMessage('uci');
    });
  }
  const stop = () => { if (cur) { cur.cut = true; w.postMessage('stop'); } };
  // оценка cp — с точки зрения стороны, чей ход. low: фоновый запрос, чужой поиск не прерывает (если прервали его самого, в ответе cut)
  function think(fen, { go = 'movetime 600', pv = 1, skill = 20, low = false } = {}) {
    if (!low) stop();
    const run = async () => { await boot(); return new Promise((res, rej) => { cur = { res, rej, out: [] }; w.postMessage('setoption name Skill Level value ' + skill); w.postMessage('setoption name MultiPV value ' + pv); w.postMessage('position fen ' + fen); w.postMessage('go ' + go); }); };
    return chain = chain.then(run, run);
  }
  return { think, stop, warm: () => boot().catch(() => { }), kill: () => { w?.terminate(); cur?.rej(new Error('Анализ остановлен')); cur = w = ready = null; } };
}
const main = engine();
export const { think, stop, warm } = main;
export const LEVELS = [{ name: 'Новичок', skill: 0, go: 'depth 2' }, { name: 'Любитель', skill: 5, go: 'depth 5' }, { name: 'Разрядник', skill: 11, go: 'depth 9' }, { name: 'Мастер', skill: 20, go: 'movetime 700' }];
// Движки для разбора партий: на компьютере отдельные потоки, на телефоне общий, чтобы не занимать память.
export function crew() {
  const n = matchMedia('(pointer:fine)').matches ? Math.min(3, (navigator.hardwareConcurrency || 2) >> 2) : 0, own = Array.from({ length: n }, engine);
  return { list: own.length ? own : [main], shared: !own.length, free: () => own.forEach(e => e.kill()) };
}
