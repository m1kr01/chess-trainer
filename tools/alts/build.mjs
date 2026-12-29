// out/*.json + ev-*.json -> app/data/alts/<id>.json
const ROOT=new URL('../../',import.meta.url).pathname;
import fs from 'node:fs';const A=ROOT+'app/data/alts/',map=JSON.parse(fs.readFileSync('map.json')),T={};
for(const f of fs.readdirSync('out').filter(f=>f.endsWith('.json'))){if(process.argv[2]&&!process.argv.slice(2).some(x=>f.startsWith(x)))continue;Object.assign(T,JSON.parse(fs.readFileSync('out/'+f)))}
const by=new Map(Object.entries(map).map(([i,x])=>[x.o+'|'+x.k+'|'+x.san,x.same||i]));let all=0,no=0;
for(const f of fs.readdirSync('.').filter(f=>/^ev-.*\.json$/.test(f))){const id=f.slice(3,-5),o={};let n=0;for(const p of JSON.parse(fs.readFileSync(f))){const m={};for(const x of p.M){const t=T[by.get(id+'|'+p.k+'|'+x.san)];if(!t){no++;continue}m[x.san]=[p.lo>=12&&p.f[x.san]!==undefined?p.f[x.san]:null,x.loss,x.cp,x.pv.slice(0,6).join(' '),t.trim()];n++}
  const fr=p.lo>=12?Object.fromEntries(Object.entries(p.f).filter(([s,v])=>v>=1||p.book.some(b=>b.m===s)).slice(0,10)):null;if(Object.keys(m).length||fr)o[p.k]={...(fr?{n:p.lo,f:fr}:{}),...(Object.keys(m).length?{m}:{})}}
 fs.writeFileSync(A+id+'.json',JSON.stringify(o));all+=n;console.log(id,Object.keys(o).length,'позиций',n,'объяснений',(fs.statSync(A+id+'.json').size/1024|0)+' КБ')}
console.log('всего',all,'без текста',no);
