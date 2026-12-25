// «Спросить у ИИ»: собирает позицию, расчёт движка и вопрос. Ничего не отправляет само: человек выбирает, куда вставить.
import { Chess } from '../vendor/chess.js';
import { evalText, toast } from './ui.js';
const line = (fen, pv = []) => { const c = new Chess(fen), out = []; for (const u of pv.slice(0, 8)) { const no = c.moveNumber(), t = c.turn(); try { const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); out.push((t === 'w' ? no + '.' : out.length ? '' : no + '...') + m.san); } catch { break; } } return out.join(' '); };
export function question({ fen, me, played, cp0, cp, best, reply, alts = [], moves = '' }) {
  const c = new Chess(fen), L = ['Ты шахматный тренер. Объясни простыми словами по-русски, для игрока с рейтингом около 1000.', '', `Позиция до хода (FEN): ${fen}`, `Я играю ${me === 'w' ? 'белыми' : 'чёрными'}, ходят ${c.turn() === 'w' ? 'белые' : 'чёрные'}.`]; if (moves) L.push(`Ходы до этой позиции: ${moves}`);
  L.push('', 'Расчёт Stockfish (оценки с моей стороны, верь им, а не своему счёту):');
  if (best?.length) L.push(`Лучший вариант: ${line(fen, best)}${cp0 === undefined ? '' : ` (${evalText(cp0)})`}`);
  for (const a of alts) L.push(`Тоже хорошо: ${line(fen, a.pv)} (${evalText(a.cp)})`);
  if (played) { const d = new Chess(fen); d.move(played); L.push(`Сыграно: ${played}${cp === undefined ? '' : ` (${evalText(cp)})`}${reply?.length ? `, дальше ${line(d.fen(), reply)}` : ''}`); }
  L.push('', played ? `Почему ${played} хуже? В чём идея лучшего хода и какой общий вывод запомнить? Не придумывай варианты, которых нет в расчёте.` : 'Какой здесь план у обеих сторон и почему лучший ход хорош? Не придумывай варианты, которых нет в расчёте.'); return L.join('\n');
}
export async function ask(q) {
  const text = question(q);
  if (navigator.share && matchMedia('(pointer:coarse)').matches) try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('Вопрос скопирован. Вставь его в любой чат с ИИ'); } catch { toast('Браузер не дал скопировать вопрос'); }
}
