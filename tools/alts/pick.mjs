// объединяет счёт и выбирает ходы: node pick.mjs a0.json ... -> pick.json
const ROOT=new URL('../../',import.meta.url).pathname;
import fs from 'node:fs';import {Chess} from '../../app/vendor/chess.js';
const dir=ROOT+'app/data/openings/',pos=f=>f.split(' ').slice(0,4).join(' '),T=new Map();
for(const f of process.argv.slice(2)){for(const [k,v] of JSON.parse(fs.readFileSync(f)).T){if(!T.has(k))T.set(k,new Map());const t=T.get(k);for(const [m,n] of v){const q=t.get(m)||[0,0],z=Array.isArray(n)?n:[n,0];t.set(m,[q[0]+z[0],q[1]+z[1]])}}}
const out=[],stat={};
for(const f of fs.readdirSync(dir)){const d=JSON.parse(fs.readFileSync(dir+f)),P=new Map();
 for(const l of d.lines){const c=new Chess();l.moves.forEach((m,i)=>{const fen=c.fen(),k=pos(fen);if(!P.has(k))P.set(k,{fen,ply:i,line:l.id,hist:c.history(),book:new Map()});const b=P.get(k).book;if(!b.has(m.m))b.set(m.m,{n:m.n||'',q:m.q||''});else if(m.n&&!b.get(m.m).n)b.get(m.m).n=m.n;c.move(m.m)})}
 let cnt=0,few=0;for(const [k,p] of P){const t0=T.get(k)||new Map(),lo=[...t0.values()].reduce((a,b)=>a+b[0],0),mix=lo<12,t=new Map([...t0].map(([m,q])=>[m,mix?q[0]+q[1]:q[0]]).filter(x=>x[1])),n=[...t.values()].reduce((a,b)=>a+b,0),me=(p.ply%2?'black':'white')===d.side;if(n<12)few++;const S=[...t].sort((a,b)=>b[1]-a[1]);
  const pick=S.filter(([m,x])=>!p.book.has(m)&&(n>=40?x/n>=.04:n>=12?x>=2&&x/n>=.08:x>=1)).slice(0,p.ply<2?2:3).map(x=>x[0]);
  out.push({o:d.id,side:d.side,k,fen:p.fen,ply:p.ply,line:p.line,hist:p.hist,me,n,lo,f:Object.fromEntries(S.slice(0,12).map(([m,x])=>[m,Math.round(x/n*1000)/10])),book:[...p.book].map(([m,x])=>({m,...x})),pick});cnt+=pick.length}
 stat[d.id]=[P.size,few,cnt]}
fs.writeFileSync('pick.json',JSON.stringify(out));console.log(stat,'позиций',out.length,'ходов',out.reduce((a,x)=>a+x.pick.length,0));
