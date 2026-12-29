// Озвучка заранее записанными файлами (audio/<ключ>.mp3). Ключ считается от произносимого текста.
import { S } from './store.js';
const F = { a: 'а', b: 'бэ', c: 'цэ', d: 'дэ', e: 'е', f: 'эф', g: 'жэ', h: 'аш' }, P = { 'Кр': 'король', 'Ф': 'ферзь', 'Л': 'ладья', 'С': 'слон', 'К': 'конь' }, N = ['ноль', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь'];
const L = '(^|[^A-Za-zА-Яа-яё])', pc = '(Кр|Ф|Л|С|К)';
export function spoken(t) { // «9...Кxe5» читается «конь берёт на е пять»
  return t.replace(/10-м/g, 'десятом').replace(/15-м/g, 'пятнадцатом').replace(/16-го/g, 'шестнадцатого').replace(/19-го/g, 'девятнадцатого').replace(/6–9 ходов/g, 'девять ходов').replace(/6–9 хода/g, 'девятого хода').replace(/50 ходов/g, 'пятидесяти ходов').replace(/, 1924/g, ', тысяча девятьсот двадцать четвёртый год').replace(/33 хода/g, 'тридцать три хода').replace(/W/g, 'дабл ю')
    .replace(/(^|[^\d.a-h])\d+\.(\.\.)?(?=\s?(0-0|[КФЛС][рa-hx1-8]|[a-h][x1-8]))/g, '$1 ').replace(/\.\.\./g, ' ').replace(/0-0-0/g, 'длинная рокировка').replace(/0-0/g, 'короткая рокировка')
    .replace(/=\s?(Ф|Л|С|К)/g, (_, p) => ', превращение: ' + P[p])
    .replace(/([a-h][18])(Ф|Л|С|К)(?![A-Za-zА-Яа-яё])/g, (_, f, p) => `${f} ${P[p]}`)
    .replace(new RegExp(L + pc + '([a-h]?)([1-8]?)(x?)-?([a-h])([1-8])', 'g'), (_, s, p, a, b, x, f, r) => `${s}${P[p]} ${a ? F[a] + ' ' : ''}${b ? N[b] + ' ' : ''}${x ? 'берёт на ' : ''}${F[f]} ${N[r]}`)
    .replace(/([a-h])([1-8])x([a-h])([1-8])/g, (_, a, b, f, r) => `${F[a]} ${N[b]} берёт на ${F[f]} ${N[r]}`)
    .replace(new RegExp(L + '([a-h])x([a-h])([1-8])', 'g'), (_, s, a, f, r) => `${s}${F[a]} берёт на ${F[f]} ${N[r]}`)
    .replace(/([a-h])([1-8])\s?[-–]\s?(?=[a-h])/g, '$1$2 ').replace(/([a-h])([1-8])/g, (_, f, r) => `${F[f]} ${N[r]}`)
    .replace(new RegExp(L + '([a-h])(?![A-Za-zА-Яа-яё])', 'g'), (_, s, f) => s + F[f])
    .replace(/\+/g, ', шах').replace(/#/g, ', мат').replace(/[!?]{2,}/g, '!').replace(/[«»()]/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,:;!?])/g, '$1').trim();
}
export function voiceKey(text) { let a = 0xdeadbeef, b = 0x41c6ce57; for (const ch of text) { const c = ch.codePointAt(0); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }

let token = 0, audio = null, list = null;
const have = () => list ||= fetch('audio/index.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(a => new Set(a)).catch(() => { list = null; return new Set(); });
export const recorded = async t => (await have()).has(voiceKey(spoken(t)));
const mark = on => document.documentElement.classList.toggle('speaking', on);
export const talking = () => document.documentElement.classList.contains('speaking');
export function hush() { token++; mark(false); audio?.pause(); }
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const grab = k => fetch(`audio/${k}.mp3`).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); });
export async function speak(texts) { // 'ok' | 'none' нет записи | 'net' не загрузилось
  hush(); const my = token; audio ||= new Audio(); audio.src = SILENCE; audio.play().catch(() => { }); mark(true); // звук разрешён только сразу после нажатия
  const has = await have(); if (my !== token) return 'ok'; const keys = texts.map(t => voiceKey(spoken(t))).filter(k => has.has(k)); if (!keys.length) { mark(false); return has.size ? 'none' : 'net'; }
  try {
    let next = grab(keys[0]);
    for (let i = 0; i < keys.length; i++) {
      const b = await next; if (my !== token) return 'ok'; if (keys[i + 1]) { next = grab(keys[i + 1]); next.catch(() => { }); }
      const u = URL.createObjectURL(b); audio.src = u; audio.playbackRate = S.set.rate || 1;
      try { await new Promise((res, rej) => { audio.onended = res; audio.onpause = () => my !== token && res(); audio.onerror = rej; audio.play().catch(rej); }); } finally { URL.revokeObjectURL(u); }
      if (my !== token) return 'ok'; await new Promise(r => setTimeout(r, 180)); if (my !== token) return 'ok';
    }
    mark(false); return 'ok';
  } catch { if (my === token) mark(false); return 'net'; }
}
addEventListener('hashchange', hush); addEventListener('pagehide', hush);
