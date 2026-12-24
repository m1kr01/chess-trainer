// Озвучка голосом телефона. Шахматные записи переводятся в слова: «Кf3» читается «конь эф 3».
import { S } from './store.js';
const F = { a: 'а', b: 'бэ', c: 'цэ', d: 'дэ', e: 'е', f: 'эф', g: 'жэ', h: 'аш' }, P = { 'Кр': 'король', 'Ф': 'ферзь', 'Л': 'ладья', 'С': 'слон', 'К': 'конь' };
export function spoken(t) {
  return t.replace(/\b\d+\.(\.\.)?(?=\s?(0-0|[КФЛСa-h.]))/g, ' ').replace(/\.\.\./g, ' ').replace(/0-0-0/g, 'длинная рокировка').replace(/0-0/g, 'короткая рокировка')
    .replace(/(Кр|Ф|Л|С|К)([a-h]?[1-8]?)(x?)([a-h])([1-8])/g, (_, p, w, x, f, r) => `${P[p]} ${w.replace(/[a-h]/, z => F[z] + ' ')}${w ? ' ' : ''}${x ? 'берёт на ' : ''}${F[f]} ${r}`)
    .replace(/(^|[^A-Za-zА-Яа-яё])([a-h])x([a-h])([1-8])/g, (_, s, a, f, r) => `${s}${F[a]} берёт на ${F[f]} ${r}`)
    .replace(/([a-h])([1-8])/g, (_, f, r) => `${F[f]} ${r}`).replace(/=\s?(Ф|Л|С|К)/g, (_, p) => ' превращается в фигуру ' + P[p])
    .replace(/(^|[^A-Za-zА-Яа-яё])([a-h])(?![A-Za-zА-Яа-яё])/g, (_, s, f) => s + F[f]).replace(/([1-8])-(?=\D)/g, '$1 ')
    .replace(/\+/g, ', шах').replace(/#/g, ', мат').replace(/[!?]{2}|[!?]{2,}/g, '.').replace(/[«»()]/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim();
}
const synth = window.speechSynthesis; export const canSpeak = !!synth;
export const voices = () => canSpeak ? synth.getVoices().filter(v => /^ru/i.test(v.lang)) : [];
let token = 0;
const mark = on => document.documentElement.classList.toggle('speaking', on);
export function hush() { token++; mark(false); if (canSpeak) synth.cancel(); }
export const talking = () => document.documentElement.classList.contains('speaking');
export function speak(text) { // false: русского голоса нет
  if (!canSpeak || !text) return false; hush(); const v = voices(); if (synth.getVoices().length && !v.length) return false;
  const voice = v.find(x => x.voiceURI === S.set.voice) || v.find(x => /premium|enhanced|улучш/i.test(x.name)) || v.find(x => x.localService) || v[0], my = token;
  const parts = spoken(text).match(/[^.!?:]+[.!?:]*/g) || []; let i = 0; mark(true);
  const next = () => { if (my !== token) return; if (i >= parts.length) return mark(false); const u = new SpeechSynthesisUtterance(parts[i++].trim()); u.lang = 'ru-RU'; if (voice) u.voice = voice; u.rate = S.set.rate || 1; u.onend = next; u.onerror = () => my === token && mark(false); synth.speak(u); };
  next(); return true;
}
addEventListener('hashchange', hush); addEventListener('pagehide', hush);
