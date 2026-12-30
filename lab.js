// 實驗：自己填數字，畫面跟著變。計算在 labmath.js，算式的排版在 formula.js，這裡只管畫面和操作。
(function (root) {
  'use strict';
  const { parse, dec, show, num, eig2, det2, eliminate, space, fitLine, eig3, powerVerdict, planePolygon, isZero, sub: minus2, mul, add, dot, T, col, mm, eye } = LM;
  const { charMath, vecMath, rows, zeros, neg } = LabMath, q = LM.q;
  const { C, h, sk, ring, hatch, pen, tint } = Pencil;
  const $ = id => document.getElementById(id);
  const cv = $('lab-cv'), cx = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const save = (k, v) => { try { localStorage.setItem('ld-lab-' + k, JSON.stringify(v)); } catch { /* 無痕模式 */ } };
  const load = k => { try { return JSON.parse(localStorage.getItem('ld-lab-' + k)); } catch { return null; } };

  let size = 0, boil = 0, R = 1, exp = null;
  const cam = { yaw: 0.6, tilt: 0.45 };
  const st = { raw: {}, val: {}, x: {} };                       // 打的字、算好的分數、每個實驗自己的狀態

  /* ---------- 平面圖 ---------- */
  const X = x => size / 2 + x / R * size * 0.46, Y = y => size / 2 - y / R * size * 0.46;
  const line = (a, b, seed, amp = 1) => sk(cx, a[0], a[1], b[0], b[1], seed + boil, amp);
  const at2 = p => [X(p[0]), Y(p[1])];
  const stroke = (w, a, fn, dash = []) => { pen(cx, w, a); cx.setLineDash(dash); cx.beginPath(); fn(); cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1; };
  const nice = r => { const p = 10 ** Math.floor(Math.log10(r)); return [1, 2, 5, 10].map(k => k * p).find(k => r / k <= 5); };

  function text(s, x, y, fs = 17, bold = true) {
    cx.font = `${bold ? 700 : 400} ${fs}px "LXGW WenKai TC", "Kaiti TC", serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    const half = cx.measureText(s).width / 2 + 4; x = Math.max(half, Math.min(size - half, x)); y = Math.max(12, Math.min(size - 12, y));
    cx.globalAlpha = 1; cx.strokeStyle = C.paper; cx.lineWidth = 5; cx.lineJoin = 'round'; cx.strokeText(s, x, y); cx.fillStyle = C.on || C.ink; cx.fillText(s, x, y);
  }
  function plane() {
    const u = nice(R), n = Math.ceil(R * 1.1 / u), e = R * 1.08;
    stroke(1, 0.2, () => { for (let i = -n; i <= n; i++) if (i) { line([X(i * u), Y(-e)], [X(i * u), Y(e)], i); line([X(-e), Y(i * u)], [X(e), Y(i * u)], i + 90); } });
    tint(C.ax[1], () => stroke(1.8, 0.8, () => { for (const s of [0, 7]) line([X(0), Y(-e)], [X(0), Y(e)], s); })); tint(C.ax[0], () => stroke(1.8, 0.8, () => { for (const s of [0, 7]) line([X(-e), Y(0)], [X(e), Y(0)], s + 50); }));
    for (let i = -n; i <= n; i++) if (i && Math.abs(i * u) < R) {
      cx.fillStyle = C.ink; cx.globalAlpha = 0.65; cx.font = '13px "LXGW WenKai TC", serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText(dec(i * u, 6), X(i * u), Y(0) + 13); cx.fillText(dec(i * u, 6), X(0) - 15, Y(i * u));
    }
    cx.globalAlpha = 1;
  }
  // 箭頭。a、b 是畫面座標。放進去的 x 畫綠色，乘完的 Ax 畫紫色，其他用鉛筆
  const hueOf = s => /^x$/.test(s) ? C.v : /^(Ax|Aᵏx)/.test(s) ? C.w : null;
  function arrow(a, b, label, w, dash, al) { tint(hueOf(label) || C.on, () => arrow1(a, b, label, w, dash, al)); }
  function arrow1(a, b, label, w = 2.4, dash = [], al = 1) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 3) { cx.globalAlpha = al; cx.fillStyle = C.on || C.ink; cx.beginPath(); cx.arc(b[0], b[1], 4, 0, 7); cx.fill(); cx.globalAlpha = 1; if (label) text(label, b[0] + 18, b[1] - 16); return; }
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], t = Math.min(13, L * 0.4), wing = s => [b[0] - u[0] * t - u[1] * s * t * 0.45, b[1] - u[1] * t + u[0] * s * t * 0.45];
    stroke(w, al, () => { line(a, b, 3); line(a, b, 23, 0.7); }, dash);
    stroke(w, al, () => { line(wing(1), b, 5, 0.5); line(wing(-1), b, 9, 0.5); });
    if (label) text(label, b[0] + u[0] * 17 - u[1] * 7, b[1] + u[1] * 17 + u[0] * 7);
  }
  const knob = p => { cx.fillStyle = C.paper; cx.beginPath(); cx.arc(p[0], p[1], 9, 0, 7); cx.fill(); stroke(2, 1, () => { ring(cx, p[0], p[1], 9, 4 + boil); hatch(cx, p[0], p[1], 8, 4, -0.8, boil); }); };
  const shape = (pts, close = true) => { pts.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](p[0], p[1])); if (close) cx.closePath(); };
  function shade(pts, gap, ang, a = 0.4) {                      // 多邊形裡塗排線
    cx.save(); cx.beginPath(); shape(pts); cx.clip();
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
    const r = Math.min(size, Math.hypot(Math.max(...xs) - mx, Math.max(...ys) - my) + 2);
    stroke(1.2, a, () => hatch(cx, Math.max(0, Math.min(size, mx)), Math.max(0, Math.min(size, my)), r, gap, ang, 1)); cx.restore();
  }

  /* ---------- 立體圖。p 是真正的座標，除以 R 之後投影 ---------- */
  let V = LA.view(cam.yaw, cam.tilt);
  let mid = [0, 0, 0], mag = 1;                                 // 動畫可以換中心、放大
  function at3(p) { const [a, b, c] = LA.mul(V, (p[0] - mid[0]) / R, (p[1] - mid[1]) / R, (p[2] - mid[2]) / R), k = size * 1.12 * mag / (4 - c); return [size / 2 + a * k, size / 2 - b * k, c, k]; }
  function axes3(box = true) {
    const e = R, name = ['x', 'y', 'z'];
    if (box) stroke(1, 0.25, () => { for (const s of [-1, 1]) for (const t of [-1, 1]) for (let k = 0; k < 3; k++) { const p = [0, 0, 0], q = [0, 0, 0], i = (k + 1) % 3, j = (k + 2) % 3; p[i] = q[i] = s * e; p[j] = q[j] = t * e; p[k] = -e; q[k] = e; line(at3(p), at3(q), k * 9 + s + t * 3); } });
    for (let k = 0; k < 3; k++) { const p = [0, 0, 0], q = [0, 0, 0]; p[k] = -e; q[k] = e; const t = at3([0, 1, 2].map(j => j === k ? e * 1.1 : 0)); tint(C.ax[k], () => { stroke(1.8, 0.8, () => line(at3(p), at3(q), k * 5)); text(name[k], t[0], t[1], 16); }); }
  }
  const arrow3 = (p, label, w, dash) => arrow(at3([0, 0, 0]), at3(p), label, w, dash);
  function face(poly, ang, gap = 9, a = 0.32) { if (poly.length < 3) return; const p = poly.map(at3); shade(p, gap, ang, a); stroke(1.8, 0.9, () => p.forEach((b, i) => line(b, p[(i + 1) % p.length], i * 7))); }

  // 幾個向量張開的子空間：點、線、平面。整個空間就不畫
  function sub3(basis, ang) {
    const b = basis.map(v => { const m = most(v); return v.map(x => x / m); });
    if (b.length === 1) { const k = R / most(b[0]); stroke(2, 0.9, () => line(at3(b[0].map(x => -x * k)), at3(b[0].map(x => x * k)), 3), [12, 7]); }
    if (b.length === 2) { const [p, q] = b; face(planePolygon([p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], 0, R), ang); }
    if (!b.length) { const p = at3([0, 0, 0]); cx.fillStyle = C.ink; cx.beginPath(); cx.arc(p[0], p[1], 5, 0, 7); cx.fill(); }
  }

  /* ---------- 文字 ---------- */
  const vec = v => `(${v.map(x => typeof x === 'number' ? dec(x) : show(x)).join(', ')})`;
  const sub = i => '₁₂₃₄₅₆₇₈'[i];
  const table = (M, { bar = -1, pivots = [], on = -1 } = {}) => `<table>${M.map((r, i) => `<tr class="${i === on ? 'on' : ''}">${r.map((v, j) =>
    `<td class="${j === bar ? 'b' : ''}${pivots.some(p => p[0] === i && p[1] === j) ? ' p' : ''}">${show(v)}</td>`).join('')}</tr>`).join('')}</table>`;
  const N = list => list.map(num);
  const most = (...v) => Math.max(...v.flat(Infinity).map(Math.abs));

  /* ---------- 實驗。照課程加的在 lab-more.js ---------- */
  const OLD = [
    {
      id: 'eigen', unit: 2, name: '特徵向量', about: '拖曳 x，看 Ax 往哪裡指',
      intro: '細箭頭是 x，粗箭頭是 Ax。轉動 x，找出 Ax 跟 x 在同一條線上的方向，那就是特徵向量。虛線是單位圓，實線是它乘上 A 之後的樣子。',
      hint: '拖曳 x 的圓點', fields: [{ id: 'A', name: 'A', rows: 2, cols: 2 }, { id: 'x', name: 'x', rows: 2, cols: 1 }],
      tries: [
        { name: '對稱', A: '2 1 1 2', x: '1 0', ask: '轉 x 一圈，有幾條線讓 Ax 跟 x 同方向？兩條線夾幾度？', ans: '兩條：(1, 1) 的方向，λ = 3；(1, −1) 的方向，λ = 1。夾 90 度。對稱矩陣的特徵向量互相垂直。' },
        { name: '旋轉 90 度', A: '0 -1 1 0', x: '1 0', ask: '找得到特徵向量嗎？', ans: '找不到。每個 x 都被轉了 90 度，沒有一個留在原來的線上。特徵值是複數 i 和 −i。' },
        { name: '剪切', A: '1 1 0 1', x: '0 1', ask: '這次有幾條線？', ans: '只有一條，就是橫軸。λ = 1 是重根，但只有一個方向，湊不滿兩個特徵向量。' },
        { name: '奇異', A: '1 2 2 4', x: '1 1', ask: '把 x 拖到哪個方向，Ax 會變成 0？圓變成什麼？', ans: 'x 在 (2, −1) 的方向，Ax = 0，也就是 λ = 0。圓被壓成一條線段。' },
        { name: '慢慢靠過去', A: '1.1 0.3 0.3 0.5', x: '0 1', ask: '把 x 設成現在的 Ax，重複幾次，x 停在哪個方向？', ans: '停在 λ₁ ≈ 1.224 的方向 (0.924, 0.383)。按「把 Ax 當成新的 x」可以試。' },
      ],
      calc(v) {
        const A = N(v.A), x = N(v.x), y = [A[0] * x[0] + A[1] * x[1], A[2] * x[0] + A[3] * x[1]];
        const lx = Math.hypot(...x), ly = Math.hypot(...y), sin = lx && ly ? (x[0] * y[1] - x[1] * y[0]) / lx / ly : 0;
        return { A, x, y, lx, ly, sin, e: eig2(v.A), turn: Math.atan2(x[0] * y[1] - x[1] * y[0], x[0] * y[0] + x[1] * y[1]) * 180 / Math.PI };
      },
      fit: r => Math.max(1, r.lx, r.ly, Math.hypot(r.A[0], r.A[1]), Math.hypot(r.A[2], r.A[3])),
      draw(r) {
        plane();
        const c = [...Array(73)].map((_, i) => [Math.cos(i * Math.PI / 36), Math.sin(i * Math.PI / 36)]);
        stroke(1.4, 0.6, () => shape(c.map(at2)), [5, 5]);
        const el = c.map(([a, b]) => at2([r.A[0] * a + r.A[1] * b, r.A[2] * a + r.A[3] * b]));
        tint(C.w, () => { shade(el, 9, -0.8, 0.35); stroke(1.8, 0.85, () => shape(el)); });
        if (st.x.show && r.e.vectors) for (const u of r.e.vectors || []) stroke(1.8, 0.9, () => line(at2(u.map(a => -a * R * 1.1)), at2(u.map(a => a * R * 1.1)), 2), [12, 7]);
        // 特徵向量的長度從 1 變成幾倍
        if (st.x.show && r.e.vectors) r.e.vectors.forEach((u, i) => { const l = r.e.values[i], p = u.map(a => a * l), L = Math.abs(l) / R; text(`${dec(l, 2)} 倍`, X(p[0]) - u[1] * 24, Y(p[1]) - u[0] * 24, 15); if (L > 0.02) stroke(5, 0.45, () => line(at2([0, 0]), at2(p), 4)); });
        arrow(at2([0, 0]), at2(r.y), 'Ax', 4.2); tint(C.v, () => { arrow(at2([0, 0]), at2(r.x), '', 2); knob(at2(r.x)); text('x', X(r.x[0]) + 16, Y(r.x[1]) + 14); });
      },
      grab: r => [{ p: r.x, set: p => put('x', p) }],
      acts: [{ name: () => st.x.show ? '隱藏答案' : '顯示特徵向量', go() { st.x.show = !st.x.show; } },
        { name: () => '把 Ax 當成新的 x', go(r) { if (r.ly) put('x', r.y.map(a => a / r.ly), 0.001); }, off: r => !r.ly }],
      math(r, v) {
        const A = rows(v.A, 2), D = LM.diag2(A), y = mm(A, col(v.x));
        return ['Ax：', [A, col(v.x), '=', y], ...charMath(A, D), ...vecMath(A, D)];
      },
      read(r, v) {
        const { e } = r, out = [`<div>x = ${vec(v.x)}，Ax = ${vec(r.y)}</div>`];
        if (!r.lx) out.push('<div class="big">x 是 0。零向量不算特徵向量，拖開它</div>');
        else if (!r.ly) out.push('<div class="big">Ax = 0。x 是 λ = 0 的特徵向量</div>');
        else if (Math.abs(r.sin) < 0.02) out.push(`<div class="big">Ax 跟 x 在同一條線上，λ ≈ ${dec((r.turn > 90 || r.turn < -90 ? -1 : 1) * r.ly / r.lx, 2)}</div>`);
        else out.push(`<div>Ax 從 x 的方向${r.turn > 0 ? '逆' : '順'}時針轉了 ${dec(Math.abs(r.turn), 1)} 度</div>`);
        if (R > 40 * Math.max(r.lx, 1e-9) && r.lx) out.push('<div>Ax 比 x 長很多，圖縮小了，x 只剩一點</div>');
        if (st.x.show) out.push(e.kind === 'complex' ? `<div>特徵值是複數 ${dec(e.re)} ± ${dec(e.im)}i。沒有實的特徵向量，每個 x 都會轉向</div>`
          : e.kind === 'all' ? `<div>A 是 ${dec(e.values[0])} 乘單位矩陣，每個向量都是特徵向量</div>`
            : e.kind === 'one' ? `<div>λ = ${dec(e.values[0])}，重根，只有一個方向 ${vec(e.vectors[0])}</div>`
              : e.values.map((l, i) => `<div>λ${sub(i)} = ${dec(l)}，方向 ${vec(e.vectors[i])}</div>`).join(''));
        return out.join('');
      },
    },
    {
      id: 'det', unit: 2, name: '行列式', about: '拖曳兩個行向量，看面積和正反面',
      intro: 'A 的兩行是 a₁ 和 a₂。面積 1 的方格（虛線）乘上 A，變成 a₁、a₂ 張開的平行四邊形。行列式是它的面積，正負表示有沒有翻面。看字母 F。',
      hint: '拖曳 a₁、a₂ 的圓點', fields: [{ id: 'A', name: 'A', rows: 2, cols: 2 }],
      tries: [
        { name: '一般', A: '2 1 1 3', ask: '把第二行換成 a₁ + a₂，也就是 (3, 4)，面積變了嗎？', ans: '沒變，還是 5。平行四邊形沿著 a₁ 滑過去，底和高都一樣。' },
        { name: '翻面', A: '0 1 1 0', ask: 'F 變成什麼樣子？面積是多少？', ans: '面積還是 1，但 F 左右相反了，所以行列式是 −1。這個矩陣把兩行交換。' },
        { name: '壓扁', A: '2 1 4 2', ask: '面積為什麼是 0？這個矩陣有反矩陣嗎？', ans: 'a₁ 是 a₂ 的 2 倍，兩個箭頭在同一條線上。整個平面被壓成一條線，很多點落在同一處，回不去，所以沒有反矩陣。' },
        { name: '旋轉', A: '0.6 -0.8 0.8 0.6', ask: '形狀變了嗎？', ans: '沒有，只是轉了大約 53 度，行列式是 1。' },
      ],
      calc: v => ({ A: N(v.A), d: det2(v.A) }),
      fit: r => Math.max(1.3, Math.hypot(r.A[0], r.A[2]), Math.hypot(r.A[1], r.A[3]), Math.hypot(r.A[0] + r.A[1], r.A[2] + r.A[3])),
      draw(r) {
        const T = ([x, y]) => at2([r.A[0] * x + r.A[1] * y, r.A[2] * x + r.A[3] * y]), box = [[0, 0], [1, 0], [1, 1], [0, 1]];
        plane(); stroke(1.4, 0.7, () => shape(box.map(at2)), [5, 5]);
        const p = box.map(T), neg = r.d.n < 0n;
        tint(C.w, () => { shade(p, 7, -0.8, 0.5); if (neg) shade(p, 7, 0.8, 0.5); stroke(1.8, 1, () => p.forEach((a, i) => line(a, p[(i + 1) % 4], i * 5))); });
        const F = [[[.35, .2], [.35, .8]], [[.35, .8], [.7, .8]], [[.35, .52], [.6, .52]]];
        for (const [c, w] of [[C.paper, 9], [C.ink, 3.4]]) { pen(cx, w); cx.strokeStyle = c; cx.beginPath(); for (const s of F) { const [a, b] = s.map(T); cx.moveTo(...a); cx.lineTo(...b); } cx.stroke(); }
        const far = p[2], one = at2([1, 1]), D = LM.show(r.d.n < 0n ? LM.sub(LM.ZERO, r.d) : r.d);
        if (Math.hypot(one[0] - size / 2, one[1] - size / 2) > 24) text('1', one[0] + 9, one[1] - 11, 15);
        if (!isZero(r.d) && Math.hypot(far[0] - one[0], far[1] - one[1]) > 24) text(D, far[0] + 14, far[1] - 14, 17);
        text(`面積 1 → ${D}${neg ? '，翻面' : isZero(r.d) ? '，壓扁' : ''}`, size / 4, 16, 17);
        [[r.A[0], r.A[2]], [r.A[1], r.A[3]]].forEach((a, i) => { arrow(at2([0, 0]), at2(a), '', 3); knob(at2(a)); text('a' + sub(i), X(a[0]) + 18, Y(a[1]) - 16); });
      },
      grab: r => [0, 1].map(i => ({ p: [r.A[i], r.A[i + 2]], set: p => { const A = st.raw.A.slice(); const s = round(p); A[i] = s[0]; A[i + 2] = s[1]; set('A', A); } })),
      math(r, v) {
        const [a, b, c, d] = v.A, A = rows(v.A, 2), D = r.d, out = [['det A', '=', { det: A }, '=', a, '·', d, '−', b, '·', c, '=', D]];
        if (isZero(D)) return [...out, '反矩陣要除以 det A，這裡是 0，除不了。'];
        const inv = LM.inverse(A);
        return [...out, '反矩陣：對角線交換，另外兩個變號，除以 det A。', ['A⁻¹', '=', { over: [[q(1)], [D]] }, [[d, neg(b)], [neg(c), a]], '=', inv], '乘回去是 I：', [A, inv, '=', eye(2)]];
      },
      read(r, v) {
        const [a, b, c, d] = v.A.map(show), D = r.d, w = s => /^[−-]/.test(s) ? `(${s})` : s;
        return `<div>det A = ${w(a)}·${w(d)} − ${w(b)}·${w(c)}</div><div class="big">det A = ${show(D)}</div>` + (isZero(D)
          ? `<div>${v.A.every(isZero) ? '整個平面都壓到原點' : '平面壓成一條線'}，沒有反矩陣</div>`
          : `<div>面積是原來的 ${show(D.n < 0n ? LM.sub(LM.ZERO, D) : D)} 倍，${D.n < 0n ? '翻面了' : '沒有翻面'}</div>`);
      },
    },
    {
      id: 'elim', unit: 1, name: '消去法', about: '一步一步解 Ax = b，看三個平面怎麼動',
      intro: '每一列方程式是一個平面，解是三個平面共同的點。消去時平面會轉動，但共同的點不動。圈起來的數字是軸元。',
      hint: '拖曳可以轉動', solid: true, fields: [{ id: 'A', name: 'A', rows: 3, cols: 3 }, { id: 'b', name: 'b', rows: 3, cols: 1 }],
      tries: [
        { name: '一個解', A: '1 1 1 1 2 3 1 -1 1', b: '3 5 3', ask: '一直按「下一步」。哪個點一直沒有動？', ans: '標著「解」的那一點，(2, 0, 1)。消去只是把方程式相減，原來的解還是解。' },
        { name: '要換列', A: '0 1 1 1 0 1 1 1 0', b: '2 2 2', ask: '第一步為什麼不能直接消去？', ans: '左上角是 0，不能當軸元，要先跟下面的列交換。解是 (1, 1, 1)。' },
        { name: '無解', A: '1 1 1 1 2 3 2 3 4', b: '1 2 4', ask: 'b 的第三個數改成多少才有解？', ans: '改成 3。A 的第三列是前兩列相加，b 也要符合：1 + 2 = 3。改了之後有無限多解。' },
        { name: '無限多解', A: '1 1 1 1 2 3 2 3 4', b: '1 2 3', ask: '三個平面的交集是什麼？', ans: '一條線。線上每一點都是解。消去後第三列變成 0 = 0，少了一個條件。' },
      ],
      calc(v) { const A = [0, 1, 2].map(i => v.A.slice(i * 3, i * 3 + 3)), e = eliminate(A, v.b); st.x.k = Math.min(st.x.k || 0, e.steps.length - 1); return { e, s: e.steps[st.x.k] }; },
      fit(r) {
        if (r.e.x) return Math.max(2, 1.5 * most(N(r.e.x)));
        const d = r.e.steps[0].M.map(N).map(m => { const L = Math.hypot(m[0], m[1], m[2]); return L ? Math.abs(m[3]) / L : 0; });
        return Math.max(2, 1.6 * Math.max(...d));
      },
      draw(r) {
        axes3();
        r.s.M.map(N).forEach((m, i) => { const p = planePolygon(m, m[3], R); if (p.length < 3) return; face(p, [-0.8, 0.8, 0][i], [9, 10, 8][i]); const t = at3(p.reduce((a, b) => b[2] > a[2] ? b : a)); text('列 ' + (i + 1), t[0], t[1] - 10, 15); });
        if (r.e.result === 'one') { const p = at3(N(r.e.x)); cx.fillStyle = C.paper; cx.beginPath(); cx.arc(p[0], p[1], 10, 0, 7); cx.fill(); cx.fillStyle = C.ink; cx.beginPath(); cx.arc(p[0], p[1], 7, 0, 7); cx.fill(); text('解', p[0] + 22, p[1]); }
      },
      acts: [{ name: () => '上一步', go() { st.x.k--; }, off: () => !st.x.k }, { name: () => '下一步', go() { st.x.k++; }, off: r => st.x.k >= r.e.steps.length - 1 }, { name: () => '從頭', go() { st.x.k = 0; }, off: () => !st.x.k }],
      math(r, v) {
        const A = rows(v.A, 3), s = r.s, M = r.e.steps[r.e.steps.length - 1].M, name = j => 'x' + sub(j), out = ['Ax = b：', [A, [['x₁'], ['x₂'], ['x₃']], '=', col(v.b)]];
        if (s.kind === 'sub') { const p = r.e.steps[st.x.k - 1].M; out.push(`這一步，第 ${s.target + 1} 列減 ${show(s.factor)} 倍的第 ${s.from + 1} 列：`, [`倍數`, '=', { over: [[p[s.target][s.pivots.at(-1)[1]]], [p[s.from][s.pivots.at(-1)[1]]]] }, '=', s.factor], [[p[s.target]], '−', s.factor, '·', [p[s.from]], '=', [s.M[s.target]]]); }
        if (s.kind !== 'end') return [...out, '按「下一步」，這裡會寫出那一步的算式。'];
        if (r.e.result === 'none') return [...out, `第 ${r.e.bad + 1} 列變成 0 = ${show(M[r.e.bad][3])}：`, [q(0), '≠', M[r.e.bad][3]]];
        const free = [0, 1, 2].filter(j => !r.e.pivots.some(p => p[1] === j));
        if (free.length) out.push(`${free.map(name).join('、')} 是自由變數，這裡取 0。`);
        out.push('從最下面一列往上代回：');
        for (const [i, c] of r.e.pivots.slice().reverse()) {
          const rest = [0, 1, 2].filter(j => j > c && !isZero(M[i][j]) && !free.includes(j)).flatMap(j => ['−', M[i][j], '·', r.e.x[j]]);
          out.push([name(c), '=', { over: [[M[i][3], ...rest], [M[i][c]]] }, '=', r.e.x[c]]);
        }
        return [...out, '代回原來的 A：', [A, col(r.e.x), '=', col(v.b)]];
      },
      read(r) {
        const s = r.s, n = r.e.steps.length - 1, row = i => `第 ${i + 1} 列`;
        const what = s.kind === 'start' ? '還沒開始。左邊是 A，線右邊是 b' : s.kind === 'swap' ? `${row(s.a)}的軸元位置是 0，跟${row(s.b)}交換`
          : s.kind === 'sub' ? `${row(s.target)} 減 ${show(s.factor).replace(/^(−.*)$/, '($1)')} × ${row(s.from)}` : '消去結束，從最下面一列往上代回';
        let out = `<div>步驟 ${st.x.k} / ${n}：${what}</div>${table(s.M, { bar: 3, pivots: s.pivots, on: s.target ?? s.a ?? -1 })}`;
        const flat = s.M.filter(m => m.slice(0, 3).every(isZero));
        if (flat.length) out += `<div>${flat.map(m => isZero(m[3]) ? '有一列變成 0 = 0，沒有平面，也沒有條件' : `有一列是 0 = ${show(m[3])}，不可能成立`).join('；')}</div>`;
        if (s.kind === 'end') out += `<div class="big">${r.e.result === 'one' ? `一個解：x = ${vec(r.e.x)}` : r.e.result === 'none' ? '無解。三個平面沒有共同的點' : `無限多解。其中一個是 ${vec(r.e.x)}，還有 ${3 - r.e.rank} 個自由變數`}</div>`;
        return out;
      },
    },
    {
      id: 'space', unit: 1, name: '行空間', about: '三個行向量張開的是線、平面，還是整個空間',
      intro: 'Ax 是 A 的三行 a₁、a₂、a₃ 的組合。所有組合合起來就是行空間。b 在行空間裡，Ax = b 才有解。',
      hint: '拖圓點改數字，拖空白處轉動', solid: true, pull: r => [...r.a.map((p, j) => ({ p, set: q => column('A', j, q) })), { p: r.b, set: q => put('b', q) }], fields: [{ id: 'A', name: 'A', rows: 3, cols: 3 }, { id: 'b', name: 'b', rows: 3, cols: 1 }],
      tries: [
        { name: '一個平面', A: '1 0 1 0 1 1 1 1 2', b: '1 -1 0', ask: '把 b 改成 (1, 0, 0)，還有解嗎？', ans: '沒有。a₃ = a₁ + a₂，三行都在同一個平面上。(1, −1, 0) = a₁ − a₂ 也在，(1, 0, 0) 不在。' },
        { name: '一條線', A: '1 2 3 2 4 6 1 2 3', b: '1 1 1', ask: 'b 要填什麼才有解？', ans: '(1, 2, 1) 的倍數。三行都在這條線上，秩是 1。' },
        { name: '整個空間', A: '1 1 0 0 1 1 1 0 1', b: '2 -1 1', ask: '換任何 b，會不會無解？', ans: '不會。秩是 3，三行不在同一個平面上，組合得出任何向量，而且只有一種組合。' },
      ],
      calc(v) { const A = [0, 1, 2].map(i => v.A.slice(i * 3, i * 3 + 3)), a = [0, 1, 2].map(j => N([A[0][j], A[1][j], A[2][j]])); return { a, b: N(v.b), s: space(A), e: eliminate(A, v.b) }; },
      fit: r => 1.15 * most(r.a, r.b) || 1,
      draw(r) {
        axes3(); const base = r.s.pivotCols.map(j => r.a[j]);
        sub3(base, -0.8);
        r.a.forEach((a, i) => arrow3(a, 'a' + sub(i), 2.4)); arrow3(r.b, 'b', 4.2, [9, 6]);
      },
      math(r, v) {
        const A = rows(v.A, 3), a = T(A), out = ['Ax 是三行的組合：', ['Ax', '=', ...a.flatMap((c, i) => [...(i ? ['+'] : []), 'x' + sub(i), col(c)])]];
        if (r.e.x) out.push('組合成 b：', [...a.flatMap((c, i) => [...(i ? ['+'] : []), r.e.x[i], col(c)]), '=', col(v.b)]);
        else { const y = space(a).nullspace.find(w => !isZero(dot(w, v.b))); out.push('找得到一個 y 跟三行都垂直，但跟 b 不垂直，所以 b 不在裡面：', [[y], A, '=', [[q(0), q(0), q(0)]]], [[y], col(v.b), '=', dot(y, v.b), '≠', q(0)]); }
        return r.s.nullspace.length ? [...out, '三行相依，有不是 0 的組合會得到 0：', ...r.s.nullspace.map(n => [A, col(n), '=', zeros(3)])] : [...out, '三行獨立：軸元有三個，只有 x = 0 會得到 0。'];
      },
      read(r) {
        const s = r.s, what = ['只有原點', '是一條線', '是一個平面', '是整個空間'][s.rank];
        return `<div class="big">秩 ${s.rank}，行空間${what}</div>` + (s.rank ? `<div>基底：${s.pivotCols.map(j => 'a' + sub(j)).join('、')}</div>` : '')
          + `<div>${r.e.result === 'none' ? 'b 不在行空間裡，Ax = b 無解' : `b 在行空間裡：b = ${r.e.x.map((c, i) => `${show(c).replace(/^(−.*)$/, '($1)')}·a${sub(i)}`).join(' + ')}${r.e.result === 'many' ? '，還有其他組合' : '，只有這一種組合'}`}</div>`
          + (s.nullspace.length ? `<div>Ax = 0 的解由 ${s.nullspace.map(vec).join('、')} 組成（零空間，${s.nullspace.length} 維）</div>` : '<div>Ax = 0 只有 x = 0</div>');
      },
    },
    {
      id: 'fit', unit: 2, name: '最小平方', about: '拖曳點，找離它們最近的直線',
      intro: '找一條線 b = C + Dt，讓每個點到線的鉛直距離平方加起來最小。點不在同一條線上時，Ax = b 無解，改解 AᵀAx̂ = Aᵀb。',
      hint: '拖曳點', points: true, fields: [{ id: 'P', name: '', rows: 4, cols: 2, heads: ['t', 'b'] }],
      tries: [
        { name: '四個點', P: '0 1 1 3 2 2 3 5', ask: '誤差 e 加起來是多少？拖動點之後呢？', ans: '一直是 0。e 跟 (1, 1, 1, 1) 垂直，也跟 t 垂直，這就是 Aᵀe = 0。' },
        { name: '一個點很遠', P: '0 0 1 1 2 2 3 3 4 12', ask: '前四個點在同一條線上。最後一個點把線拉走多少？', ans: '前四點的線是 b = t，現在變成 b = −1.6 + 2.6t。距離要平方，所以遠的點影響很大。' },
        { name: '全在線上', P: '0 1 1 2 2 3', ask: '誤差是多少？', ans: '0。b 本來就在行空間裡，投影就是自己。' },
        { name: 't 都一樣', P: '2 1 2 3 2 5', ask: '為什麼定不出直線？', ans: 'A 的兩行 (1, 1, 1) 和 (2, 2, 2) 在同一條線上，AᵀA 是奇異的，C 和 D 有無限多組。' },
      ],
      calc(v) { const P = []; for (let i = 0; i < v.P.length; i += 2) P.push([v.P[i], v.P[i + 1]]); return { P: P.map(N), Q: P, f: fitLine(P) }; },
      fit(r) { const n = LabUse.USE.fit.next(r); return 1.12 * most(r.P, r.f.ok ? N(r.f.p) : 0, n ? N([n.t, n.b]) : 0) || 1; },
      draw(r) {
        plane();
        if (r.f.ok) {
          const [c, d] = [num(r.f.C), num(r.f.D)], p = N(r.f.p), n = LabUse.USE.fit.next(r), o = at2(N([n.t, n.b])); stroke(3, 1, () => { for (const s of [0, 20]) line(at2([-R * 1.1, c - d * R * 1.1]), at2([R * 1.1, c + d * R * 1.1]), s); });
          stroke(1.8, 0.85, () => r.P.forEach(([t, b], i) => line(at2([t, b]), at2([t, p[i]]), i)), [4, 4]);
          cx.fillStyle = C.paper; cx.beginPath(); cx.arc(o[0], o[1], 8, 0, 7); cx.fill(); stroke(1.8, 1, () => ring(cx, o[0], o[1], 8, 4), [3, 3]); text('預測', o[0], o[1] + 22, 14);
        }
        r.P.forEach((p, i) => { knob(at2(p)); text(String(i + 1), X(p[0]) + 16, Y(p[1]) - 13, 14); });
      },
      grab: r => r.P.map((p, i) => ({ p, set: q => { const P = st.raw.P.slice(), s = round(q); P[i * 2] = s[0]; P[i * 2 + 1] = s[1]; set('P', P); } })),
      acts: [{ name: () => '加一個點', go(r) { const t = Math.max(...r.P.map(p => p[0])); set('P', [...st.raw.P, String(+Math.min(1e6, t + 1).toFixed(3)), '0']); fields(); }, off: r => r.P.length >= 8 },
        { name: () => '拿掉最後一點', go() { set('P', st.raw.P.slice(0, -2)); fields(); }, off: r => r.P.length <= 2 }],
      math(r) {
        const f = r.f, A = r.Q.map(p => [q(1), p[0]]), b = col(r.Q.map(p => p[1]));
        const out = ['每個點給一條方程式 C + Dt = b，排成 Ax = b：', [A, [['C'], ['D']], '=', b], '兩邊乘 Aᵀ：', ['AᵀA', '=', { M: A, sup: 'T' }, A, '=', f.N], ['Aᵀb', '=', { M: A, sup: 'T' }, b, '=', col(f.rhs)]];
        if (!f.ok) return [...out, 'AᵀA 的行列式是 0，沒有反矩陣：', [{ det: f.N }, '=', q(0)]];
        const x = col([f.C, f.D]);
        return [...out, '解 AᵀAx̂ = Aᵀb：', ['x̂', '=', { M: f.N, sup: '−1' }, col(f.rhs), '=', x], '投影 p = Ax̂，在線上的高度：', [A, x, '=', col(f.p)], '誤差 e = b − p，跟 A 的兩行垂直：', [b, '−', col(f.p), '=', col(f.e)], [{ M: A, sup: 'T' }, col(f.e), '=', zeros(2)]];
      },
      read(r) {
        const f = r.f;
        if (!f.ok) return '<div class="big">t 都一樣，定不出一條線</div><div>A 的兩行在同一條線上，AᵀA 是奇異的</div>';
        return `<div class="big">b = ${show(f.C)} ${f.D.n < 0n ? '−' : '+'} ${show(f.D).replace('−', '').replace(/^1$/, '')} t</div><div>AᵀA 和 Aᵀb：</div>${table(f.N.map((m, i) => [...m, f.rhs[i]]), { bar: 2 })}
          <div>誤差 e = ${vec(f.e)}</div><div>平方和 = ${show(f.E)}</div><div>Aᵀe = ${vec(f.check)}，e 跟 A 的兩行都垂直</div>`;
      },
    },
    {
      id: 'power', unit: 2, name: '冪法', about: '重複乘 A，看一球點往哪裡擠',
      intro: '每乘一次，整球縮放到同樣大小，只看形狀和方向。箭頭是 x。',
      hint: '拖圓點改數字，拖空白處轉動', solid: true, pull: () => st.x.k ? [] : [{ p: st.x.x.map(a => a * 1.05), set: q => put('x', q, 0.1) }], fields: [{ id: 'A', name: 'A', rows: 3, cols: 3 }, { id: 'x', name: 'x', rows: 3, cols: 1 }],
      tries: [
        { name: '壓到地面', A: '1.1 0.3 0.3 0.3 0.5 -0.2 0 0 0.5', x: '-1 1 2', ask: '乘幾次之後，x 的方向看起來不再變？', ans: '大約五、六次。|λ₂| / |λ₁| ≈ 0.41，每乘一次，偏離的量大約剩四成。' },
        { name: '很慢', A: '1 0 0 0 0.9 0 0 0 0.5', x: '1 1 1', ask: '為什麼要乘很多次？', ans: '|λ₂| / |λ₁| = 0.9，每次只少一成。比值越接近 1 越慢。' },
        { name: '不會停', A: '0 -1 0 1 0 0 0 0 0.5', x: '1 0 1', ask: 'x 最後停在哪裡？', ans: '不會停。最大的特徵值是複數 i 和 −i，每次轉 90 度，球被壓成一個一直在轉的圓盤。' },
        { name: '來回翻', A: '1 0 0 0 -1 0 0 0 0.5', x: '1 1 1', ask: '按很多次，x 在哪兩個方向之間跳？', ans: '(1, 1, 0) 和 (1, −1, 0) 的方向。λ = 1 和 −1 一樣大，誰也贏不了誰。' },
        { name: '運氣不好', A: '2 0 0 0 1 0 0 0 0.5', x: '0 1 1', ask: '球擠到橫軸，x 為什麼沒有過去？', ans: 'x 在 v₁ = (1, 0, 0) 方向的分量是 0，乘多少次還是 0，所以停在第二個特徵向量 (0, 1, 0)。把第一個數改成 0.01 再試。' },
      ],
      calc(v) {
        const A = N(v.A), key = v.A.concat(v.x).map(show).join();
        if (st.x.key !== key) Object.assign(st.x, { key, k: 0, M: LA.I, from: LA.I, x: N(v.x), xf: N(v.x), t: 1, log: [] });
        const L = Math.hypot(...st.x.x); if (L) st.x.x = st.x.x.map(a => a / L);
        return { A, ev: eig3(A), w: powerVerdict(eig3(A)) };
      },
      fit: () => 1.15,
      draw(r) {
        axes3();
        const t = st.x.t, M = st.x.from.map((a, i) => a + (st.x.M[i] - a) * t);
        BALL.map((p, i) => [at3(LA.mul(M, ...p)), i]).sort((a, b) => a[0][2] - b[0][2]).forEach(([p, i]) => {
          const s = 0.03 * p[3]; cx.fillStyle = C.paper; cx.globalAlpha = 1; cx.beginPath(); cx.arc(p[0], p[1], s * 1.2, 0, 7); cx.fill();
          stroke(1.4, 0.9, () => { ring(cx, p[0], p[1], s, i * 5); hatch(cx, p[0], p[1], s * 0.9, s * 0.45, -0.8, i, 0); });
        });
        const x = st.x.xf.map((a, i) => a + (st.x.x[i] - a) * t); arrow3(x.map(a => a * 1.05), 'x', 4);
      },
      acts: [{ name: () => '乘一次 A', go(r) {
        const s = st.x; s.from = s.M; s.xf = s.x; let M = LA.times(r.A, s.M);
        const m = Math.max(...BALL.map(p => Math.hypot(...LA.mul(M, ...p)))); M = m > 1e-200 ? M.map(a => a / m) : M.map(() => 0);
        const y = LA.mul(r.A, ...s.x), L = Math.hypot(...y), rq = y[0] * s.x[0] + y[1] * s.x[1] + y[2] * s.x[2];
        Object.assign(s, { M, x: L > 1e-200 ? y.map(a => a / L) : [0, 0, 0], k: s.k + 1, t: calm.matches ? 1 : 0, log: [...s.log, rq].slice(-5) });
      }, off: () => st.x.M.every(a => a === 0) }, { name: () => '從頭', go() { st.x.key = ''; }, off: () => !st.x.k }],
      math(r, v) {
        const A = rows(v.A, 3), s = st.x, x = s.k ? s.xf : s.x, y = mm(A, col(x)).flat(), L = Math.hypot(...y), big = most(y), c = w => col(w.map(a => LM.clean(a, most(w))));
        if (!Math.hypot(...x)) return ['x 是 0，乘什麼都是 0。'];
        const out = [s.k ? `第 ${s.k} 次。x 的長度先縮成 1，再乘 A：` : 'x 的長度先縮成 1，再乘 A：', [A, col(x.map(a => LM.clean(a))), '=', c(y)]];
        if (L < 1e-200) return [...out, 'Ax = 0，到這裡為止。'];
        return [...out, '除以長度，得到新的 x：', ['‖Ax‖', '=', L], [{ over: [[1], [L]] }, c(y), '=', c(y.map(a => a / L))], '用內積 xᵀ(Ax) 估計 λ：', [[x.map(a => LM.clean(a))], c(y), '=', LM.clean(y.reduce((t, a, i) => t + a * x[i], 0), big)]];
      },
      read(r) {
        const s = st.x, say = { zero: '特徵值都是 0，乘到最後什麼都不剩', complex: '最大的特徵值是一對複數，會一直轉，不會停在一個方向', tie: '有兩個以上的特徵值一樣大但不相同，不會停在一個方向', repeat: '最大的特徵值是重根，可能停得很慢，也可能停在一個平面上', ok: `|λ₂| / |λ₁| = ${dec(r.w.ratio ?? 0)}，偏離的量每次大約乘上這個數` }[r.w.kind];
        return `<div class="big">乘了 ${s.k} 次</div><div>x 的方向：${Math.hypot(...s.x) ? vec(s.x.map(a => Math.abs(a) < 1e-6 ? 0 : a)) : 'x 已經是 0，沒有方向'}</div>`
          + (s.log.length ? `<div>用 x 估計的 λ（最近幾次）：${s.log.map(a => dec(Math.abs(a) < 1e-9 ? 0 : a, 4)).join('、')}</div>` : '')
          + `<div>真正的特徵值：${r.ev.map(e => e.im ? `${dec(e.re)} ${e.im < 0 ? '−' : '+'} ${dec(Math.abs(e.im))}i` : dec(e.re)).join('、')}</div><div>${say}</div>`;
      },
    },
  ];
  // 分數寫回格子
  const raw = x => { const t = String(+num(x).toFixed(6)), p = parse(t); if (p.ok && LM.same(p.value, x)) return t;
    const s = `${x.n}/${x.d}`; return s.length <= 24 ? s : String(+num(x).toPrecision(8)); };
  const kit = { cx, C, plane, at2, at3, X, Y, stroke, shape, shade, arrow, arrow3, axes3, line, knob, text, face, sub3, N, most, vec, put: (...a) => put(...a), set: (...a) => set(...a), column: (...a) => column(...a), round: (...a) => round(...a), st, raw, get R() { return R; }, get size() { return size; },
    eqs: x => `${FM.rounded(x) ? '≈' : '='} ${dec(x)}` };
  const UNITS = [['單元一', '方程組、向量空間'], ['單元二', '正交、行列式、特徵值'], ['單元三', '正定、奇異值']];
  const ORDER = ['elim', 'lu', 'vs', 'space', 'null', 'four', 'fit', 'gs', 'det', 'eigen', 'diag', 'power', 'markov', 'pd', 'svd'];
  const LABS = [...OLD, ...LabMore(kit)].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
  const BALL = Array.from({ length: 80 }, (_, i) => { const z = 1 - 2 * (i + 0.5) / 80, w = Math.sqrt(1 - z * z); return [w * Math.cos(i * 2.39996), w * Math.sin(i * 2.39996), z]; });

  /* ---------- 動畫 ---------- */
  const SHOW = LabShow(LabPen(kit)), film = { on: true, key: '', t: 0, run: false, stop: Infinity };
  const script = (id, r, v) => SHOW[id](r, v, st.x, LABS.find(l => l.id === id).fit(r));
  // 數字變了就重寫劇本，從頭演
  function reel() {
    const key = JSON.stringify([exp.id, Object.values(st.val).map(a => a.map(show)), st.x.set, st.x.left]); if (key === film.key) return;
    film.key = key; film.show = script(exp.id, res, st.val); film.time = LabTime(film.show.steps);
    if (exp.solid) { const c = LabLook(film.show); cam.yaw = c.yaw; cam.tilt = c.tilt; V = LA.view(cam.yaw, cam.tilt); }
    const n = film.show.steps.length; $('lab-say').innerHTML = film.show.steps.map((s, i) => `<p><b>${i + 1} / ${n}</b> ${s.say}</p>`).join('');
    $('lab-time').max = film.time.total; again();
  }
  // 系統設定減少動態時不自動播，停在每一步做完的樣子
  const jump = i => { const s = film.time; film.t = calm.matches ? s.end(i) : s.from(i); film.stop = s.end(i); film.run = !calm.matches; bar(); };
  function again() { if (calm.matches) return jump(0); film.t = 0; film.stop = Infinity; film.run = true; bar(); }
  let shown = '';
  function bar() {
    const { i } = film.time.at(film.t), n = film.show.steps.length, over = film.t >= film.time.total - 1e-3, now = [i, film.run, over, film.key].join(); dirty = true;
    if (document.activeElement !== $('lab-time') || film.run) $('lab-time').value = film.t;
    if (now === shown) return; shown = now;
    [...$('lab-say').children].forEach((p, k) => p.classList.toggle('on', k === i)); $('lab-time').setAttribute('aria-valuetext', `第 ${i + 1} 步，共 ${n} 步`);
    const b = k => $('lab-keys').querySelector(`[data-go=${k}]`); b('prev').disabled = i === 0; b('next').disabled = i === n - 1; b('play').hidden = calm.matches; b('play').textContent = film.run ? '暫停' : '播放'; b('play').disabled = over;
  }
  function play(dt) {
    if (!film.run) return; film.t = Math.min(film.t + dt, film.stop, film.time.total); if (film.t >= Math.min(film.stop, film.time.total)) film.run = false; bar();
  }
  function screen() {
    const { i, e } = film.time.at(film.t), S = film.show; R = LabRange(S, i, e); mid = S.mid || [0, 0, 0]; mag = S.box || S.bare ? 1 : 1.3;
    if (!S.bare && !S.plain) { if (exp.solid) axes3(!!S.box); else plane(); } S.steps[i].draw(e); mid = [0, 0, 0]; mag = 1;
  }
  $('lab-keys').addEventListener('click', e => {
    const k = e.target.closest('button')?.dataset.go, { i } = film.time.at(film.t); if (!k) return;
    if (k === 'prev') jump(i - 1); if (k === 'next') jump(i + 1); if (k === 'again') again();
    if (k === 'play') { film.run = !film.run; film.stop = Infinity; bar(); }
  });
  $('lab-time').addEventListener('input', e => { film.run = false; film.t = +e.target.value; bar(); });
  function mode(on) {
    film.on = on; $('lab-room').classList.toggle('hand', !on); $('lab-room').classList.toggle('flat', !exp.solid);
    $('lab-mode').firstElementChild.textContent = on ? '自己動手' : '看動畫'; $('lab-intro').textContent = on ? LabUse.USE[exp.id].tell : exp.intro;
    $('lab-hint').textContent = on ? (exp.solid ? '拖曳可以轉動。過程是示範，矩陣其實一次做完' : '過程是示範，矩陣其實一次做完') : exp.hint;
  }
  $('lab-mode').addEventListener('click', () => { mode(!film.on); film.key = ''; cam.yaw = 0.6; cam.tilt = 0.45; V = LA.view(cam.yaw, cam.tilt); refresh(); });

  /* ---------- 填數字 ---------- */
  const pick = (o, ks) => Object.fromEntries(ks.filter(k => k in o).map(k => [k, o[k]]));
  let res = null, dirty = true, held = null;
  // 拖曳出來的數字按圖的比例取整，格子裡才不會是一長串小數
  function round(p, unit) {
    const u = unit || 10 ** Math.floor(Math.log10(R / 20)), d = Math.max(0, -Math.floor(Math.log10(u) + 1e-9));
    return p.map(v => { const s = Math.max(-1e6, Math.min(1e6, Math.round(v / u) * u)).toFixed(d); return Number(s) === 0 ? '0' : s.includes('.') ? s.replace(/\.?0+$/, '') : s; });
  }
  function set(id, raw) { st.raw[id] = raw; document.querySelectorAll(`#lab-in [data-f="${id}"]`).forEach((el, i) => { if (i < raw.length) el.value = raw[i]; }); update(); }
  const put = (id, p, unit) => set(id, round(p, unit));
  const column = (id, j, p) => { const raw = st.raw[id].slice(); round(p).forEach((t, i) => { raw[i * 3 + j] = t; }); set(id, raw); };

  // 哪些格子的列就是 x、y、z 座標。列是方程式的（消去法、零空間的 A）不上色，免得誤會
  const ROWS = { space: 'Ab', det: 'A', eigen: 'Ax', power: 'Ax', diag: 'Ax', gs: 'A', null: 'x', vs: 'uw', pd: 'x' }, HUE = { space: 2, det: 2, eigen: 2, power: 2, gs: 1, null: 1, vs: 1 };
  function fields() {
    $('lab-in').innerHTML = exp.fields.filter(f => !f.when || f.when(st.x)).map(f => {
      const rows = exp.points ? st.raw[f.id].length / f.cols : f.rows, head = f.heads ? f.heads.map(t => `<span style="text-align:center">${t}</span>`).join('') : '';
      const cells = Array.from({ length: rows * f.cols }, (_, i) => {
        const r = Math.floor(i / f.cols) + 1, c = i % f.cols + 1, name = exp.points ? `第 ${r} 點的 ${f.heads[c - 1]}` : f.heads ? f.heads[c - 1] : f.rows * f.cols === 1 ? f.name : f.cols === 1 ? `${f.name} 的第 ${r} 個` : `${f.name} 第 ${r} 列第 ${c} 行`;
        return `<input id="lab-${f.id}-${i}" class="${(ROWS[exp.id] || '').includes(f.id) && rows < 4 ? 'ax-' + 'xyz'[r - 1] : ''}" data-f="${f.id}" data-i="${i}" aria-label="${name}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="next">`;
      }).join('');
      return `<div class="f">${f.label ? `<span>${f.label}</span>` : ''}${f.name ? `<span>${f.name} =</span>` : ''}<div class="m" style="grid-template-columns:repeat(${f.cols},auto)">${head}${cells}</div></div>`;
    }).join('');
    document.querySelectorAll('#lab-in input').forEach(el => { el.value = st.raw[el.dataset.f][el.dataset.i]; });
  }

  // 讀格子 → 算 → 寫結果。有格子看不懂時，畫面停在上一次的數字
  function update() {
    const bad = [], blank = [];
    const val = {};
    for (const f of exp.fields) val[f.id] = st.raw[f.id].map((t, i) => {
      const p = parse(t), el = $(`lab-${f.id}-${i}`);
      el?.setAttribute('aria-invalid', String(!p.ok));
      if (!p.ok) bad.push(`${el?.getAttribute('aria-label')}：${p.why}`); else if (p.blank) blank.push(1);
      return p.value;
    });
    $('lab-err').textContent = bad.length ? `${bad[0]}。畫面停在上一次的數字` : blank.length ? '空白的格子當成 0' : '';
    if (!bad.length) { st.val = val; save(exp.id, { ...pick(st.raw, exp.fields.map(f => f.id)), _x: pick(st.x, exp.keep || []) }); }
    refresh();
  }
  function refresh() {
    res = exp.calc(st.val);
    if (film.on) reel(); else if (!held) R = exp.fit(res);
    $('lab-out').innerHTML = exp.read(res, st.val);
    $('lab-act').querySelectorAll('button').forEach((b, i) => { const a = exp.acts[i]; b.textContent = a.name(); b.disabled = !!a.off?.(res); });
    const html = list => list.map(e => typeof e === 'string' ? `<p>${e}</p>` : FM.render(e, HUE[exp.id] || 0)).join('');
    $('lab-use').innerHTML = html(LabUse(exp.id, res, st.val, st.x));
    $('lab-math').innerHTML = html(exp.math(res, st.val));
    dirty = true;
  }

  $('lab-in').addEventListener('input', e => { const { f, i } = e.target.dataset; st.raw[f][i] = e.target.value; update(); });
  // 打字時圖縮小。離開格子後晚一點才恢復，不然版面在手指下面移動，按鈕會點不到
  let typing = 0;
  const type = on => { clearTimeout(typing); if (on) $('lab-page').classList.add('typing'); else typing = setTimeout(() => $('lab-page').classList.remove('typing'), 400); };
  $('lab-in').addEventListener('focusin', e => { type(true); e.target.select?.(); });
  $('lab-in').addEventListener('focusout', () => type(false));
  $('lab-in').addEventListener('keydown', e => {
    if (e.key === 'Enter') { const all = [...document.querySelectorAll('#lab-in input')]; all[(all.indexOf(e.target) + 1) % all.length].focus(); }
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    const p = parse(e.target.value); if (!p.ok) return;
    e.preventDefault();
    const v = num(p.value) + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 1 : 0.1), { f, i } = e.target.dataset;
    if (Math.abs(v) > 1e6) return;
    st.raw[f][i] = e.target.value = String(+v.toFixed(6)); update();
  });

  function apply(t) {
    for (const f of exp.fields) st.raw[f.id] = t[f.id].split(' ');
    st.x = { ...t.x }; fields(); update();
    $('lab-ask').innerHTML = `<p><b>${t.name}</b>：${t.ask}</p><details><summary>看答案</summary><p>${t.ans}</p></details>`;
  }

  /* ---------- 拖曳 ---------- */
  const spot = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', e => {
    if (held || !res) return;
    const p = spot(e);
    if (exp.solid) {
      // 有圓點就先看是不是抓到圓點，沒有才轉視角。off 是手指離圓點多遠，拖的時候保持不變
      const near = film.on || !exp.pull ? null : exp.pull(res).map((g, i) => { const s = at3(g.p), t = g.flat ? at3(g.flat) : s; return { i, d: Math.hypot(s[0] - p[0], s[1] - p[1]), off: [t[0] - p[0], t[1] - p[1]], depth: t[2] }; }).sort((a, b) => a.d - b.d)[0];
      held = { id: e.pointerId, p, ...(near && near.d < (e.pointerType === 'mouse' ? 18 : 28) ? { i: near.i, off: near.off, depth: near.depth } : {}) };
    }
    else if (exp.still || film.on) return;
    else {
      const near = exp.grab(res).map((g, i) => ({ i, d: Math.hypot(at2(g.p)[0] - p[0], at2(g.p)[1] - p[1]) })).sort((a, b) => a.d - b.d)[0];
      if (near.d > 44) return;
      held = { id: e.pointerId, i: near.i };
    }
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', e => {
    if (held?.id !== e.pointerId) return;
    const p = spot(e);
    if (exp.solid && held.i != null) {
      // 平行畫面移動：深度不變，從畫面位置反推座標。flat 的點只在地面上走
      const g = exp.pull(res)[held.i]; if (!g) return;
      const u = (p[0] + held.off[0] - size / 2) / size / 1.12, w = (size / 2 - p[1] - held.off[1]) / size / 1.12; let c = held.depth;
      if (g.flat) { const s = V[2] * u + V[5] * w; if (Math.abs(V[8] - s) < 0.05) return; c = -4 * s / (V[8] - s); if (c > 3) return; }
      const a = u * (4 - c), b = w * (4 - c); g.set([0, 1, 2].map(j => Math.max(-1, Math.min(1, V[j] * a + V[3 + j] * b + V[6 + j] * c)) * R));
    } else if (exp.solid) {
      cam.yaw += (p[0] - held.p[0]) * 0.01; cam.tilt = Math.max(-0.2, Math.min(Math.PI / 2, cam.tilt + (p[1] - held.p[1]) * 0.008)); held.p = p;
      V = LA.view(cam.yaw, cam.tilt); dirty = true;
    } else {
      const c = v => Math.max(6, Math.min(size - 6, v));
      exp.grab(res)[held.i].set([(c(p[0]) - size / 2) * R / size / 0.46, (size / 2 - c(p[1])) * R / size / 0.46]);
    }
  });
  const drop = e => { if (held?.id === e.pointerId) { held = null; refresh(); } };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);

  /* ---------- 重畫 ---------- */
  let last = 0;
  const paint = () => { if (film.on) return screen(); exp.draw(res); if (exp.pull) for (const g of exp.pull(res)) if (!g.flat) tint(['null', 'power'].includes(exp.id) ? C.v : null, () => knob(at3(g.p))); };
  function frame(now) {
    if (!Lab.isOpen) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!exp || !res || !size) return;
    const b = calm.matches ? 0 : Math.floor(now / 260) % 3;
    if (b !== boil) { boil = b; dirty = true; }
    if (st.x.t < 1) { st.x.t = Math.min(1, st.x.t + dt / 0.5); dirty = true; }
    if (film.on) play(dt);
    if (!dirty) return;
    dirty = false; cx.clearRect(0, 0, size, size); paint();
  }
  const watch = new ResizeObserver(() => {
    const w = cv.clientWidth; if (!w) return;
    const d = Math.min(devicePixelRatio || 1, 2); size = w; cv.width = cv.height = Math.round(w * d); cx.setTransform(d, 0, 0, d, 0, 0);
    if (exp && res) paint();                               // 改大小會清空畫布，馬上補畫才不會閃一下
    dirty = true;
  });
  watch.observe(cv);

  /* ---------- 選單 ---------- */
  $('lab-menu').innerHTML = '<p>選一個實驗，自己填數字，畫面會跟著變。可以填負數、小數、分數（1/3）。</p>'
    + UNITS.map(([u, t], i) => `<h3>${u}：${t}</h3>` + LABS.filter(l => l.unit === i + 1).map(l => `<button data-id="${l.id}"><b>${l.name}</b><span>${l.about}</span></button>`).join('')).join('')
    + '<p>主題和順序參考 MIT 18.06 線性代數課，內容是另外寫的。</p>';
  $('lab-menu').addEventListener('click', e => { const b = e.target.closest('button'); if (b) enter(b.dataset.id); });
  $('lab-act').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { exp.acts[b.dataset.k].go(res); refresh(); } });
  $('lab-try').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; apply(exp.tries[b.dataset.k]);
    if (film.on && cv.getBoundingClientRect().top < -20) $('lab-page').scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); });
  $('lab-back').addEventListener('click', back);
  // 這一下 Esc 只管實驗，不要傳到遊戲那邊去解除暫停
  addEventListener('keydown', e => { if (Lab.isOpen && e.key === 'Escape') { e.stopImmediatePropagation(); back(); } });

  function enter(id) {
    exp = LABS.find(l => l.id === id); held = null;
    $('lab-title').textContent = exp.name; mode(true); film.key = ''; $('lab-more').open = false;
    $('lab-good').innerHTML = `<p>${LabUse.USE[id].good}</p><p><b>用在哪裡</b>：${LabUse.USE[id].use}</p>`;
    $('lab-act').innerHTML = (exp.acts ||= []).map((a, k) => `<button data-k="${k}"></button>`).join('');
    $('lab-try').innerHTML = exp.tries.map((t, k) => `<button data-k="${k}">${t.name}</button>`).join('');
    $('lab-menu').hidden = true; $('lab-room').hidden = false; $('lab-page').scrollTop = 0;
    const old = load(id);                                       // 先讀，apply 會存成現成的數字
    apply(exp.tries[0]);
    // 上次填的數字還在就接著用。格數不對或看不懂就不用
    if (old && exp.fields.every(f => Array.isArray(old[f.id]) && old[f.id].every(t => typeof t === 'string' && parse(t).ok)
      && (exp.points ? old[f.id].length % 2 === 0 && old[f.id].length >= 4 && old[f.id].length <= 16 : old[f.id].length === f.rows * f.cols))) {
      const now = JSON.stringify([st.raw, st.x]); st.x = { ...st.x, ...pick(old._x || {}, exp.keep || []) }; for (const f of exp.fields) st.raw[f.id] = old[f.id].slice();
      if (JSON.stringify([st.raw, st.x]) !== now) { $('lab-ask').textContent = ''; fields(); update(); }
    }
    $('lab-back').focus({ preventScroll: true });
  }
  function menu() { exp = null; res = null; $('lab-title').textContent = '實驗'; $('lab-room').hidden = true; $('lab-menu').hidden = false; $('lab-page').scrollTop = 0; }
  let straight = false;
  // 從對決直接進某個實驗，返回時回到對決
  function openAt(id) { open(); enter(id); straight = true; }
  function back() { if (straight) close(); else if (exp) { const id = exp.id; menu(); $('lab-menu').querySelector(`[data-id=${id}]`).focus(); } else close(); }
  function close() { Lab.isOpen = false; $('lab-page').hidden = true; for (const id of ['veil']) $(id).inert = false; $('duel').inert = !$('veil').hidden; $('lab')?.focus(); }
  function open() { straight = false; menu(); Lab.isOpen = true; $('lab-page').hidden = false; for (const id of ['veil', 'duel']) $(id).inert = true; $('lab-back').focus(); requestAnimationFrame(frame); }

  const Lab = root.Lab = { isOpen: false, open, openAt, enter, LABS, script, film, redraw() { dirty = true; }, state: st, get pulls() { return exp?.pull && !film.on ? exp.pull(res).map(g => at3(g.p)) : []; } };
})(this);
