// node tools/pos.mjs "<fen|start>" [ходы SAN через пробел]  → доска, лучшие ходы движка, таблица эндшпиля (≤7 фигур)
import {Chess,Engine,tb,pieces} from './lib.mjs';
const [,,f,...mv]=process.argv;const c=f==='start'?new Chess():new Chess(f);for(const m of mv.join(' ').split(/\s+/).filter(x=>x&&!/^\d+\.+$/.test(x)))c.move(m.replace(/^\d+\.+/,''));
console.log(c.ascii()+'\nFEN: '+c.fen()+'\nХод: '+(c.turn()=='w'?'белых':'чёрных'));
if(!c.isGameOver()){const e=new Engine();const L=await e.eval(c.fen(),17,4);for(const l of L){const d=new Chess(c.fen());const s=l.pv.slice(0,8).map(u=>d.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}).san);const w=c.turn()=='w'?l.cp:-l.cp;console.log((Math.abs(w)>29000?'мат '+(30000-Math.abs(w))*Math.sign(w):(w/100).toFixed(2))+' (для белых)  '+s.join(' '))}e.quit();
if(pieces(c.fen())<=7){const t=await tb(c.fen());console.log('Таблица (для стороны, чей ход):',t.category,'dtm',t.dtm,'\n(категория после хода — для СОПЕРНИКА: loss = ход выигрывает)\n'+t.moves.slice(0,14).map(m=>m.san+':'+m.category).join('  '))}}else console.log('Игра окончена');process.exit(0)
