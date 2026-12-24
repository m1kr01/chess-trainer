import {spawn} from 'node:child_process';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
export {Chess} from '../app/vendor/chess.js';
const dir=path.dirname(fileURLToPath(import.meta.url));export const root=path.join(dir,'..');
fs.mkdirSync(path.join(dir,'.cache'),{recursive:true});
export const store=n=>{const f=path.join(dir,'.cache',n+'.json');let d={};try{d=JSON.parse(fs.readFileSync(f))}catch{}return{d,save(){fs.writeFileSync(f,JSON.stringify(d))}}};
export class Engine{constructor(){this.p=spawn('node',[path.join(root,'app/vendor/stockfish-19-lite-single.js')]);this.p.on('error',e=>{throw e});this.buf='';this.p.stdout.on('data',d=>{this.buf+=d;let i;while((i=this.buf.indexOf('\n'))>=0){const l=this.buf.slice(0,i).trim();this.buf=this.buf.slice(i+1);this.on?.(l)}})}
 send(s){this.p.stdin.write(s+'\n')}
 // оценка в сантипешках с точки зрения стороны, чей ход; мат = ±(30000-n)
 eval(fen,depth=14,pv=1){return new Promise(r=>{const L=[];this.on=l=>{const m=l.match(/multipv (\d+) .*?score (cp|mate) (-?\d+)(?! \w+bound).* pv (.+)/);if(m)L[m[1]-1]={cp:m[2]=='cp'?+m[3]:(m[3]>0?30000-m[3]:-30000-m[3]),pv:m[4].split(' ')};if(l.startsWith('bestmove')){this.on=null;r(L)}};this.send('setoption name MultiPV value '+pv);this.send('position fen '+fen);this.send('go depth '+depth)})}
 quit(){this.send('quit');this.p.kill()}}
const wait=t=>new Promise(r=>setTimeout(r,t));
export async function tb(fen,cache){const k=fen.split(' ').slice(0,4).join(' ');if(cache?.d[k])return cache.d[k];for(let i=0;i<6;i++){const r=await fetch('https://tablebase.lichess.ovh/standard?fen='+encodeURIComponent(k+' 0 1').replace(/%20/g,'_')).catch(()=>null);if(r?.ok){const j=await r.json();const o={category:j.category,dtm:j.dtm,dtz:j.dtz,moves:j.moves.map(m=>({san:m.san,uci:m.uci,category:m.category,dtm:m.dtm}))};if(cache)cache.d[k]=o;await wait(120);return o}await wait(r?.status===429?15000:1500)}throw new Error('tablebase недоступна: '+fen)}
export const wdl=c=>/win/.test(c)&&!/cursed/.test(c)?1:/loss/.test(c)&&!/blessed/.test(c)?-1:0;
export const pieces=fen=>fen.split(' ')[0].replace(/[^a-z]/gi,'').length;
