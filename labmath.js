// 實驗用的計算。輸入的數字先轉成精確分數（BigInt），消去、秩、行列式都不會有捨入誤差，
// 所以「是不是奇異」「有沒有解」是算出來的，不是用誤差範圍猜的。
(function (root) {
  'use strict';

  /* ---------- 分數 ---------- */
  const gcd = (a, b) => { if (a < 0n) a = -a; if (b < 0n) b = -b; while (b) [a, b] = [b, a % b]; return a; };
  const q = (n, d = 1n) => {
    n = BigInt(n); d = BigInt(d);
    if (d < 0n) { n = -n; d = -d; }
    const g = gcd(n, d) || 1n;
    return { n: n / g, d: d / g };
  };
  const ZERO = q(0), ONE = q(1);
  const add = (a, b) => q(a.n * b.d + b.n * a.d, a.d * b.d);
  const sub = (a, b) => q(a.n * b.d - b.n * a.d, a.d * b.d);
  const mul = (a, b) => q(a.n * b.n, a.d * b.d);
  const div = (a, b) => q(a.n * b.d, a.d * b.n);
  const isZero = a => a.n === 0n;
  const same = (a, b) => a.n === b.n && a.d === b.d;
  const sum = list => list.reduce(add, ZERO);
  const dot = (u, v) => sum(u.map((a, i) => mul(a, v[i])));

  // BigInt 太長時直接轉 Number 會變成 Infinity，先縮短
  function num(a) {
    const len = x => (x < 0n ? -x : x).toString().length;
    const cut = Math.max(0, Math.min(len(a.n), len(a.d)) - 30);
    if (!cut) return Number(a.n) / Number(a.d);
    const k = 10n ** BigInt(cut);
    return Number(a.n / k) / Number(a.d / k);
  }

  // 使用者打的字 → 分數。空白當 0。接受 -3、0.25、1/3、1e3、全形數字
  const BIG = 1e6, TINY = 1e-6;
  function parse(text) {
    const s = String(text).normalize('NFKC').replace(/[−–—]/g, '-').replace(/\s+/g, '');
    if (s === '') return { ok: true, value: ZERO, blank: true };
    if (s.length > 24) return { ok: false, why: '太長了' };
    const parts = s.split('/');
    if (parts.length > 2) return { ok: false, why: '看不懂' };
    const out = [];
    for (const p of parts) {
      const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d{1,2}))?$/i.exec(p);
      if (!m || !(m[2] || m[3])) return { ok: false, why: '看不懂' };
      const frac = m[3] || '', e = Number(m[4] || 0) - frac.length, digits = BigInt(m[2] + frac) * (m[1] === '-' ? -1n : 1n);
      out.push(e >= 0 ? q(digits * 10n ** BigInt(e)) : q(digits, 10n ** BigInt(-e)));
    }
    if (out[1] && isZero(out[1])) return { ok: false, why: '分母不能是 0' };
    const value = out[1] ? div(out[0], out[1]) : out[0], v = Math.abs(num(value));
    if (v > BIG) return { ok: false, why: '太大了，絕對值要在一百萬以內' };
    if (v > 0 && v < TINY) return { ok: false, why: '太小了，最小到 0.000001' };
    return { ok: true, value };
  }

  // 顯示小數：最多 digits 位，去掉尾巴的 0
  function dec(v, digits = 3) {
    if (!Number.isFinite(v)) return '太大';
    const a = Math.abs(v);
    if (a !== 0 && (a >= 1e7 || a < 0.5 * 10 ** -digits)) return v.toExponential(2).replace('e+', '×10^').replace('e-', '×10^-').replace('-', '−').replace('^-', '^−');
    const s = a.toFixed(digits).replace(/\.?0+$/, '');
    return (v < 0 && Number(s) !== 0 ? '−' : '') + s;
  }
  // 顯示分數：分母小就寫分數，不然寫小數
  const show = a => a.d === 1n && a.n < 10n ** 7n && a.n > -(10n ** 7n) ? String(a.n).replace('-', '−')
    : a.d <= 99n && a.n < 9999n && a.n > -9999n ? `${String(a.n).replace('-', '−')}/${a.d}` : dec(num(a));

  /* ---------- 2×2 的特徵值 ---------- */
  // A = [a, b, c, d]，分數。回傳 kind：two 兩個不同實根、all 每個向量都是、one 重根只有一個方向、complex 複數
  function eig2(A) {
    const [a, b, c, d] = A, tr = add(a, d), diff = sub(a, d);
    const disc = add(mul(diff, diff), mul(q(4), mul(b, c)));   // (a-d)² + 4bc，跟 tr² - 4det 一樣
    const det = sub(mul(a, d), mul(b, c)), N = A.map(num), t = num(tr);
    const unit = v => { const n = Math.hypot(...v), s = v[0] < 0 || (v[0] === 0 && v[1] < 0) ? -1 : 1; return v.map(x => x / n * s); };
    const vec = l => { const p = [N[1], l - N[0]], r = [l - N[3], N[2]]; return unit(Math.hypot(...p) > Math.hypot(...r) ? p : r); };
    if (disc.n < 0n) {
      const re = t / 2, im = Math.sqrt(-num(disc)) / 2;
      return { kind: 'complex', re, im, size: Math.hypot(re, im), angle: Math.atan2(im, re) * 180 / Math.PI, det, tr };
    }
    if (isZero(disc)) {
      const l = t / 2;
      if (isZero(b) && isZero(c)) return { kind: 'all', values: [l, l], vectors: [], det, tr };
      return { kind: 'one', values: [l, l], vectors: [vec(l)], det, tr };
    }
    const r = Math.sqrt(num(disc)), big = (t + (t < 0 ? -r : r)) / 2, D = num(det);
    // 小的那個用 det / 大的，避免兩個相近的數相減
    const values = [big, isZero(det) ? 0 : D / big];
    return { kind: 'two', values, vectors: values.map(vec), det, tr };
  }

  /* ---------- 消去 ---------- */
  const copy = M => M.map(r => r.slice());

  // 把 [A | b] 消成階梯形，每一步都記下來。M 是列的陣列，cols 是 A 有幾行
  function eliminate(A, b) {
    const m = A.length, n = A[0].length, M = A.map((r, i) => [...r, b[i]]), pivots = [];
    const steps = [{ kind: 'start', M: copy(M), pivots: [] }];
    let row = 0;
    for (let col = 0; col < n && row < m; col++) {
      let k = row;
      while (k < m && isZero(M[k][col])) k++;
      if (k === m) continue;                                  // 這一行沒有軸元
      if (k !== row) {
        [M[row], M[k]] = [M[k], M[row]];
        steps.push({ kind: 'swap', a: row, b: k, M: copy(M), pivots: pivots.slice() });
      }
      pivots.push([row, col]);
      for (let i = row + 1; i < m; i++) {
        if (isZero(M[i][col])) continue;
        const f = div(M[i][col], M[row][col]);
        M[i] = M[i].map((x, j) => sub(x, mul(f, M[row][j])));
        steps.push({ kind: 'sub', target: i, from: row, factor: f, M: copy(M), pivots: pivots.slice() });
      }
      row++;
    }
    const bad = M.findIndex((r, i) => i >= row && !isZero(r[n]));
    const result = bad >= 0 ? 'none' : row < n ? 'many' : 'one';
    steps.push({ kind: 'end', M: copy(M), pivots: pivots.slice() });
    return { steps, rank: row, pivots, result, x: bad >= 0 ? null : back(M, pivots, n), bad };
  }
  // 回代。自由變數取 0
  function back(M, pivots, n) {
    const x = Array(n).fill(ZERO);
    for (const [r, c] of pivots.slice().reverse()) {
      let v = M[r][n];
      for (let j = c + 1; j < n; j++) v = sub(v, mul(M[r][j], x[j]));
      x[c] = div(v, M[r][c]);
    }
    return x;
  }

  // 行空間：秩、哪幾行是基底、零空間的基底
  function space(A) {
    const n = A[0].length, zero = A.map(() => ZERO), e = eliminate(A, zero), M = e.steps[e.steps.length - 1].M;
    const pc = e.pivots.map(p => p[1]), free = [...Array(n).keys()].filter(j => !pc.includes(j));
    const nullspace = free.map(f => {
      const x = Array(n).fill(ZERO); x[f] = ONE;
      for (const [r, c] of e.pivots.slice().reverse()) {
        let v = ZERO;
        for (let j = c + 1; j < n; j++) v = sub(v, mul(M[r][j], x[j]));
        x[c] = div(v, M[r][c]);
      }
      return x;
    });
    return { rank: e.rank, pivotCols: pc, nullspace };
  }

  const det2 = ([a, b, c, d]) => sub(mul(a, d), mul(b, c));

  /* ---------- 最小平方：b ≈ C + D t ---------- */
  function fitLine(points) {
    const t = points.map(p => p[0]), b = points.map(p => p[1]), one = t.map(() => ONE);
    const N = [[dot(one, one), dot(one, t)], [dot(one, t), dot(t, t)]], rhs = [dot(one, b), dot(t, b)];
    const e = eliminate(N, rhs);
    if (e.rank < 2) return { ok: false, N, rhs };             // t 都相同（或只有一點），兩行相依
    const [C, D] = e.x, p = t.map(x => add(C, mul(D, x))), err = b.map((v, i) => sub(v, p[i]));
    return { ok: true, N, rhs, C, D, p, e: err, E: dot(err, err), check: [dot(one, err), dot(t, err)] };
  }

  /* ---------- 3×3 的特徵值（小數） ---------- */
  function eig3(A) {
    const s = Math.max(...A.map(Math.abs));
    if (s === 0) return [0, 0, 0].map(re => ({ re, im: 0 }));
    const [a, b, c, d, e, f, g, h, i] = A.map(x => x / s);
    const tr = a + e + i, m = a * e - b * d + a * i - c * g + e * i - f * h, det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
    // λ = t + tr/3，化成 t³ + pt + r = 0
    const k = tr / 3, p = m - tr * tr / 3, r = -det + tr * m / 3 - 2 * tr ** 3 / 27, D = (r / 2) ** 2 + (p / 3) ** 3;
    let roots;
    if (Math.abs(p) < 1e-10 && Math.abs(r) < 1e-14) roots = [[k, 0], [k, 0], [k, 0]];
    else if (D > 1e-15) {
      const w = Math.sqrt(D), u = Math.cbrt(-r / 2 + (r > 0 ? -w : w)), v = u ? -p / 3 / u : 0;
      roots = [[k + u + v, 0], [k - (u + v) / 2, Math.abs(u - v) * Math.sqrt(3) / 2], [k - (u + v) / 2, -Math.abs(u - v) * Math.sqrt(3) / 2]];
    } else {
      const R = 2 * Math.sqrt(Math.max(0, -p / 3)), th = Math.acos(Math.max(-1, Math.min(1, R ? 3 * r / (p * R) : 0))) / 3;
      roots = [0, 1, 2].map(j => [k + R * Math.cos(th - 2 * Math.PI * j / 3), 0]);
    }
    return roots.map(([re, im]) => ({ re: (Math.abs(re) < 1e-9 ? 0 : re) * s, im: im * s }))
      .sort((x, y) => Math.hypot(y.re, y.im) - Math.hypot(x.re, x.im));
  }
  // 冪法會不會停在一個方向
  function powerVerdict(ev) {
    const L = ev.map(e => Math.hypot(e.re, e.im));
    if (L[0] === 0) return { kind: 'zero' };
    if (Math.abs(ev[0].im) > 1e-9 * L[0]) return { kind: 'complex' };
    const others = ev.slice(1).filter((e, i) => Math.abs(L[i + 1] - L[0]) < 1e-5 * L[0]);
    if (others.some(e => Math.abs(e.im) > 1e-9 * L[0] || e.re * ev[0].re < 0)) return { kind: 'tie' };
    if (others.length) return { kind: 'repeat' };
    return { kind: 'ok', ratio: L[1] / L[0] };
  }

  /* ---------- 平面 n·x = d 切方塊 [-R, R]³，回傳多邊形的頂點 ---------- */
  function planePolygon(n, d, R) {
    const L = Math.hypot(...n);
    if (!L) return [];
    const u = n.map(v => v / L), D = d / L, pts = [];
    const C = [-R, R].flatMap(x => [-R, R].flatMap(y => [-R, R].map(z => [x, y, z])));
    const f = p => p[0] * u[0] + p[1] * u[1] + p[2] * u[2] - D, eps = 1e-9 * R;
    for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) {
      if (C[i].filter((v, k) => v !== C[j][k]).length !== 1) continue;
      const a = f(C[i]), b = f(C[j]);
      if (Math.abs(a) <= eps) pts.push(C[i]);
      if (Math.abs(b) <= eps) pts.push(C[j]);
      if (a * b < 0 && Math.abs(a) > eps && Math.abs(b) > eps) pts.push(C[i].map((v, k) => v + (C[j][k] - v) * a / (a - b)));
    }
    const uniq = pts.filter((p, i) => !pts.slice(0, i).some(o => Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) < 1e-6 * R));
    if (uniq.length < 3) return [];
    const m = [0, 1, 2].map(k => uniq.reduce((s, p) => s + p[k], 0) / uniq.length);
    const e1 = uniq[0].map((v, k) => v - m[k]), e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];
    const ang = p => { const w = p.map((v, k) => v - m[k]); return Math.atan2(w[0] * e2[0] + w[1] * e2[1] + w[2] * e2[2], w[0] * e1[0] + w[1] * e1[1] + w[2] * e1[2]); };
    return uniq.sort((a, b) => ang(a) - ang(b));
  }

  const LM = { q, ZERO, ONE, add, sub, mul, div, isZero, same, dot, num, parse, dec, show, eig2, eliminate, space, det2, fitLine, eig3, powerVerdict, planePolygon };
  if (typeof module !== 'undefined') module.exports = LM; else root.LM = LM;
})(this);
