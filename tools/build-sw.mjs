// Собирает app/sw.js: список файлов для работы без интернета и версию по их содержимому.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {root} from './lib.mjs';
const app=path.join(root,'app'),ls=d=>fs.readdirSync(path.join(app,d)).map(f=>d+'/'+f),ix=JSON.parse(fs.readFileSync(path.join(app,'data/index.json')));
const files=['index.html','manifest.webmanifest','data/index.json','audio/index.json',...['css','js','fonts','icons','vendor'].flatMap(ls).filter(f=>!/asm\.js|LICENSE/.test(f)),...ix.openings.flatMap(o=>[`data/openings/${o.id}.json`,`data/alts/${o.id}.json`]),...ix.endgames.map(e=>`data/endgames/${e.id}.json`)];
const html=path.join(app,'index.html'),template=fs.readFileSync(html,'utf8').replace(/<meta name="build" content="[a-f0-9]+">/,'<meta name="build" content="BUILD">');
const h=crypto.createHash('sha256');for(const f of files)h.update(f).update(f==='index.html'?template:fs.readFileSync(path.join(app,f)));const v=h.digest('hex').slice(0,12);
fs.writeFileSync(html,template.replace('content="BUILD"', 'content="'+v+'"'));
fs.writeFileSync(path.join(app,'sw.js'),`// Создан tools/build-sw.mjs, руками не править.
const CACHE = 'forpost-${v}', FONTS = 'forpost-fonts', VOICE = 'forpost-voice-1'; // VOICE сменить при новом голосе
const FILES = ${JSON.stringify(['./',...files])};
addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('forpost-') && ![CACHE, FONTS, VOICE].includes(k)).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return; const u = new URL(e.request.url), font = /^fonts\\.(googleapis|gstatic)\\.com$/.test(u.hostname);
  if (u.searchParams.has('check-version')) return;
  if (u.origin !== location.origin && !font) return;
  e.respondWith((async () => {
    const c = await caches.open(font ? FONTS : u.pathname.endsWith('.mp3') ? VOICE : CACHE), hit = await c.match(e.request, { ignoreSearch: !font }); if (hit) return hit;
    const r = await fetch(e.request); if (r.ok || (font && r.type === 'opaque')) c.put(e.request, r.clone()); return r;
  })());
});
`);console.log('версия',v,'файлов',files.length);
