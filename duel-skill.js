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
  // v 附近 tol 度以內有沒有特徵向量，而且不能用 have 裡的湊出來。有就回傳準確的那個。重複的特徵值整個平面都算，挑最近的整數方向
  const angle = (a, b) => Math.atan2(len(cross(a, b)), Math.abs(dot(a, b))) * 180 / Math.PI;
  function near(B, v, tol, have = []) {
    let best = null;
    for (const l of values(B)) {
      const basis = []; for (const u of solve(B.map((x, i) => x - l * I[i]), 1e-3, size(B) || 1).nul) { if (eigenAt(B, u) === null) continue; const w = basis.reduce((r, q) => r.map((x, i) => x - dot(u, q) * q[i]), u); basis.push(unit(w)); }
      if (!basis.length) continue;
      const p = basis.reduce((r, q) => r.map((x, i) => x + dot(v, q) * q[i]), [0, 0, 0]), off = len(p) < 1e-9 ? 90 : angle(p, v); if (off > tol || (best && off >= best.off)) continue;
      const nice = NICE.filter(u => eigenAt(B, u) !== null && angle(u, v) <= tol && free(have, u)).sort((x, y) => angle(x, v) - angle(y, v))[0]; const u = nice || neat(p); if (free(have, u)) best = { off, v: u };
    }
    return best && best.v;
  }

  // 從「不動」到 C 的中間狀態。轉動就真的用轉的，其他的直接一格一格變過去
  function path(C, t) {
    const T = [0, 3, 6, 1, 4, 7, 2, 5, 8].map(i => C[i]), turn = LA.times(T, C).every((x, i) => Math.abs(x - I[i]) < 1e-9) && det(C) > 0 && C[0] + C[4] + C[8] < 3 - 1e-9;
    if (!turn) return LA.lerp(I, C, t);
    const c = Math.max(-1, (C[0] + C[4] + C[8] - 1) / 2), a = Math.acos(c), ax = [C[7] - C[5], C[2] - C[6], C[3] - C[1]]; if (len(ax) < 1e-9) return LA.lerp(I, C, t);
    const [x, y, z] = unit(ax), s = Math.sin(a * t), k = 1 - Math.cos(a * t), K = [0, -z, y, z, 0, -x, -y, x, 0], KK = LA.times(K, K); return I.map((e, i) => e + s * K[i] + k * KK[i]);
  }

  const SK = { rank, nul: M => solve(M).nul, det, inverse, values, eigenAt, eigen, near, angle, path, free, pick, neat, apart, unit, len };
  if (typeof module !== 'undefined') module.exports = SK; else root.SK = SK;
})(this);
