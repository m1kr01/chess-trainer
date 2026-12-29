// Собирает app/data/index.json из файлов дебютов и эндшпилей.
import fs from 'node:fs';import path from 'node:path';import {root} from './lib.mjs';
const dir=k=>path.join(root,'app/data',k),read=k=>fs.readdirSync(dir(k)).filter(f=>f.endsWith('.json')).map(f=>JSON.parse(fs.readFileSync(path.join(dir(k),f))));
const O=['italian','ruy-lopez','scotch','vienna','alapin','london','queens-gambit','catalan','english','pirc','caro-kann','french','scandinavian','najdorf','dragon','qgd','slav','kings-indian','nimzo-indian','grunfeld','vs-english','vs-reti'];
const G=['mates','pawn','rook','minor','queen'],E=['mate-queen','mate-rook','mate-two-bishops','mate-bishop-knight','key-squares','square-rule','rook-pawn','outside-passer','connected-passers','breakthrough','triangulation','lucena','philidor','rook-vs-pawn','rook-activity','short-side','vancura','wrong-bishop','opposite-bishops','good-knight-bad-bishop','rook-vs-bishop','queen-vs-pawn'];
const common=ls=>{const main=ls.filter(l=>l.kind==='main'),a=main[0].moves.map(m=>m.m);let n=0;while(n<8&&main.every(l=>l.moves[n]?.m===a[n]))n++;return a.slice(0,Math.max(n,3)).slice(0,7)};
const by=(L)=>(a,b)=>(L.indexOf(a.id)+99)%99-(L.indexOf(b.id)+99)%99;
const openings=read('openings').sort(by(O)).map(o=>({id:o.id,name:o.name,eco:o.eco,group:o.group,side:o.side,level:o.level,tagline:o.tagline,fen:o.fen,mv:common(o.lines),lines:o.lines.map(l=>({id:l.id,name:l.name,kind:l.kind}))}));
const endgames=read('endgames').sort((a,b)=>G.indexOf(a.group)-G.indexOf(b.group)||by(E)(a,b)).map(e=>({id:e.id,name:e.name,group:e.group,side:e.side,level:e.level,result:e.result,tagline:e.tagline,fen:e.fen,drills:e.drills.map(d=>({id:d.id,name:d.name,goal:d.goal,side:d.side,fen:d.fen}))}));
fs.writeFileSync(path.join(root,'app/data/index.json'),JSON.stringify({openings,endgames}));console.log('дебютов',openings.length,'линий',openings.reduce((a,o)=>a+o.lines.length,0),'эндшпилей',endgames.length,'заданий',endgames.reduce((a,e)=>a+e.drills.length,0));
