import fs from 'node:fs';import {Chess} from '../../app/vendor/chess.js';
const R={'Кр':'K','Ф':'Q','Л':'R','С':'B','К':'N'},ru=s=>s.replace(/O/g,'0').replace(/=([QRBN])/,(_,p)=>'='+{Q:'Ф',R:'Л',B:'С',N:'К'}[p]).replace(/^[KQRBN]/,p=>({K:'Кр',Q:'Ф',R:'Л',B:'С',N:'К'})[p]);
let bad=0;for(const name of process.argv.slice(2)){const I=JSON.parse(fs.readFileSync(`in/${name}.json`));let O;try{O=JSON.parse(fs.readFileSync(`out/${name}.json`))}catch(e){console.log('✗',name,e.message);bad=1;continue}
 const err=[],warn=[],seen=new Map();for(const x of I){const t=O[x.i],w=`#${x.i} ${x.ход}`;if(typeof t!=='string'){err.push(w+' нет текста');continue}
  if(t.length<70||t.length>330)err.push(`${w} длина ${t.length}`);if(/(^|[^A-Za-zА-Яа-яё])[KQRBN][a-h1-8]?x?[a-h][1-8]|O-O/.test(t))err.push(w+' латинская запись');if(/→|->|\*\*|<|[\u{1F300}-\u{1FAFF}]/u.test(t))err.push(w+' разметка');if(/движок|сантипеш|\d%/i.test(t))err.push(w+' движок/проценты в тексте');if(/[а-яё]x[а-яё]|х[a-h][1-8]/i.test(t.replace(/[КФЛСрk]x[a-h]/g,'')))err.push(w+' русская «х» вместо x');if(!/[.!?]$/.test(t.trim()))err.push(w+' нет точки');
  if(seen.has(t))err.push(w+' дословный повтор #'+seen.get(t));seen.set(t,x.i);
  const ok=new Set(),addAll=f=>{for(const s of ['w','b']){const q=f.split(' ');if(q[1]!==s){q[1]=s;q[3]='-'}try{for(const m of new Chess(q.join(' ')).moves({verbose:true})){ok.add(ru(m.san).replace(/[+#]/g,''));ok.add(ru(m.san).replace(/[+#]/g,'').replace('x',''));ok.add((R2(m.piece))+m.to)}}catch{}}};
  function R2(p){return{k:'Кр',q:'Ф',r:'Л',b:'С',n:'К',p:''}[p]}
  const c=new Chess(x.fen);addAll(c.fen());try{const d=new Chess(x.fen);d.move(x._san);addAll(d.fen());for(const u of x._pv){d.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});addAll(d.fen())}}catch{}
  const g=new Chess();for(const h of x._hist){ok.add(ru(h).replace(/[+#]/g,''));}
  for(const m of t.matchAll(/(?<![A-Za-zА-Яа-яё])((?:Кр|[ФЛСК])[a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8])/g)){const s=m[1];if(!ok.has(s)&&!ok.has(s.replace('x','')))warn.push(`${w}: «${s}» нет среди возможных ходов`)}}
 const st=Object.values(O).map(t=>t.split(' ').slice(0,2).join(' ')),cnt={};st.forEach(s=>cnt[s]=(cnt[s]||0)+1);const top=Object.entries(cnt).filter(x=>x[1]>6).map(x=>x.join('×'));
 console.log(err.length?'✗':'✓',name,`записей ${I.length}, ошибок ${err.length}, предупреждений ${warn.length}${top.length?', частые начала: '+top.join(', '):''}`);err.forEach(e=>console.log('  ошибка',e));warn.forEach(e=>console.log('  проверь',e));if(err.length)bad=1}
process.exit(bad);
