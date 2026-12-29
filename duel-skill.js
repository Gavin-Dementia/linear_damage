// 四個技能要用的計算：秩、零空間、反矩陣、特徵向量。不碰畫面，矩陣照九個數寫。
// 對決裡的數字是小數，所以「等於 0」「在同一條線上」都留一點誤差。
(function (root) {
  'use strict';
  const LA = typeof module !== 'undefined' ? require('./linalg.js') : root.LA;
  const I = LA.I, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = v => Math.sqrt(dot(v, v)), unit = v => { const l = len(v) || 1; return v.map(x => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], apart = (a, b) => len(cross(unit(a), unit(b)));
  const size = M => Math.max(...M.map(Math.abs)), rows = M => [0, 3, 6].map(i => M.slice(i, i + 3));

  // 消去。回傳秩和零空間的一組基底
  function solve(M, tol = 1e-7, big = size(M)) {
    const R = rows(M), piv = []; let r = 0;
    for (let c = 0; c < 3 && r < 3; c++) {
      let p = r; for (let i = r + 1; i < 3; i++) if (Math.abs(R[i][c]) > Math.abs(R[p][c])) p = i;
      if (Math.abs(R[p][c]) <= tol * big || Math.abs(R[p][c]) < 1e-9) continue;
      [R[r], R[p]] = [R[p], R[r]]; const k = R[r][c]; R[r] = R[r].map(x => x / k);
      for (let i = 0; i < 3; i++) if (i !== r) { const f = R[i][c]; R[i] = R[i].map((x, j) => x - f * R[r][j]); }
      piv.push(c); r++;
    }
    const free = [0, 1, 2].filter(c => !piv.includes(c));
    return { rank: r, nul: free.map(f => { const v = [0, 0, 0]; v[f] = 1; piv.forEach((c, i) => { v[c] = -R[i][f]; }); return neat(v); }) };
  }
  const rank = M => solve(M).rank, det = M => dot(M.slice(0, 3), cross(M.slice(3, 6), M.slice(6, 9)));
  // 方向寫成最大的一格是 1，第一個不是 0 的格子是正的
  function neat(v) { const m = Math.max(...v.map(Math.abs)), s = Math.sign(v.find(x => Math.abs(x) > 1e-6 * m) || 1); return v.map(x => { const y = x * s / m, r = Math.round(y); return Math.abs(y - r) < 1e-6 ? r + 0 : y; }); }

  function inverse(M) {
    if (rank(M) < 3) return null;
    const [a, b, c] = rows(M), d = det(M), p = [cross(b, c), cross(c, a), cross(a, b)];
    return [0, 1, 2].flatMap(i => p.map(v => v[i] / d + 0));
  }

  // 實的特徵值。重複的只列一次；有一對複數時只剩一個
  function values(B) {
    const s = size(B); if (s < 1e-9) return [0];
    const [a, b, c, d, e, f, g, h, i] = B.map(x => x / s), t = (a + e + i) / 3, m = a * e - b * d + a * i - c * g + e * i - f * h, D = det([a, b, c, d, e, f, g, h, i]);
    const p = m - 3 * t * t, q = -2 * t ** 3 + m * t - D, disc = -4 * p ** 3 - 27 * q * q;
    let ys;
    if (disc < -1e-9) { const w = Math.sqrt(q * q / 4 + p ** 3 / 27); ys = [Math.cbrt(-q / 2 + w) + Math.cbrt(-q / 2 - w)]; }
    else if (p > -1e-7) ys = [Math.cbrt(-q)];
    else { const k = 2 * Math.sqrt(-p / 3), th = Math.acos(Math.max(-1, Math.min(1, 3 * q / (p * k)))) / 3; ys = [0, 1, 2].map(j => k * Math.cos(th - 2 * Math.PI * j / 3)); }
    const out = [];
    for (const y of ys) { const o = out.find(u => Math.abs(u[0] - y) < 1e-4); if (o) { o[0] = (o[0] * o[1] + y) / (o[1] + 1); o[1]++; } else out.push([y, 1]); }
    return out.map(o => (o[0] + t) * s);
  }
  // Bv 有沒有留在 v 那條線上。有的話回傳 λ，沒有就回傳 null。壓成 0 也算，λ = 0
  function eigenAt(B, v) {
    const w = LA.mul(B, ...v), s = size(B);
    if (len(w) <= 1e-5 * s * len(v)) return 0;
    return apart(w, v) < 1e-4 ? dot(w, v) / dot(v, v) : null;
  }
  const NICE = [[0, 0, 1], [0, 1, 0], [1, 0, 0], [1, 1, 0], [1, -1, 0], [0, 1, 1], [0, 1, -1], [1, 0, 1], [1, 0, -1], [1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1]];
  const free = (set, v) => solve([...set, v, [0, 0, 0], [0, 0, 0]].slice(0, 3).flat(), 1e-3).rank === set.length + 1;
  const pick = list => list.reduce((s, v) => s.length < 3 && free(s, v) ? [...s, v] : s, []);
  // 還能找到哪些不相依的特徵向量。have 是已經找到的。先挑整數的方向
  function eigen(B, have = []) {
    const base = pick(have), raw = values(B).flatMap(l => solve(B.map((x, i) => x - l * I[i]), 1e-3, size(B) || 1).nul);
    return pick([...base, ...[...NICE.filter(v => eigenAt(B, v) !== null), ...raw.filter(v => eigenAt(B, v) !== null)]]).slice(base.length);
  }
  // 五個候選方向：還沒找到的特徵向量，加上明顯不是的
  function guess(B, have, rnd) {
    const good = eigen(B, have), far = v => eigenAt(B, v) === null && apart(LA.mul(B, ...v), v) > 0.25 && [...good, ...have].every(u => apart(u, v) > 0.3), out = [];
    const ugly = good.filter(v => v.some(x => x !== Math.round(x))), wild = Array.from({ length: 40 }, () => neat([0, 1, 2].map(i => rnd() * 2 - 1)));
    const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    // 特徵向量帶小數的時候，假的也帶小數，不能只看數字好不好看
    for (const v of [...(ugly.length ? wild.filter(far).slice(0, 2) : []), ...mix(NICE.slice()), ...wild]) if (out.length < 5 - good.length && far(v) && out.every(u => apart(u, v) > 0.3)) out.push(v);
    return mix([...good, ...out]);
  }

  const SK = { rank, nul: M => solve(M).nul, det, inverse, values, eigenAt, eigen, guess, pick, neat, apart, unit, len };
  if (typeof module !== 'undefined') module.exports = SK; else root.SK = SK;
})(this);
