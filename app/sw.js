// Создан tools/build-sw.mjs, руками не править.
const CACHE = 'forpost-79d4953b3d87', FONTS = 'forpost-fonts';
const FILES = ["./","index.html","manifest.webmanifest","data/index.json","css/app.css","css/pieces.css","js/analyse.js","js/app.js","js/board.js","js/coach.js","js/engine.js","js/explore.js","js/kpk.js","js/lesson.js","js/play.js","js/player.js","js/quiz.js","js/speech.js","js/store.js","js/ui.js","icons/180.png","icons/192.png","icons/512.png","vendor/chess.js","vendor/chessground.base.css","vendor/chessground.min.js","vendor/stockfish-19-lite-single.js","vendor/stockfish-19-lite-single.wasm","data/openings/italian.json","data/openings/ruy-lopez.json","data/openings/scotch.json","data/openings/vienna.json","data/openings/alapin.json","data/openings/london.json","data/openings/queens-gambit.json","data/openings/catalan.json","data/openings/english.json","data/openings/caro-kann.json","data/openings/french.json","data/openings/scandinavian.json","data/openings/najdorf.json","data/openings/dragon.json","data/openings/qgd.json","data/openings/slav.json","data/openings/kings-indian.json","data/openings/nimzo-indian.json","data/openings/grunfeld.json","data/endgames/mate-queen.json","data/endgames/mate-rook.json","data/endgames/mate-two-bishops.json","data/endgames/mate-bishop-knight.json"];
addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('forpost-') && k !== CACHE && k !== FONTS).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return; const u = new URL(e.request.url), font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (u.origin !== location.origin && !font) return;
  e.respondWith((async () => {
    const c = await caches.open(font ? FONTS : CACHE), hit = await c.match(e.request, { ignoreSearch: !font }); if (hit) return hit;
    const r = await fetch(e.request); if (r.ok || (font && r.type === 'opaque')) c.put(e.request, r.clone()); return r;
  })());
});
