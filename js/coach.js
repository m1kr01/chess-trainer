// Гамбит, конь-тренер: рисунок, настроение и чтение вслух по нажатию.
import { S } from './store.js';
import { icon, toast } from './ui.js';
import { speak, hush, talking } from './speech.js';
const art = `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="60" fill="#5f9171"/><path d="M0 60a60 60 0 0 0 120 0z" fill="#4c7d5e"/><clipPath id="cc"><circle cx="60" cy="60" r="60"/></clipPath><g clip-path="url(#cc)">
<path d="M22 126c0-22 16-34 38-34s38 12 38 34z" fill="#e2402b"/><path d="M44 92l16 14 16-14-4 18H48z" fill="#fff"/><path d="M55 101h10l3 22H52z" fill="#17302a"/>
<g class="hd"><path class="ear" d="M37 38C28 26 29 12 34 8c8 4 14 13 15 24z" fill="#efe3cb"/><path class="ear r" d="M83 38c9-12 8-26 3-30-8 4-14 13-15 24z" fill="#d9c8a7"/><path d="M37 32c-4-7-4-14-2-18 5 4 8 9 9 14z" fill="#e59a8b"/><path d="M83 32c4-7 4-14 2-18-5 4-8 9-9 14z" fill="#d98878"/>
<path d="M60 20c19 0 28 13 27 29-1 12-4 17-5 26-1 14-9 23-22 23s-21-9-22-23c-1-9-4-14-5-26-1-16 8-29 27-29z" fill="#f7eeda"/><path d="M60 20c19 0 28 13 27 29-1 12-4 17-5 26-1 14-9 23-22 23 9-8 12-20 12-38S69 28 60 20z" fill="#e4d5b6"/>
<path d="M38 74c0-9 10-13 22-13s22 4 22 13c0 15-8 25-22 25S38 89 38 74z" fill="#e8b79c"/><ellipse cx="51" cy="73" rx="3" ry="4" fill="#7b4636"/><ellipse cx="69" cy="73" rx="3" ry="4" fill="#7b4636"/>
<g class="mo"><path class="m0" d="M50 86q10 7 20 0" fill="none" stroke="#7b4636" stroke-width="3" stroke-linecap="round"/><g class="m1"><path d="M49 83h22q-1 12-11 12t-11-12z" fill="#7b2f28"/><path d="M52 83h16v3.500H52z" fill="#fff"/></g></g>
<path d="M60 12c-14-4-24 4-26 18 6-5 10-6 14-5-1 5 0 9 3 13 1-6 4-9 8-10 0 5 2 9 6 12 0-7 2-11 6-13 5 1 9 4 13 8C84 20 76 8 60 12z" fill="#17503a"/>
<g class="ey"><ellipse cx="47" cy="50" rx="7.500" ry="8.500" fill="#fff"/><ellipse cx="73" cy="50" rx="7.500" ry="8.500" fill="#fff"/><g class="pu"><circle cx="48.500" cy="51" r="4.600" fill="#17302a"/><circle cx="71.500" cy="51" r="4.600" fill="#17302a"/><circle cx="50" cy="49" r="1.600" fill="#fff"/><circle cx="73" cy="49" r="1.600" fill="#fff"/></g></g>
<g class="hy" fill="none" stroke="#17302a" stroke-width="3.500" stroke-linecap="round"><path d="M41 51q6-8 12 0"/><path d="M67 51q6-8 12 0"/></g><g class="br" fill="none" stroke="#17302a" stroke-width="3" stroke-linecap="round"><path d="M40 40l12-3"/><path d="M80 40l-12-3"/></g>
</g></g></svg>`;
// mood: '' | happy | oops | think
export const coach = (mood = '') => `<button class="coach${S.set.coach === false ? ' plain' : ''}" data-coach data-mood="${mood}" aria-label="Прочитать вслух">${S.set.coach === false ? '' : art.replaceAll('cc', 'c' + Math.random().toString(36).slice(2, 7))}<span class="spk">${icon('voice')}</span></button>`;
const linesOf = b => [b.closest('[data-say]') || b.parentElement].flatMap(r => [...r.querySelectorAll('h2,h3,p')].filter(e => { const q = e.closest('[data-mute],.eng,.vd,.reply,.xp'); return !(q && r.contains(q)) && e.offsetParent; })).map(e => { if (e.dataset.v) return e.dataset.v.split('|'); const x = e.cloneNode(true); x.querySelectorAll('small,button,svg').forEach(y => y.remove()); return x.textContent.trim(); }).flat().filter(Boolean);
export async function read(root, quiet) { const b = root?.querySelector?.('[data-coach]') || root; if (!b) return; const r = await speak(linesOf(b)); if (r !== 'ok' && !quiet) toast(r === 'none' ? 'Для этого текста записи нет.' : 'Озвучка не загрузилась. Проверь интернет.'); }
export const autoRead = root => { if (S.set.auto) read(root, true); };
addEventListener('click', e => { const b = e.target.closest?.('[data-coach]'); if (b) { if (talking()) hush(); else read(b); } });
