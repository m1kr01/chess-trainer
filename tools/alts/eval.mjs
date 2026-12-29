// node eval.mjs w W : оценка каждого выбранного хода и факты -> ev<w>.json
import fs from 'node:fs';import {Engine,Chess} from '../../tools/lib.mjs';globalThis.document={querySelector(){}};
const {why,ideas}=await import('../../app/js/ideas.js');
const A=JSON.parse(fs.readFileSync('pick.json')),e=new Engine(),uci=m=>m.from+m.to+(m.promotion||'');
for(const name of process.argv.slice(2)){const own=['pirc','london','catalan'].includes(name),P=A.filter(p=>p.o===name),out=[],t0=Date.now();
for(const p of P){const pick=p.pick.slice(),nat=pick.length;
 const before=(await e.eval(p.fen,14,own&&pick.length<2&&p.n<12?4:1));if(!before[0])continue;const best=before[0].cp;
 // если живых партий мало, добавляем правдоподобные ходы: взятия, шахи, развитие, ходы второй линии движка
 const c=new Chess(p.fen);if(p.n<12&&pick.length<2){const book=new Set(p.book.map(x=>x.m)),L=c.moves({verbose:true}).filter(m=>!book.has(m.san)&&!pick.includes(m.san)),me=c.turn(),r=m=>m.captured&&'nbrq'.includes(m.captured)?6:m.captured?5:/\+/.test(m.san)?4.5:/^O-O/.test(m.san)?4:'nb'.includes(m.piece)&&/[18]/.test(m.from[1])?3.5:before.slice(1).some(x=>x?.pv[0]===uci(m))?3.4:m.piece==='p'&&'cdef'.includes(m.to[0])&&/[45]/.test(m.to[1])?3:m.piece==='n'&&/[45]/.test(m.to[1])?2.8:m.piece==='p'&&/^[ah][36]$/.test(m.to)?2:0;
  L.map(m=>[r(m),m.san]).filter(x=>x[0]>=2.8).sort((a,b)=>b[0]-a[0]).slice(0,(own?3:2)-pick.length).forEach(x=>pick.push(x[1]))}
 const M=[];for(const san of pick){const d=new Chess(p.fen),m=d.move(san),u=uci(m);if(d.isGameOver()){M.push({san,u,cp:d.isCheckmate()?30000:0,pv:[],loss:0,facts:''});continue}
  const a=await e.eval(d.fen(),14);const cp=-a[0].cp,loss=Math.max(0,Math.min(best,1500)-Math.max(Math.min(cp,1500),-1500)),rpv=a[0].pv.slice(0,8),prev=p.hist.length?(()=>{const q=new Chess();let z;p.hist.forEach(h=>z=q.move(h));return z.captured?z.to:null})():null;
  let F='';try{const x=why(p.fen,u,before[0].pv,d.fen(),rpv,prev);const s=L=>L.map(y=>y[0]).join(' ');F=(loss>=60?'Чем плох: '+s(x.bad)+' '+s(x.reply)+' ':'')+'Что делает ход: '+s(ideas(p.fen,u,{me:p.me,next:rpv[1],back:prev}).slice(0,2))}catch(q){F=''}
  if(pick.indexOf(san)>=nat&&loss<(own?60:100))continue;M.push({san,u,add:pick.indexOf(san)>=nat,cp:p.me?cp:-cp,loss,pv:rpv,facts:F})}
 out.push({...p,best:p.me?best:-best,bestpv:before[0].pv.slice(0,5),M})}
fs.writeFileSync(`ev-${name}.json`,JSON.stringify(out));console.log(name,out.reduce((a,p)=>a+p.M.length,0),Math.round((Date.now()-t0)/1000)+' с')}
e.quit();
