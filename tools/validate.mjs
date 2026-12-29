// node tools/validate.mjs app/data/openings/x.json [ещё файлы]  — код возврата 1 при ошибках
import fs from 'node:fs';import path from 'node:path';import {Chess,Engine,tb,wdl,pieces,store} from './lib.mjs';
const files=process.argv.slice(2);let bad=0;const eng=new Engine();
for(const f of files){const err=[],warn=[];const E=(w,m)=>err.push(w+': '+m);let d;const kind=f.includes('endgames')?'endgame':'opening';
 try{d=JSON.parse(fs.readFileSync(f))}catch(e){console.log('✗',f,'JSON:',e.message);bad++;continue}
 const id=path.basename(f,'.json');const cache=store(id);const need=(o,ks,w)=>{for(const k of ks)if(o?.[k]===undefined||o[k]==='')E(w,'нет поля '+k)};
 if(d.id!==id)E('id','должен совпадать с именем файла');if(!/^[a-z0-9-]+$/.test(d.id))E('id','только a-z0-9-');
 const text=(s,w,max)=>{if(typeof s!=='string'){E(w,'нужна строка');return}if(max&&s.length>max)E(w,`длина ${s.length} > ${max}`);if(/(^|[^A-Za-zА-Яа-я])[KQRBN][a-h1-8]?x?[a-h][1-8]/.test(s))E(w,'ход латиницей, нужна русская нотация (Кр Ф Л С К): '+s.slice(0,90));if(/[—–-]>|→|\*\*|<[a-z]/.test(s))E(w,'без стрелок и разметки');if(/O-O/.test(s))E(w,'рокировка пишется 0-0')};
 const sq=/^[a-h][1-8]$/;const marks=(o,w)=>{for(const a of o.a||[])if(!/^[a-h][1-8][a-h][1-8]$/.test(a)||a.slice(0,2)===a.slice(2))E(w,'стрелка '+a);for(const s of o.s||[])if(!sq.test(s))E(w,'поле '+s);if((o.a||[]).length>5)E(w,'больше 5 стрелок')};
 const fenOk=(x,w)=>{try{const c=new Chess(x);if(c.isGameOver())warn.push(w+': партия уже окончена');return true}catch(e){E(w,'FEN: '+e.message);return false}};
 const block=(o,w,max=420)=>{need(o,['title','text'],w);text(o.title||'',w,60);text(o.text||'',w,max);if(o.fen)fenOk(o.fen,w);marks(o,w);if((o.a||o.s)&&!o.fen)E(w,'стрелки без fen')};
 const ev=async(fen,dp=14)=>{const c=new Chess(fen);if(c.isCheckmate())return -30000;if(c.isDraw())return 0;const k=fen.split(' ').slice(0,4).join(' ')+'|'+dp;if(cache.d[k]===undefined)cache.d[k]=(await eng.eval(fen,dp))[0].cp;return cache.d[k]};
 async function line(l,w,start){need(l,['id','name','summary','moves'],w);if(!/^[a-z0-9-]+$/.test(l.id||''))E(w,'id линии');text(l.name||'',w,60);text(l.summary||'',w,360);if(l.plan)text(l.plan,w+' plan',600);
  let c;try{c=start?new Chess(start):new Chess()}catch(e){E(w,'FEN '+e.message);return}
  let n=0;for(const m of l.moves||[]){n++;const ww=`${w} ход ${n} (${m.m})`;const before=c.fen(),mover=c.turn();let r;try{r=c.move(m.m,{strict:true})}catch{E(ww,'невозможный ход в позиции '+before);return}
   if(r.san!==m.m)E(ww,'каноничная запись '+r.san);if(m.n)text(m.n,ww,320);marks(m,ww);if(m.q&&!['!','!!','?','??','!?','?!'].includes(m.q))E(ww,'q='+m.q);
   const flagged=/^\?/.test(m.q||'');
   if(kind==='endgame'&&pieces(before)<=7){const A=wdl((await tb(before,cache)).category);let B;if(c.isCheckmate())B=1;else if(c.isDraw())B=0;else B=-wdl((await tb(c.fen(),cache)).category);if(B<A&&!flagged)E(ww,`ход меняет результат по таблице (${A} → ${B}), поставьте q:"?" или исправьте`);if(B>=A&&flagged&&m.q!=='?!')E(ww,'помечен как ошибка, но по таблице результат не меняется')}
   else{let A=await ev(before),B=-(await ev(c.fen())),loss=Math.min(A,1500)-Math.min(B,1500);if((loss>110&&!flagged)||(flagged&&m.q!=='?!'&&loss<50)){B=-(await ev(c.fen(),22));const k=before+'|alt22|'+m.m;if(cache.d[k]===undefined)cache.d[k]=Math.max(B,...(await eng.eval(before,20,4)).filter(x=>x.pv[0]!==r.lan).map(x=>x.cp));A=cache.d[k];loss=Math.min(A,1500)-Math.min(B,1500)}if(loss>110&&!flagged)E(ww,`теряет ${loss} сп (было ${A}, стало ${B} для ходившего), поставьте q "?!"/"?" или исправьте ход`);if(flagged&&m.q!=='?!'&&loss<50)E(ww,`помечен ошибкой, но теряет лишь ${loss} сп`)}}
  l._end=c.fen();return c}
 need(d,['name','level','tagline','idea'],'корень');text(d.tagline||'','tagline',110);need(d.idea,['summary','points'],'idea');text(d.idea?.summary||'','idea.summary',520);
 (d.idea?.points||[]).forEach((p,i)=>block(p,'idea.points['+i+']'));if((d.idea?.points||[]).length<3)E('idea.points','минимум 3');if(![1,2,3].includes(d.level))E('level','1..3');
 const ids=new Set();const uniq=l=>{if(ids.has(l.id))E('id','повтор '+l.id);ids.add(l.id)};
 for(const [i,x] of (d.faq||[]).entries()){const w='faq['+i+']';need(x,['q','text','fen'],w);text(x.q||'',w+' q',90);text(x.text||'',w,520);if(x.fen)fenOk(x.fen,w);marks(x,w);if(x.line&&!(d.lines||[]).some(l=>l.id===x.line))E(w,'нет линии '+x.line)}
 if(kind==='opening'){need(d,['eco','side','group','plans','structure','lines','fen'],'корень');if(!['white','black'].includes(d.side))E('side','white|black');if(!['white','vs-e4','vs-d4','vs-flank'].includes(d.group))E('group','white|vs-e4|vs-d4|vs-flank');
  if(fenOk(d.fen,'fen'))0;block(d.structure||{},'structure',600);if(!d.structure?.fen)E('structure','нужен fen');for(const k of['you','opponent']){if(!(d.plans?.[k]?.length>=2))E('plans.'+k,'минимум 2');(d.plans?.[k]||[]).forEach((p,i)=>block(p,`plans.${k}[${i}]`))}
  if(!(d.lines?.length>=5))E('lines','минимум 5 линий');const k={main:0,side:0,trap:0};const you=d.side==='white'?'w':'b';const seen=new Map();
  for(const l of d.lines||[]){uniq(l);const w='линия '+l.id;if(!(l.kind in k))E(w,'kind main|side|trap');k[l.kind]++;if(!l.plan)E(w,'нет plan');const c=await line(l,w);if(!c)continue;const N=l.moves.length;if(l.kind!=='trap'&&(N<12||N>32))E(w,'нужно 12–32 полухода, сейчас '+N);
   if(l.kind==='trap'&&!l.moves.some(m=>/^\?/.test(m.q||'')))E(w,'в ловушке должен быть ход с q "?"');
   const last=c.history({verbose:true}).at(-1);if(last&&last.color!==you)E(w,'последний ход линии должен быть за сторону ученика');
   const e=c.isCheckmate()?30000:-(await ev(c.fen()));const mine=e;if(l.kind!=='trap'&&mine<-130)E(w,`в конце у ученика плохая позиция (${mine} сп)`);if(l.kind==='trap'&&Math.abs(mine)<120)warn.push(w+`: ловушка даёт лишь ${mine} сп`);
   // свои ходы, которым нет пояснения ни в одной линии
   const cc=new Chess();for(const m of l.moves){const key=cc.fen().split(' ').slice(0,4).join(' ')+m.m;const mv=cc.move(m.m);if(mv.color===you){const s=seen.get(key)||{w:w+' '+m.m,n:false};s.n||=!!m.n;seen.set(key,s)}}}
  const no=[...seen.values()].filter(s=>!s.n);if(no.length>seen.size*.35)E('пояснения',`без заметки ${no.length} из ${seen.size} ходов ученика: `+no.slice(0,12).map(s=>s.w).join('; '));
  if(!k.main)E('lines','нет main');if(!k.trap)E('lines','нет trap')}
 else{need(d,['group','result','side','fen','method','lines','mistakes','drills'],'корень');if(!['mates','pawn','rook','minor','queen'].includes(d.group))E('group',d.group);if(!['win','draw'].includes(d.result))E('result','win|draw');fenOk(d.fen,'fen');
  (d.method||[]).forEach((p,i)=>block(p,'method['+i+']'));if(!(d.method?.length>=3))E('method','минимум 3 шага');if(!(d.lines?.length>=2))E('lines','минимум 2');
  for(const l of d.lines||[]){uniq(l);need(l,['fen'],'линия '+l.id);await line(l,'линия '+l.id,l.fen)}
  for(const [i,m] of (d.mistakes||[]).entries()){const w='mistakes['+i+']';need(m,['title','text','fen','bad','good'],w);text(m.title||'',w,60);text(m.text||'',w,420);if(!m.fen||!fenOk(m.fen,w))continue;const go=async s=>{const c=new Chess(m.fen);try{const r=c.move(s,{strict:true});if(r.san!==s)E(w,'каноничная запись '+r.san)}catch{E(w,'невозможный ход '+s);return null}if(c.isCheckmate())return 1;if(c.isDraw())return 0;if(pieces(m.fen)<=7)return -wdl((await tb(c.fen(),cache)).category);return -(await ev(c.fen()))/1000};const b=await go(m.bad),g=await go(m.good);if(b!==null&&g!==null&&b>=g)E(w,`bad не хуже good (${b} / ${g})`)}
  if(!(d.mistakes?.length>=2))E('mistakes','минимум 2');if(!(d.drills?.length>=3))E('drills','минимум 3');
  for(const x of d.drills||[]){uniq(x);const w='задание '+x.id;need(x,['id','name','fen','side','goal','hint'],w);text(x.name||'',w,60);text(x.hint||'',w,260);if(!['white','black'].includes(x.side))E(w,'side');if(!['win','draw'].includes(x.goal))E(w,'goal');if(!x.fen||!fenOk(x.fen,w))continue;const c=new Chess(x.fen);const me=c.turn()===x.side[0]?1:-1;let v;if(pieces(x.fen)<=7){v=me*wdl((await tb(x.fen,cache)).category);if(v!==(x.goal==='win'?1:0))E(w,`по таблице результат ${v}, а цель ${x.goal}`)}else{v=me*(await ev(x.fen));if(x.goal==='win'?v<250:Math.abs(v)>200)E(w,`движок ${v} сп, цель ${x.goal}`)}}}
 cache.save();if(err.length)bad++;console.log(err.length?'✗':'✓',f);err.forEach(e=>console.log('   ошибка:',e));warn.forEach(e=>console.log('   заметка:',e))}
eng.quit();process.exit(bad?1:0)
