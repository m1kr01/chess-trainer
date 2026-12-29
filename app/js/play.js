// Игра против Stockfish: задания по эндшпилю (с контролем результата) и доигрывание дебютной линии.
import { $, esc, rich, icon, ru, plural, evalText, sound, toast, ownError, flipSide } from './ui.js';
import { Board, Chess, arrows, pvText } from './board.js';
import { S, drillDone } from './store.js';
import { think, stop, warm, LEVELS } from './engine.js';
import { kpk } from './kpk.js';
import { coach, autoRead } from './coach.js';
import { go } from './app.js';

const HOLD = 20; // сколько ходов держать ничью
const uci = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const lone = (c, col) => c.board().flat().every(x => !x || x.color !== col || x.type === 'k');
const heavy = (c, col) => c.board().flat().some(x => x && x.color === col && (x.type === 'q' || x.type === 'r'));

export function enginePlay(view, { endgame, drill, opening, line }) {
  if (!drill && !line) throw new Error('нет позиции');
  const free = !drill, d = endgame || opening, side = !free ? drill.side : ownError(opening, line) >= 0 ? flipSide(opening.side) : opening.side, me = side[0], id = free ? '' : endgame.id + '/' + drill.id;
  let start; if (free) { const c = new Chess(); line.moves.forEach(m => c.move(m.m)); start = c.fen(); } else start = drill.fen;
  const level = free ? LEVELS[S.set.level] || LEVELS[2] : { skill: 20, go: 'movetime 600' };
  let g, over, slipped, dead = false, req = 0, thinking = false, helped = false, score = null, cont = false; const snd = k => sound(k, S.set.sound);
  warm();
  view.innerHTML = `<div class="lesson play"><header class="top"><a class="ic" href="#${free ? `l-${d.id}--${line.id}` : 'e-' + d.id}" aria-label="Назад">${icon('back')}</a><h1><small>${free ? `${esc(d.name)}, соперник: ${level.name}` : esc(d.name)}</small>${free ? esc(line.name) : esc(drill.name)}</h1><button class="ic" id="flip" aria-label="Перевернуть доску">${icon('flip')}</button></header>
  <div class="stage"><div class="board" id="b" role="img"></div></div>
  <div class="side"><div class="goal" id="goal"></div><div class="strip mv" id="strip"></div><div class="talk" id="talk" aria-live="polite"></div><div class="ctl" id="ctl"></div></div></div>`;
  const board = new Board($('#b', view), { side }), talk = $('#talk', view), ctl = $('#ctl', view); $('#flip', view).onclick = () => board.flip();
  const say = (h, mood = '') => { talk.innerHTML = coach(mood) + h; talk.scrollTop = 0; autoRead(talk); };
  const mineCount = () => g.history({ verbose: true }).filter(m => m.color === me).length;

  function draw(extra = {}) {
    const h = g.history({ verbose: true }), l = h.at(-1), mine = g.turn() === me && !over;
    board.show({ fen: g.fen(), last: l && [l.from, l.to], play: mine && !thinking, ...extra });
    const f = new Chess(start), b0 = f.turn() === 'b', n0 = f.moveNumber(); $('#strip', view).innerHTML = h.map((m, k) => { const j = k + (b0 ? 1 : 0); return `<span ${k === h.length - 1 ? 'aria-current="true"' : ''}>${j % 2 && k ? '' : n0 + (j >> 1) + (j % 2 ? '...' : '.')}${ru(m.san)}</span>`; }).join(''); $('#strip', view).scrollLeft = 1e6;
    $('#goal', view).innerHTML = free ? `<b>Игра от позиции</b><span>${score === null ? '' : `Оценка для тебя: ${evalText(score)}`}</span>` : `<b>${drill.goal === 'win' ? 'Выиграй' : 'Удержи ничью'} ${side === 'white' ? 'белыми' : 'чёрными'}</b><span>${drill.goal === 'draw' ? `Ходов: ${Math.min(HOLD, mineCount())} из ${HOLD}` : `Ходов: ${mineCount()}`}</span>`;
    ctl.innerHTML = over ? `<button class="btn" data-c="${free ? 'again' : over === 'ok' ? 'next' : 'again'}">${free || over !== 'ok' ? 'Ещё раз' : 'Дальше'}</button>${over === 'ok' && !free && !g.isGameOver() ? '<button class="btn line" data-c="cont">Доиграть</button>' : ''}${free ? '<button class="btn line" data-c="pgn">Скопировать партию</button>' : over !== 'ok' ? '<button class="btn line" data-c="undo">Вернуть ход</button>' : `<button class="ic" data-c="again" aria-label="Ещё раз">${icon('redo')}</button>`}`
      : `<button class="btn line" data-c="hint" ${mine && !thinking ? '' : 'disabled'}>${icon('hint')}Подсказка</button><button class="btn line" data-c="undo" ${mineCount() && !thinking ? '' : 'disabled'}>${icon('undo')}Ход назад</button><button class="ic" data-c="again" aria-label="Начать заново">${icon('redo')}</button>`;
  }
  function reset() { req++; stop(); g = new Chess(start); over = null; slipped = helped = thinking = cont = false; score = null; say(free ? `<h2>${side === opening.side ? 'Твой план' : 'Реализуй преимущество'}</h2><p>${side === opening.side ? rich(line.plan || line.summary) : `Играй ${side === 'white' ? 'белыми' : 'чёрными'}: позиция уже лучше, доведи её до победы.`}</p>` : `<h2>${esc(drill.name)}</h2><p>${esc(drill.hint)}</p>`); draw(); if (g.turn() !== me) reply(); }
  const end = (ok, title, text) => { over = ok ? 'ok' : 'no'; thinking = false; if (!free && !cont) drillDone(id, ok && !helped); snd(ok ? 'good' : 'bad'); say(`<h2 class="${ok ? 'okh' : 'badh'}">${ok ? icon('check') : ''}${title}</h2><p>${text}${ok && helped && !free ? ' Была подсказка с готовым ходом, поэтому для зачёта пройди ещё раз сам.' : ''}</p>`, ok ? 'happy' : 'oops'); draw(); return true; };

  function finished() { // партия окончена по правилам или цель достигнута
    if (g.isCheckmate()) { const win = g.turn() !== me; return end(win, win ? 'Мат!' : 'Тебе поставили мат', win ? `Победа за ${mineCount()} ${plural(mineCount(), 'ход', 'хода', 'ходов')}.` : 'Верни ход и поищи защиту.'); }
    if (g.isDraw()) { const why = g.isStalemate() ? 'Пат.' : g.isInsufficientMaterial() ? 'Не осталось материала для мата.' : g.isThreefoldRepetition() ? 'Позиция повторилась трижды.' : 'Пятьдесят ходов без взятий и ходов пешкой.'; const ok = free || drill.goal === 'draw'; return end(ok, 'Ничья', why + (ok ? '' : ' А позиция была выигрышной.')); }
    if (free || cont || g.turn() !== me) return false;
    if (drill.goal === 'draw' && mineCount() >= HOLD) return end(true, 'Ничья удержана', `${HOLD} ходов без потерь: соперник не смог пробить защиту.`);
    if (drill.goal === 'win' && endgame.group !== 'mates' && lone(g, me === 'w' ? 'b' : 'w') && heavy(g, me) && !new Chess(start).board().flat().every(x => !x || x.color !== (me === 'w' ? 'b' : 'w') || x.type === 'k' ) ) return end(true, 'Выиграно', 'У соперника остался один король, дальше простой мат тяжёлой фигурой. Можешь доиграть.');
    if (drill.goal === 'win' && endgame.group !== 'mates' && g.history({ verbose: true }).some(m => m.color === me && 'qr'.includes(m.promotion || '-')) && heavy(g, me) && score > 700) return end(true, 'Выиграно', 'Пешка прошла, и новая фигура осталась на доске. Дальше простая техника. Можешь доиграть.');
    return false;
  }
  async function reply() { // оценка хода ученика и ответ движка одним поиском
    thinking = true; draw(); const my = ++req, fen = g.fen();
    setTimeout(() => { if (my === req && !dead && thinking) $('#goal span', view).textContent = 'Движок загружается…'; }, 2500);
    try {
      const t0 = Date.now(), r = await think(fen, { go: free ? level.go : 'movetime 600', skill: level.skill }); if (my !== req || dead) return;
      const mine = g.turn() === me; score = r.lines[0] ? -r.lines[0].cp : score; const exact = free ? null : kpk(g); // точная таблица «король и пешка против короля»
      if (!mine && !free && !cont && mineCount()) {
        const v = exact === null ? null : exact === me ? 1 : exact === 'draw' ? 0 : -1;
        const bad = drill.goal === 'win' ? (v !== null ? v < 1 : score < 90) : (v !== null ? v < 0 : score < -480);
        if (bad && !slipped) { slipped = true; thinking = false; snd('bad'); const u = g.history({ verbose: true }).at(-1); drillDone(id, false); over = 'no'; say(`<h2 class="badh">${ru(u.san)}: ${drill.goal === 'win' ? 'выигрыш упущен' : 'ничья упущена'}</h2><p>${drill.goal === 'win' ? 'Теперь соперник удерживает ничью' : 'Теперь соперник выигрывает'}: ${pvText(fen, r.lines[0].pv, 4)}</p>`, 'oops'); draw({ bad: u.to }); return; }
      }
      await new Promise(x => setTimeout(x, Math.max(0, 450 - (Date.now() - t0)))); if (my !== req || dead) return;
      const m = g.move(uci(r.best)); thinking = false; snd(m.captured ? 'capture' : 'move'); if (!finished()) draw();
    } catch (e) { if (my !== req || dead) return; console.error(e); thinking = false; say('<h2>Движок не запустился</h2><p>Для игры нужно один раз загрузить движок (около 2 МБ). Проверь связь и попробуй снова.</p><button class="btn" data-c="retry">Попробовать снова</button>'); board.show({ fen: g.fen() }); }
  }
  board.onMove = m => { g.move({ from: m.from, to: m.to, promotion: m.promotion }); snd(m.captured ? 'capture' : 'move'); if (!free) say(`<p>${esc(drill.hint)}</p>`); if (!finished()) reply(); };
  board.onCancel = () => draw();
  async function hint() {
    const my = ++req, fen = g.fen(); say('<p>Ищу лучший ход…</p>');
    try { const r = await think(fen, { go: 'movetime 1200' }); if (my !== req || dead) return; helped = true; const l = r.lines[0]; draw({ shapes: arrows([r.best]) }); say(`<h2>${pvText(fen, [r.best], 1)}</h2><p>${free ? '' : esc(drill.hint) + ' '}Продолжение движка: ${pvText(fen, l.pv, 5)}</p>`); } catch { if (my === req && !dead) say('<p>Движок не запустился. Попробуй ещё раз.</p>'); }
  }
  function undo() { req++; stop(); over = null; slipped = thinking = false; do g.undo(); while (g.history().length && g.turn() !== me); if (g.turn() !== me) return reset(); say(`<p>${free ? 'Ход возвращён.' : esc(drill.hint)}</p>`); draw(); }
  const act = e => { const c = e.target.closest('[data-c]')?.dataset.c; if (!c) return; ({ hint, undo, again: reset, retry: reply, cont: () => { cont = true; over = null; draw(); if (g.turn() !== me) reply(); }, next: () => { const k = endgame.drills.indexOf(drill), n = endgame.drills[k + 1]; go(n ? `d-${endgame.id}--${n.id}` : 'e-' + endgame.id); }, pgn: () => { const c = new Chess(); line.moves.forEach(m => c.move(m.m)); g.history().forEach(m => c.move(m)); navigator.clipboard.writeText(c.pgn()).then(() => toast('Партия скопирована'), () => toast('Браузер не дал скопировать')); } })[c]?.(); };
  ctl.onclick = act; talk.onclick = act;
  reset(); return () => { dead = true; req++; stop(); board.destroy(); };
}
