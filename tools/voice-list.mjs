// Список всех фраз для озвучки: node tools/voice-list.mjs > voice.json  → [{k, t}]
import fs from 'node:fs';import path from 'node:path';import {Chess,root} from './lib.mjs';import {phrases} from '../app/js/phrases.js';import {ideaPhrases} from '../app/js/ideas.js';import {planTexts} from '../app/js/plans.js';
const src=fs.readFileSync(path.join(root,'app/js/speech.js'),'utf8'),{spoken,voiceKey}=new Function(src.slice(src.indexOf('const F'),src.indexOf('let token')).replace(/export function/g,'function')+';return{spoken,voiceKey}')();
const RU={K:'Кр',Q:'Ф',R:'Л',B:'С',N:'К'},ru=s=>s.replace(/O/g,'0').replace(/=([QRBN])/,(_,p)=>RU[p]).replace(/^[KQRBN]/,p=>RU[p]);
const out=new Map(),add=(t,say)=>{if(!t)return;const s=spoken(t);out.set(voiceKey(s),say||s)};
for(const kind of['openings','endgames'])for(const f of fs.readdirSync(path.join(root,'app/data',kind))){const d=JSON.parse(fs.readFileSync(path.join(root,'app/data',kind,f)));
 add(d.character);add(d.idea.summary);for(const b of[...d.idea.points,d.structure,...(d.plans?.you||[]),...(d.plans?.opponent||[]),...(d.method||[]),...(d.mistakes||[])])if(b){add(b.title);add(b.text)}
 for(const q of d.faq||[]){add(q.q);add(q.text)}for(const x of d.drills||[]){add(x.name);add(x.hint)}
 for(const l of d.lines){add(l.name);add(`Вспомни ходы линии «${l.name}». Соперник отвечает сам.`);add(l.summary);add(l.plan);for(const m of l.moves){add(m.n);add(ru(m.m));add('Соперник сыграл '+ru(m.m));add('Верно: '+ru(m.m));if(m.q)add(ru(m.m)+m.q)}}}
const voiced=/VOICED = (\[.*?\])/.exec(fs.readFileSync(path.join(root,'app/js/alts.js'),'utf8'))[1].replace(/'/g,'"');
for(const f of JSON.parse(voiced).map(x=>x+'.json'))for(const p of Object.values(JSON.parse(fs.readFileSync(path.join(root,'app/data/alts',f)))))for(const x of Object.values(p.m||{}))add(x[4]);
add('В этом дебюте');
for(const t of['Суть','Что делать дальше','Что запомнить','Без ошибок','Накажи ошибку','Запоминай','Подсказка','Твой план','Реализуй преимущество','Играй белыми','Играй чёрными','Что ответишь? Сходи на доске.','Именно так и играют в этом варианте.','Верно.','Попробуй ещё раз или возьми подсказку.','Правильный ход показан стрелкой.','Мат!','Ничья','Выиграно','Ничья удержана','Ход белых','Ход чёрных'])add(t);
for(const t of['Проверяю, чем ответит соперник…','В варианте играют иначе.','Чисто. Можно брать следующий дебют.','Хороший результат. Ошибки вернутся в следующих тестах.','Есть над чем поработать. Эти позиции я спрошу ещё раз.','Повтори варианты','Сделай этот ход.','Ходит выделенная фигура. Нажми ещё раз, чтобы увидеть ход.','Играй белыми: позиция уже лучше, доведи её до победы.','Играй чёрными: позиция уже лучше, доведи её до победы.','Эту ошибку легко допустить самому, поэтому сыграй за соперника, белыми, и запомни, чем она карается.','Эту ошибку легко допустить самому, поэтому сыграй за соперника, чёрными, и запомни, чем она карается.','Тебе поставили мат','Верни ход и поищи защиту.','Ход возвращён.','У соперника остался один король, дальше простой мат тяжёлой фигурой. Можешь доиграть.','Пешка прошла, и новая фигура осталась на доске. Дальше простая техника. Можешь доиграть.','Повторим завтра.'])add(t);
for(const w of['Пат.','Не осталось материала для мата.','Позиция повторилась трижды.','Пятьдесят ходов без взятий и ходов пешкой.']){add(w);add(w+' А позиция была выигрышной.')}
add('20 ходов без потерь: соперник не смог пробить защиту.','Двадцать ходов без потерь: соперник не смог пробить защиту.');
for(const t of[...phrases(),...ideaPhrases(),...planTexts()])add(t);add('Верно.');add('Есть ход сильнее.');
const N=['ноль','один','два','три','четыре','пять','шесть','семь','восемь','девять','десять'];
N.forEach((n,i)=>{add(`Верно ${i} из 10`,`Верно ${n} из десяти`);if(i)add(`Линия пройдена, ошибок: ${i}`,`Линия пройдена, ошибок: ${n}`)});
for(const[a,b]of[['3 дня','три дня'],['7 дней','семь дней'],['16 дней','шестнадцать дней'],['35 дней','тридцать пять дней'],['90 дней','девяносто дней']])add(`Повторим через ${a}.`,`Повторим через ${b}.`);
console.log(JSON.stringify([...out].map(([k,t])=>({k,t}))));
