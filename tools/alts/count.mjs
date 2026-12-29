// node count.mjs file.zst worker workers -> counts json
const ROOT=new URL('../../',import.meta.url).pathname;
import fs from 'node:fs';import zlib from 'node:zlib';import readline from 'node:readline';import {Chess} from '../../app/vendor/chess.js';
const [,,file,w,W,out]=process.argv,dir=ROOT+'app/data/openings/',pos=f=>f.split(' ').slice(0,4).join(' ');
const T=new Map();let maxPly=0;for(const f of fs.readdirSync(dir)){const d=JSON.parse(fs.readFileSync(dir+f));for(const l of d.lines){const c=new Chess();T.set(pos(c.fen()),new Map());l.moves.forEach((m,i)=>{c.move(m.m);T.set(pos(c.fen()),new Map());maxPly=Math.max(maxPly,i+1)})}}
const LIM=Math.min(maxPly,24),memo=new Map();
const rl=readline.createInterface({input:fs.createReadStream(file).pipe(zlib.createZstdDecompress()),crlfDelay:Infinity});let we=0,be=0,tc='',n=0,used=0;
for await(const l of rl){if(l[0]==='['){if(l.startsWith('[WhiteElo'))we=+l.slice(11,-2);else if(l.startsWith('[BlackElo'))be=+l.slice(11,-2);else if(l.startsWith('[TimeControl'))tc=l.slice(14,-2);continue}
 if(!l||l[0]!=='1')continue;n++;const a=(we+be)/2,t=parseInt(tc)+40*(+tc.split('+')[1]||0);if(n%W!=w||!(a>=1200&&a<=1800)||Math.min(we,be)<1100||Math.max(we,be)>1900||t<179)continue;used++;
 const ms=l.replace(/\{[^}]*\}/g,'').split(/\s+/).filter(x=>x&&!/^\d+\.+$/.test(x)&&!/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x)).slice(0,LIM).map(x=>x.replace(/^\d+\.+/,'').replace(/[?!]+$/,''));
 let k=null,c=null;const start=pos(new Chess().fen());k=start;let dev=0;const done=[];
 for(const m of ms){const t=T.get(k);if(t){t.set(m,(t.get(m)||0)+1);dev=0}else if(++dev>5)break;
  let nx=memo.get(k)?.get(m);if(!nx){try{if(!c||pos(c.fen())!==k)c=new Chess(k+' 0 1');c.move(m);nx=pos(c.fen())}catch{break}if(t||dev<2){if(!memo.has(k))memo.set(k,new Map());memo.get(k).set(m,nx)}}else c=null;k=nx}}
fs.writeFileSync(out,JSON.stringify({n,used,T:[...T].map(([k,v])=>[k,[...v]])}));console.log(out,n,used);
