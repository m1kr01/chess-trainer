// Точная таблица «король и пешка против короля»: строится один раз перебором от конца.
let T = null; // 1 = выигрыш стороны с пешкой; индекс: ход(0 — сильная), король, слабый король, пешка
const ix = (t, k, l, p) => ((t * 64 + k) * 64 + l) * 64 + p, far = (a, b) => Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 3) - (b >> 3)));
const N8 = Array.from({ length: 64 }, (_, s) => Array.from({ length: 64 }, (_, t) => t).filter(t => far(s, t) === 1));
const hits = (p, s) => (s >> 3) === (p >> 3) + 1 && Math.abs((s & 7) - (p & 7)) === 1;
function build() {
  T = new Uint8Array(2 * 64 ** 3); const ok = (k, l, p) => k !== l && k !== p && l !== p && far(k, l) > 1;
  for (let again = true; again;) {
    again = false;
    for (let p = 48 + 7; p >= 8; p--) for (let k = 0; k < 64; k++) for (let l = 0; l < 64; l++) {
      if (!ok(k, l, p)) continue;
      const a = ix(0, k, l, p);
      if (!T[a] && !hits(p, l)) { // ход сильной стороны
        let w = N8[k].some(n => n !== p && far(n, l) > 1 && T[ix(1, n, l, p)]);
        const u = p + 8; if (!w && u !== k && u !== l) { if (u > 55) w = promo(k, l, u); else w = !!T[ix(1, k, l, u)] || (p < 16 && u + 8 !== k && u + 8 !== l && !!T[ix(1, k, l, u + 8)]); }
        if (w) { T[a] = 1; again = true; }
      }
      const b = ix(1, k, l, p);
      if (!T[b]) { const ms = N8[l].filter(n => far(n, k) > 1 && !hits(p, n) && n !== k); if (ms.length && ms.every(n => n !== p && T[ix(0, k, n, p)])) { T[b] = 1; again = true; } else if (!ms.length && hits(p, l)) { T[b] = 1; again = true; } }
    }
  }
}
function promo(k, l, q) { // ферзь или ладья не теряется сразу и это не пат
  if (far(l, q) === 1 && far(k, q) > 1) return false;
  const seen = (n, rook) => { if (n === q) return false; const dx = (n & 7) - (q & 7), dy = (n >> 3) - (q >> 3); if (dx && dy && (rook || Math.abs(dx) !== Math.abs(dy))) return false; const s = Math.sign(dx) + 8 * Math.sign(dy); for (let c = q + s; c !== n; c += s) if (c === k) return false; return true; };
  for (const rook of [false, true]) if (seen(l, rook) || N8[l].some(n => far(n, k) > 1 && !seen(n, rook))) return true; return false;
}
// 'w' | 'b' | 'draw' — точный результат; null — другой материал
export function kpk(c) {
  const x = c.board().flat().filter(Boolean); if (x.length !== 3) return null; const p = x.find(y => y.type === 'p'); if (!p) return null; if (!T) build();
  const f = p.color === 'w' ? 0 : 56, s = q => ((q.charCodeAt(0) - 97) + (q[1] - 1) * 8) ^ f, K = x.find(y => y.type === 'k' && y.color === p.color), l = x.find(y => y.type === 'k' && y.color !== p.color);
  return T[ix(c.turn() === p.color ? 0 : 1, s(K.square), s(l.square), s(p.square))] ? p.color : 'draw';
}
