// 照課程加的九個實驗。畫圖的工具從 lab.js 傳進來（kit）
(function (root) {
  'use strict';
  const { q, ZERO, ONE, add, sub, mul, div, num, show, dec, isZero, dot, val, T, col, eye, mm, pow, mpow, clean } = LM;
  const TWO = q(2), sub1 = i => '₁₂₃'[i], neg = x => typeof x === 'number' ? -x : sub(ZERO, x);
  const rows = (v, n) => Array.from({ length: v.length / n }, (_, i) => v.slice(i * n, i * n + n));
  const zeros = n => col(Array(n).fill(ZERO)), minus = (A, l) => A.map((r, i) => r.map((x, j) => i !== j ? x : typeof l === 'number' ? num(x) - l : sub(x, l)));
  // 「+ 2x」「− y」這種一項。係數是 0 就不寫
  const term = (c, name, first) => { const v = val(c); if (!v) return ''; const s = (typeof c === 'number' ? dec(Math.abs(v)) : show(v < 0 ? neg(c) : c)); return `${v < 0 ? '−' : first ? '' : '+'}${first ? '' : ' '}${s === '1' && name ? '' : name && s.includes('/') ? `(${s})` : s}${name}`; };
  const poly = list => { let s = ''; for (const [c, n] of list) { const t = term(c, n, !s); if (t) s += (s ? ' ' : '') + t; } return s || '0'; };

  // 特徵值怎麼算出來。特徵向量和對角化都用這段
  function charMath(A, D) {
    const [[a, b], [c, d]] = A, out = ['特徵值讓 det(A − λI) = 0。跡是對角線的和，行列式是 ad − bc。', ['tr', '=', a, '+', d, '=', D.tr], ['det', '=', a, '·', d, '−', b, '·', c, '=', D.det],
      `所以 ${poly([[ONE, 'λ²'], [neg(D.tr), 'λ'], [D.det, '']])} = 0。根號裡是 tr² − 4 det。`, [{ M: D.tr, sup: 2 }, '−', q(4), '·', D.det, '=', D.disc]];
    if (D.kind === 'complex') return [...out, `根號裡是負的，λ 是複數：${dec(D.re)} ± ${dec(D.im)}i。`];
    if (isZero(D.disc)) return [...out, ['λ₁ = λ₂', '=', { over: [[D.tr], [TWO]] }, '=', D.values[0]]];
    const s = D.plus ? ['+', '−'] : ['−', '+'];
    return [...out, ...D.values.map((l, i) => ['λ' + sub1(i), '=', { over: [[D.tr, s[i], { sq: D.disc }], [TWO]] }, '=', l])];
  }
  // 根號開不盡時 A − λI 會有相減的誤差，改寫成 Av = λv
  const vecMath = (A, D) => D.kind === 'complex' ? [] : D.kind === 'all' ? ['A − λI 是零矩陣，每個向量都是特徵向量。']
    : D.exact === false ? ['特徵向量乘 A，只差一個倍數 λ：', ...D.vectors.map((v, i) => [A, col(v), '=', D.values[i], col(v)])] : ['特徵向量在 A − λI 的零空間裡，代進去是 0。', ...D.vectors.map((v, i) => [minus(A, D.values[i]), col(v), '=', zeros(2)])];
  // 小數相減會剩下 1e-17，跟矩陣本身比起來是 0 的就寫 0
  const tidyFloat = A => { const s = Math.max(...A.flat().map(x => Math.abs(val(x)))); return A.map(r => r.map(x => typeof x === 'number' ? clean(x, s) : x)); };

  root.LabMath = { charMath, vecMath, rows, zeros, minus, poly, neg };

  root.LabMore = kit => {
    const { cx, C, plane, at2, at3, X, Y, stroke, shape, shade, arrow, arrow3, axes3, line, knob, text, face, sub3, N, most, vec, put, set, round, column, st } = kit;
    const R = () => kit.R, O = () => at2([0, 0]), lit = v => v.map(kit.raw), can = v => v.every(x => LM.parse(kit.raw(x)).ok);
    const steps = n => [{ name: () => '上一步', go() { st.x.k--; }, off: () => !st.x.k }, { name: () => '下一步', go() { st.x.k++; }, off: () => (st.x.k || 0) >= n }];

    return [
      /* ---------- 單元一 ---------- */
      {
        id: 'lu', unit: 1, name: 'LU 分解與反矩陣', about: '把消去的倍數收進 L，剩下的上三角是 U',
        intro: '消去法把 A 變成上三角矩陣 U。每一步乘的倍數放進 L，就得到 A = LU。圖是單位立方體先乘 U，再乘 L。L 只有剪切，體積不變，所以體積全在 U 的對角線上。',
        hint: '乘完兩個矩陣，就能拖圓點改 A。拖空白處轉動', solid: true, pull: r => st.x.k === 2 && !r.f.log.some(s => s.swap) ? [0, 1, 2].map(j => ({ p: r.stage[2].map(w => w[j]), set: q => { const M = r.A.map((w, i) => w.map((x, k) => k === j ? LM.parse(round(q)[i]).value : x)); if (!LM.lu(M).log.some(s => s.swap)) column('A', j, q); } })) : [], fields: [{ id: 'A', name: 'A', rows: 3, cols: 3 }],
        tries: [
          { name: '一般', A: '2 1 1 4 3 3 0 1 2', ask: 'L 的第二列第一個數是 2。這個 2 從哪裡來？', ans: '消去時用第二列減 2 × 第一列（4 ÷ 2 = 2）。L 記的就是這些倍數。' },
          { name: '要換列', A: '0 1 1 1 0 1 1 1 0', ask: '為什麼寫成 PA = LU，不是 A = LU？', ans: '左上角是 0，不能當軸元。先用 P 把第一、二列交換，再分解。' },
          { name: '奇異', A: '1 2 3 4 5 6 7 8 9', ask: 'U 的對角線有什麼？立方體變成什麼？', ans: '最後一個是 0。立方體被壓成平面，體積是 0，沒有反矩陣。' },
        ],
        calc(v) { const A = rows(v.A, 3), f = LM.lu(A); st.x.k = st.x.k || 0; return { A, f, inv: LM.inverse(A), stage: [eye(3), f.U, mm(f.L, f.U)].map(M => M.map(N)) }; },
        fit: r => 1.05 * Math.max(...r.stage[st.x.k].map(w => Math.max(w.reduce((s, x) => s + Math.max(0, x), 0), w.reduce((s, x) => s + Math.max(0, -x), 0)))) || 1,
        draw(r) {
          axes3(); const M = r.stage[st.x.k], P = (a, b, c) => M.map(w => w[0] * a + w[1] * b + w[2] * c);
          for (const f of [[0, 1], [1, 0]]) for (let k = 0; k < 3; k++) { const c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => { const p = [0, 0, 0]; p[k] = f[0]; p[(k + 1) % 3] = a; p[(k + 2) % 3] = b; return P(...p); }); face(c, [-0.8, 0.8, 0][k], 11, f[0] ? 0.3 : 0.15); }
          [0, 1, 2].forEach(k => arrow3(M.map(w => w[k]), ['e', 'u', 'a'][st.x.k] + sub1(k), 3));
        },
        acts: [{ name: () => '乘下一個矩陣', go() { st.x.k++; }, off: () => st.x.k >= 2 }, { name: () => '從頭', go() { st.x.k = 0; }, off: () => !st.x.k }],
        read(r) {
          const w = r.f.log.some(s => s.swap), D = r.f.det;
          return `<div>圖上是 ${['單位立方體', '立方體乘 U', `立方體乘 LU，也就是 ${w ? 'PA' : 'A'}`][st.x.k]}</div><div class="big">det A = ${show(D)}</div>`
            + `<div>${isZero(D) ? '軸元有 0，立方體被壓扁，沒有反矩陣' : `體積是 ${show(D.n < 0n ? neg(D) : D)}，有反矩陣`}</div>`;
        },
        math(r) {
          const { f, A, inv } = r, w = f.log.some(s => s.swap), out = [];
          for (const s of f.log) {
            if (s.swap) out.push(`軸元的位置是 0，第 ${s.swap[0] + 1} 列跟第 ${s.swap[1] + 1} 列交換。`);
            else out.push([`第 ${s.i + 1} 列減第 ${s.j + 1} 列的倍數`, '=', { over: [[s.top], [s.pivot]] }, '=', s.f]);
          }
          out.push(w ? '最後 L 的列順序跟著 P 排好。PA = LU：' : 'A = LU：', w ? [f.P, A, '=', f.L, f.U] : [A, '=', f.L, f.U], `行列式是 U 的對角線相乘${f.sign < 0 ? '，換了奇數次列，要變號' : ''}：`,
            ['det A', '=', ...(f.sign < 0 ? [q(-1), '·'] : []), f.U[0][0], '·', f.U[1][1], '·', f.U[2][2], '=', f.det]);
          return inv ? [...out, '反矩陣把 [A | I] 消成 [I | A⁻¹]，乘回去是 I：', ['A⁻¹', '=', inv], [A, inv, '=', eye(3)]] : [...out, '軸元不滿三個，[A | I] 消不成 [I | A⁻¹]。'];
        },
      },
      {
        id: 'vs', unit: 1, name: '向量空間', about: '加法和倍數之後，還在不在集合裡',
        intro: '子空間要通過三項：包含 0；兩個向量相加還在裡面；乘任何數還在裡面。拖曳 u 和 w，它們只會在集合裡移動，看 u + w 和 ku 有沒有跑出去。',
        hint: '拖曳 u、w 的圓點', keep: ['set'],
        fields: [{ id: 'L', name: '', rows: 1, cols: 3, heads: ['a', 'b', 'c'], when: x => !x.set, label: 'ax + by = c：' }, { id: 'u', name: 'u', rows: 2, cols: 1 }, { id: 'w', name: 'w', rows: 2, cols: 1 }, { id: 'k', name: 'k', rows: 1, cols: 1 }],
        tries: [
          { name: '過原點的線', L: '1 -2 0', u: '2 1', w: '-4 -2', k: '1.5', ask: '怎麼拖、k 填多少，u + w 和 ku 會跑出去嗎？', ans: '不會。a(u + w) = 0 + 0 = 0，a(ku) = k·0 = 0。所以過原點的線是子空間。' },
          { name: '不過原點的線', L: '1 -2 2', u: '2 0', w: '0 -1', k: '2', ask: 'k 填什麼，ku 還在線上？', ans: '只有 k = 1。u 代進左邊是 2，ku 是 2k，要等於 2。填 k = 0 會得到 0，0 不在線上。' },
          { name: '第一象限', x: { set: 'quad' }, L: '0 0 0', u: '2 1', w: '1 3', k: '-1', ask: '加法有問題嗎？哪一項不通過？', ans: '正數加正數還是正數，加法通過。k 是負的時候 ku 跑到第三象限，乘法不通過。' },
          { name: '兩條座標軸', x: { set: 'axes' }, L: '0 0 0', u: '2 0', w: '0 3', k: '-1', ask: '兩條軸各自是子空間，合起來呢？', ans: '不是。乘法通過，但 (2, 0) + (0, 3) = (2, 3) 不在任何一條軸上。' },
        ],
        calc(v) {
          const s = st.x.set, [a, b, c] = v.L, { u, w } = v, k = v.k[0], f = p => add(mul(a, p[0]), mul(b, p[1]));
          const has = p => s === 'quad' ? p.every(x => x.n >= 0n) : s === 'axes' ? p.some(isZero) : LM.same(f(p), c);
          const S = [add(u[0], w[0]), add(u[1], w[1])], K = u.map(x => mul(k, x)), all = !s && isZero(a) && isZero(b);
          return { s, a, b, c, u, w, k, S, K, f, has, flat: all, empty: all && !isZero(c), ok: { zero: s ? true : isZero(c), add: s === 'quad' || (!s && isZero(c)), mul: s === 'axes' || (!s && isZero(c)) } };
        },
        fit: r => 1.15 * most(N(r.u), N(r.w), N(r.S), N(r.K), r.s || r.flat ? 1 : num(r.c) / Math.hypot(num(r.a), num(r.b))) || 1,
        draw(r) {
          plane(); const e = R() * 1.1, W = [O(), at2([e, 0]), at2([e, e]), at2([0, e])];
          if (r.s === 'quad') { shade(W, 12, -0.8, 0.35); stroke(3, 1, () => { line(W[0], W[1], 3); line(W[0], W[3], 5); }); }
          else if (r.s === 'axes') stroke(4, 1, () => { line(at2([-e, 0]), at2([e, 0]), 3); line(at2([0, -e]), at2([0, e]), 5); });
          else if (r.flat) { if (!r.empty) shade([[-e, -e], [e, -e], [e, e], [-e, e]].map(at2), 13, -0.8, 0.3); }
          else { const [a, b, c] = N([r.a, r.b, r.c]), L = Math.hypot(a, b), p = [a * c / L / L, b * c / L / L], d = [-b / L * e * 3, a / L * e * 3]; stroke(4, 1, () => line(at2([p[0] - d[0], p[1] - d[1]]), at2([p[0] + d[0], p[1] + d[1]]), 3)); }
          const u = at2(N(r.u)), w = at2(N(r.w)), s = at2(N(r.S)), out = (p, n) => n + (r.has(p) ? '' : '（外）');
          stroke(1.3, 0.7, () => { line(u, s, 4); line(w, s, 6); }, [4, 5]);
          arrow(O(), at2(N(r.K)), out(r.K, 'ku'), 2.2, [8, 5]); arrow(O(), s, out(r.S, 'u+w'), 3.4);
          for (const [p, n] of [[u, 'u'], [w, 'w']]) { arrow(O(), p, '', 1.8); knob(p); text(n, p[0] + 15, p[1] + 15); }
        },
        grab: r => ['u', 'w'].map(id => ({ p: N(r[id]), set(p) {
          let t = round(p); const x = t.map(s => LM.parse(s).value);
          if (r.s === 'quad') t = t.map(s => s[0] === '-' ? '0' : s);
          else if (r.s === 'axes') t = Math.abs(p[0]) > Math.abs(p[1]) ? [t[0], '0'] : ['0', t[1]];
          // 直線上的點 = 最靠近原點的點 + t·(−b, a)，用分數算，才會剛好在線上
          else if (!r.flat) {
            const n = add(mul(r.a, r.a), mul(r.b, r.b)), m = div(add(mul(neg(r.b), x[0]), mul(r.a, x[1])), n), g = LM.parse(round([num(m)], 0.1 / 2 ** Math.ceil(Math.log2(Math.hypot(num(r.a), num(r.b)) / R() * 5)))[0] || '0').value;
            const y = [sub(div(mul(r.a, r.c), n), mul(g, r.b)), add(div(mul(r.b, r.c), n), mul(g, r.a))];
            if (!can(y)) return; t = lit(y);
          }
          set(id, t);
        } })),
        acts: [{ name: () => '把 k 變號', go(r) { set('k', lit([neg(r.k)])); } }],
        read(r) {
          if (r.empty) return '<div class="big">0 = c 不成立，集合是空的</div><div>子空間至少要有 0</div>';
          const yes = Object.values(r.ok).every(Boolean), t = (b, s) => `<div>${b ? '通過' : '不通過'}：${s}</div>`;
          const off = ['u', 'w'].filter(n => !r.has(r[n]));
          return `<div class="big">${yes ? '是子空間' : '不是子空間'}</div>${t(r.ok.zero, '包含 0')}${t(r.ok.add, '任兩個相加還在裡面')}${t(r.ok.mul, '乘任何數還在裡面')}`
            + (off.length ? `<div>現在 ${off.join('、')} 不在集合裡，拖一下就會回去</div>` : `<div>現在 u + w ${r.has(r.S) ? '在裡面' : '跑出去了'}，ku ${r.has(r.K) ? '在裡面' : '跑出去了'}</div>`);
        },
        math(r) {
          const out = [[col(r.u), '+', col(r.w), '=', col(r.S)], [r.k, col(r.u), '=', col(r.K)]];
          if (r.s === 'quad') return ['兩個分量都 ≥ 0 才在裡面。', ...out];
          if (r.s === 'axes') return ['至少一個分量是 0 才在裡面。', ...out];
          const on = (n, p) => [`${n}：`, [r.a, '·', p[0], '+', r.b, '·', p[1], '=', r.f(p), ...(r.has(p) ? [] : ['≠', r.c])]];
          return [...out, `代進 ${poly([[r.a, 'x'], [r.b, 'y']])} = ${show(r.c)}：`, ...on('0', [ZERO, ZERO]), ...on('u', r.u), ...on('w', r.w), ...on('u + w', r.S), ...on('ku', r.K),
            isZero(r.c) ? '每次都是 0 + 0 或 k·0，所以一定留在集合裡。' : `u 和 w 各給一個 ${show(r.c)}，加起來是兩個，不會等於 ${show(r.c)}。只有 c = 0 才行。`];
        },
      },
      {
        id: 'null', unit: 1, name: '零空間', about: '哪些 x 會被 A 變成 0',
        intro: '所有讓 Ax = 0 的 x 合起來是零空間。把 A 化成簡化列梯形 R：有軸元的變數由其他變數決定，沒有軸元的是自由變數。每次讓一個自由變數是 1、其他是 0，得到一個特解 s。',
        hint: '拖圓點改數字，拖空白處轉動', solid: true, pull: r => [{ p: N(r.x), set: q => put('x', q) }], fields: [{ id: 'A', name: 'A', rows: 3, cols: 3 }, { id: 'x', name: 'x', rows: 3, cols: 1 }],
        tries: [
          { name: '一條線', A: '1 2 3 4 5 6 7 8 9', x: '1 1 1', ask: 'x 要填什麼，Ax 才會變成 0？', ans: '(1, −2, 1) 的倍數。按「x = s₁」可以看。零空間是一條線。' },
          { name: '一個平面', A: '1 2 -1 2 4 -2 3 6 -3', x: '1 0 0', ask: '有幾個自由變數？零空間是幾維？', ans: '兩個，所以是 2 維。三列都是第一列的倍數，只剩一個條件 x₁ + 2x₂ − x₃ = 0，那是一個平面。' },
          { name: '只有 0', A: '1 1 0 0 1 1 1 0 1', x: '1 -1 1', ask: '找得到不是 0 的 x 讓 Ax = 0 嗎？', ans: '找不到。三個軸元，沒有自由變數，零空間只有 0。這種 A 有反矩陣。' },
        ],
        calc(v) { const A = rows(v.A, 3), f = LM.four(A); return { A, f, x: v.x, y: mm(A, col(v.x)).map(r => r[0]) }; },
        // Ax 常常比 x 長很多，太長就縮到畫面裡，不然 x 會看不見
        fit: r => 1.3 * most(N(r.x), r.f.nul.map(N), r.f.nul.map(s => N(s.map((a, i) => add(a, r.x[i]))))) || most(N(r.y)) || 1,
        draw(r) {
          axes3(); sub3(r.f.nul.map(N), -0.8);
          r.f.nul.forEach((s, i) => arrow3(N(s), 's' + sub1(i), 2.2, [8, 5])); const y = N(r.y), m = most(y) / R(); arrow3(m > 1 ? y.map(a => a / m) : y, m > 1 ? 'Ax（縮短）' : 'Ax', 4.2); arrow3(N(r.x), 'x', 2.4);
          // x 加上 s₁，走到平行於零空間的位置，Ax 不變
          if (r.f.nul[0] && !r.x.every(isZero)) { const a = at3(N(r.x)), z = N(r.x.map((t, i) => add(t, r.f.nul[0][i]))), b = at3(z); stroke(1.5, 0.8, () => line(a, b, 6), [4, 5]); arrow3(z, 'x+s₁', 1.6); }
        },
        acts: [0, 1].map(i => ({ name: () => `x = s${sub1(i)}`, go(r) { set('x', lit(r.f.nul[i])); }, off: r => !r.f.nul[i] || !can(r.f.nul[i]) })),
        read(r) {
          const n = r.f.nul.length;
          return `<div class="big">零空間${['只有 0', '是一條線', '是一個平面', '是整個空間'][n]}，${n} 維</div><div>3 個變數 − ${r.f.rank} 個軸元 = ${n} 個自由變數</div>`
            + `<div>${r.x.every(isZero) ? 'x 是 0，Ax 一定是 0' : r.y.every(isZero) ? 'Ax = 0，x 在零空間裡' : `Ax = ${vec(r.y)}，x 不在零空間裡`}</div>`;
        },
        math(r) {
          const { f } = r, name = j => 'x' + sub1(j), out = ['用列運算化成 R，解不會變：', [r.A, '→', f.R]];
          if (!f.free.length) out.push('每個變數都有軸元，R = I，Rx = 0 只有 x = 0。');
          else {
            if (f.rank) out.push(`軸元變數用自由變數表示：${f.pivots.map((p, i) => `${name(p)} = ${poly(f.free.map(j => [neg(f.R[i][j]), name(j)]))}`).join('，')}。`);
            f.nul.forEach((s, i) => out.push(`${name(f.free[i])} = 1${f.free.length > 1 ? '，其他自由變數是 0' : ''}，得到 s${sub1(i)}。代回去：`, [r.A, col(s), '=', zeros(3)]));
            out.push('全部的解：', ['x', '=', ...f.nul.flatMap((s, i) => [...(i ? ['+'] : []), 'c' + sub1(i), col(s)])]);
          }
          return [...out, '你填的 x：', [r.A, col(r.x), '=', col(r.y)]];
        },
      },
      {
        id: 'four', unit: 1, name: '四個基本子空間', about: '列空間、零空間、行空間、左零空間',
        intro: '一個矩陣有四個子空間。列空間和零空間互相垂直，行空間和左零空間也互相垂直。用按鈕切換看哪一對。',
        hint: '拖曳可以轉動', solid: true, fields: [{ id: 'A', name: 'A', rows: 3, cols: 3 }],
        tries: [
          { name: '秩 2', A: '1 2 0 0 1 1 1 3 1', ask: '列空間是平面，零空間是線。兩個夾幾度？', ans: '90 度。Ax = 0 的意思就是 x 跟每一列的內積都是 0。' },
          { name: '秩 1', A: '1 2 1 2 4 2 -1 -2 -1', ask: '四個子空間各是幾維？', ans: '列空間 1、零空間 2、行空間 1、左零空間 2。前兩個加起來是 3，後兩個也是 3。' },
          { name: '秩 3', A: '1 1 0 0 1 1 1 0 1', ask: '零空間和左零空間剩下什麼？', ans: '都只有 0。列空間和行空間都是整個空間。' },
        ],
        calc: v => { const A = rows(v.A, 3); return { A, f: LM.four(A) }; },
        fit(r) { const p = this.pair(r); return 1.25 * most(p[0].map(N), p[1].map(N)) || 1; },
        pair: r => st.x.left ? [r.f.col, r.f.left] : [r.f.row, r.f.nul],
        draw(r) {
          axes3(); const [a, b] = this.pair(r), n = st.x.left ? ['行空間', '左零空間'] : ['列空間', '零空間'];
          // 先畫平面，再畫線
          const go = [[a, -0.8, 'r'], [b, 0.8, 'n']].sort((p, q) => q[0].length - p[0].length); go.forEach(([s, g]) => sub3(s.map(N), g));
          a.forEach((s, i) => arrow3(N(s), i ? '' : n[0], 2.6)); b.forEach((s, i) => arrow3(N(s), i ? '' : n[1], 4, [9, 6]));
        },
        acts: [{ name: () => st.x.left ? '看列空間和零空間' : '看行空間和左零空間', go() { st.x.left = !st.x.left; } }],
        read(r) {
          const k = r.f.rank, b = s => s.length ? `基底 ${s.map(vec).join('、')}` : '只有 0';
          return `<div class="big">秩 r = ${k}</div><div>列空間 C(Aᵀ)：${k} 維，${b(r.f.row)}</div><div>零空間 N(A)：3 − ${k} = ${3 - k} 維，${b(r.f.nul)}</div><div>行空間 C(A)：${k} 維，${b(r.f.col)}</div><div>左零空間 N(Aᵀ)：3 − ${k} = ${3 - k} 維，${b(r.f.left)}</div>`;
        },
        math(r) {
          const { f, A } = r, out = ['化成 R：', [A, '→', f.R], f.rank ? `R 不是 0 的 ${f.rank} 列是列空間的基底。A 的第 ${f.pivots.map(p => p + 1).join('、')} 行有軸元，是行空間的基底。` : 'A 是 0，沒有軸元。'];
          if (f.nul.length) out.push('零空間：每一列乘 x 都是 0，所以跟列空間垂直。', ...f.nul.map(s => [A, col(s), '=', zeros(3)]));
          if (f.left.length) out.push('左零空間：Aᵀy = 0，跟每一行垂直。', ...f.left.map(s => [{ M: A, sup: 'T' }, col(s), '=', zeros(3)]));
          return [...out, '維數加起來：', [q(f.rank), '+', q(f.nul.length), '=', q(3)], [q(f.rank), '+', q(f.left.length), '=', q(3)]];
        },
      },
      /* ---------- 單元二 ---------- */
      {
        id: 'gs', unit: 2, name: 'Gram-Schmidt', about: '把三個向量改成互相垂直',
        intro: 'A 的三行是 a、b、c。第一個不動。後面每個都扣掉它在前面幾個方向上的投影，剩下的就跟前面垂直。虛線是扣掉的部分。',
        hint: '拖圓點改數字，拖空白處轉動', solid: true, pull: r => r.V.map((v, j) => ({ p: N(v), set: q => column('A', j, q) })), fields: [{ id: 'A', name: 'A', rows: 3, cols: 3 }],
        tries: [
          { name: '一般', A: '1 1 2 1 0 1 0 1 1.5', ask: '按「下一步」，b 扣掉投影之後跟 a 夾幾度？', ans: '90 度。扣掉的倍數是 aᵀb / aᵀa = 1/2，剩下 (1/2, −1/2, 1)，跟 a 的內積是 0。' },
          { name: '已經垂直', A: '1 1 0 1 -1 0 0 0 2', ask: '每一步扣掉多少？', ans: '都是 0。原本就互相垂直，投影是 0，只剩把長度變成 1。' },
          { name: '相依', A: '1 0 1 0 1 1 1 1 2', ask: '第三個為什麼剩下 0？', ans: 'c = a + b，本來就在 a、b 的平面裡，扣掉兩個投影就什麼都沒有。三行相依，得不到三個垂直的方向。' },
        ],
        calc(v) { const A = rows(v.A, 3), V = T(A); st.x.k = st.x.k || 0; return { A, V, g: LM.gram(V) }; },
        fit: r => 1.15 * most(r.V.map(N), r.g.w.map(N)) || 1,
        draw(r) {
          axes3(); const k = st.x.k, n = ['a', 'b', 'c'];
          r.V.forEach((v, i) => { const a = N(v), w = N(r.g.w[i]); if (i > k || i === k) arrow3(a, n[i], 1.8); else if (i) arrow3(a, n[i], 1.2, [3, 5]); if (i <= k && i) stroke(1.6, 0.9, () => line(at3(a), at3(w), 4), [5, 5]); });
          r.g.w.slice(0, k + 1).forEach((w, i) => arrow3(N(w), 'ABC'[i], 4.2));
        },
        acts: [...steps(2), { name: () => '從頭', go() { st.x.k = 0; }, off: () => !st.x.k }],
        read(r) {
          const k = st.x.k, w = r.g.w[k], n = 'abc'[k], zero = w.every(isZero);
          return `<div class="big">${zero ? `${'ABC'[k]} = 0，${k ? `${n} 在前面張開的範圍裡` : 'a 是零向量'}` : `${'ABC'[k]} = ${vec(w)}，長度 ${dec(r.g.len[k])}`}</div>`
            + (k === 2 ? `<div>${r.g.rank === 3 ? '三個互相垂直。各除以自己的長度，就是 Q 的三行' : `三行相依，只有 ${r.g.rank} 個垂直的方向`}</div>` : `<div>${k ? '扣掉在 A 上的投影' : '第一個不用改，A = a'}</div>`);
        },
        math(r) {
          const { w, coef, rank, len, Q, R } = r.g, V = r.V, L = 'ABC', out = ['A = a。'], one = (i, j) => isZero(dot(w[j], w[j])) ? [] : [[`${'abc'[i]} 在 ${L[j]} 上的倍數`, '=', { over: [[[w[j]], col(V[i])], [[w[j]], col(w[j])]] }, '=', coef[i][j]]];
          for (let i = 1; i < 3; i++) {
            for (let j = 0; j < i; j++) out.push(...one(i, j));
            out.push([L[i], '=', col(V[i]), ...w.slice(0, i).flatMap((u, j) => ['−', coef[i][j], col(u)]), '=', col(w[i])]);
            for (let j = 0; j < i; j++) out.push([`${L[j]}ᵀ${L[i]}`, '=', [w[j]], col(w[i]), '=', ZERO]);
          }
          if (rank < 3) return [...out, '有一個剩下 0，不能除以長度，這裡停住。'];
          return [...out, '長度：', ...w.map((u, i) => [`‖${L[i]}‖`, '=', { sq: dot(u, u) }, '=', len[i]]), '各除以長度，排成 Q。QᵀQ = I：', [{ M: tidyFloat(Q), sup: 'T' }, tidyFloat(Q), '=', eye(3)], 'A = QR，R 記下扣掉的量：', [r.A, '=', tidyFloat(Q), tidyFloat(R)]];
        },
      },
      {
        id: 'diag', unit: 2, name: '對角化', about: 'A = SΛS⁻¹，算 A 的次方',
        intro: '把 x 拆成特徵向量的組合 c₁v₁ + c₂v₂。每乘一次 A，兩份各自乘上 λ₁、λ₂，不會互相影響。S 的兩行是特徵向量，Λ 的對角線是特徵值。',
        hint: '拖曳 x 的圓點', fields: [{ id: 'A', name: 'A', rows: 2, cols: 2 }, { id: 'x', name: 'x', rows: 2, cols: 1 }],
        tries: [
          { name: '一般', A: '1 2 2 1', x: '1 0', ask: '按「再乘一次 A」。A³ 的特徵值是多少？', ans: '27 和 −1，就是 3³ 和 (−1)³。特徵向量不變，因為 A³ = SΛS⁻¹SΛS⁻¹SΛS⁻¹ = SΛ³S⁻¹。' },
          { name: '費氏數列', A: '1 1 1 0', x: '1 0', ask: '一直乘 A，x 變成什麼數？', ans: '(1, 1)、(2, 1)、(3, 2)、(5, 3)，是費氏數列。λ₁ = (1 + √5)/2 ≈ 1.618，每項大約是前一項的 1.618 倍。' },
          { name: '不能對角化', A: '2 1 0 2', x: '1 1', ask: 'S 為什麼寫不出來？', ans: 'λ = 2 是重根，A − 2I 的零空間只有一條線，只有一個特徵向量。S 需要兩個不同方向的行。' },
          { name: '重根但可以', A: '3 0 0 3', x: '1 1', ask: '一樣是重根，這次為什麼可以？', ans: 'A = 3I，每個向量都是特徵向量，隨便選兩個方向就能當 S。重根不一定不行，要看有幾個方向。' },
          { name: '複數', A: '0 -1 1 0', x: '1 0', ask: '乘四次會怎樣？', ans: '回到原來的位置。每次轉 90 度，特徵值是 i 和 −i，i⁴ = 1。要對角化得用複數。' },
        ],
        calc(v) {
          const A = rows(v.A, 2), D = LM.diag2(A), k = st.x.k = st.x.k || 1, y = mm(mpow(A, k), col(v.x)).map(r => r[0]);
          const c = D.S ? mm(D.Si, col(v.x)).map(r => r[0]) : null, big = c && Math.max(...c.map(z => Math.abs(val(z))));
          return { A, D, k, x: v.x, y, c: c && c.map(z => typeof z === 'number' ? clean(z, big) : z) };
        },
        parts: (r, k) => r.c.map((c, i) => r.D.vectors[i].map(z => val(c) * val(z) * val(r.D.values[i]) ** k)),
        fit(r) { return 1.15 * most(N(r.x), N(r.y), r.c ? [this.parts(r, 0), this.parts(r, r.k)] : 0) || 1; },
        draw(r) {
          plane(); const e = R() * 1.6, name = r.k > 1 ? 'Aᵏx' : 'Ax';
          for (const v of r.D.vectors || []) { const u = v.map(val), L = Math.hypot(...u); stroke(1.5, 0.8, () => line(at2(u.map(a => -a / L * e)), at2(u.map(a => a / L * e)), 2), [12, 7]); }
          if (r.c) for (const [k, p] of [[0, r.x], [r.k, r.y]]) { const q = this.parts(r, k), t = at2(N(p)); stroke(1.3, 0.7, () => q.forEach((a, i) => line(at2(a), t, i + 3)), [4, 5]); q.forEach((a, i) => arrow(O(), at2(a), k ? '' : ['c₁v₁', 'c₂v₂'][i], k ? 2.4 : 1.4)); }
          arrow(O(), at2(N(r.y)), name, 4.4); const x = at2(N(r.x)); Pencil.tint(Pencil.C.v, () => { arrow(O(), x, '', 2); knob(x); text('x', x[0] + 15, x[1] + 15); });
        },
        grab: r => [{ p: N(r.x), set: p => put('x', p) }],
        acts: [{ name: () => '再乘一次 A', go() { st.x.k++; }, off: () => st.x.k >= 10 }, { name: () => '少乘一次', go() { st.x.k--; }, off: () => st.x.k <= 1 }],
        read(r) {
          const { D } = r, l = D.values || [ZERO, ZERO], w = v => typeof v === 'number' ? dec(v) : show(v);
          return `<div class="big">${{ two: `可以對角化，λ₁ = ${w(l[0])}，λ₂ = ${w(l[1])}`, all: `可以對角化，A 是 ${w(l[0])} 乘單位矩陣`, one: `不能對角化，λ = ${w(l[0])} 是重根，只有一個方向`, complex: '實數範圍內不能對角化，特徵值是複數' }[D.kind]}</div>`
            + `<div>乘了 ${r.k} 次，A${r.k > 1 ? `<sup>${r.k}</sup>` : ''}x = ${vec(r.y)}</div>` + (r.c ? `<div>x = ${w(r.c[0])}·v₁ ${val(r.c[1]) < 0 ? '−' : '+'} ${w(val(r.c[1]) < 0 ? neg(r.c[1]) : r.c[1])}·v₂</div>` : D.kind === 'complex' ? `<div>每乘一次，長度大約乘 ${dec(D.size)}，角度大約轉 ${dec(D.angle, 1)} 度（特徵值的大小和角度）</div>` : '');
        },
        math(r) {
          const { A, D, k } = r, out = [...charMath(A, D), ...vecMath(A, D)];
          if (!D.S) return [...out, D.kind === 'one' ? '只有一個方向，排不出兩行不同的 S，S 沒有反矩陣。' : '沒有實的特徵向量，S 要用複數才寫得出來。', `直接乘，A 的 ${k} 次方：`, [...(k > 1 ? [{ M: A, sup: k }] : [A]), '=', mpow(A, k)]];
          const Lk = D.exact ? mpow(D.L, k) : [[D.values[0] ** k, 0], [0, D.values[1] ** k]], lam = i => k > 1 ? { M: D.values[i], sup: k } : D.values[i];
          return [...out, '特徵向量排成 S 的兩行，特徵值放在 Λ 的對角線。A = SΛS⁻¹：', [A, '=', D.S, D.L, D.Si], ...(k > 1 ? [`中間的 S⁻¹S 都消掉，A 的 ${k} 次方 = SΛ${'⁰¹²³⁴⁵⁶⁷⁸⁹'[k] || '¹⁰'}S⁻¹：`, [{ M: A, sup: k }, '=', D.S, Lk, D.Si, '=', mpow(A, k)]] : []),
            'c = S⁻¹x：', [D.Si, col(r.x), '=', col(r.c)], '每一份各乘自己的 λ：', [r.c[0], '·', lam(0), col(D.vectors[0]), '+', r.c[1], '·', lam(1), col(D.vectors[1]), '=', col(r.y)]];
        },
      },
      {
        id: 'markov', unit: 2, name: '馬可夫矩陣', about: '一直走下去，會停在哪個比例',
        intro: 'A 的每一行加起來是 1：這一格的人，有多少留下、多少搬走。u 是兩格現在的人數。總數不變，所以 u 一直在斜線上移動。',
        hint: '虛線箭頭是最後的比例', still: true, fields: [{ id: 'A', name: 'A', rows: 2, cols: 2 }, { id: 'u', name: 'u₀', rows: 2, cols: 1 }],
        tries: [
          { name: '搬家', A: '0.9 0.2 0.1 0.8', u: '0 9', ask: '一直按「走一步」。換個 u₀（總數還是 9），終點會變嗎？', ans: '不會，都是 (6, 3)。終點只看 λ = 1 的特徵向量 (2, 1) 和總數。' },
          { name: '很快', A: '0.5 0.5 0.5 0.5', u: '8 0', ask: '幾步就到？', ans: '一步。λ₂ = 0，差距乘一次就變成 0。' },
          { name: '來回跳', A: '0 1 1 0', u: '6 2', ask: '會停下來嗎？', ans: '不會。λ₂ = −1，差距每次變號，大小不變。除非一開始就在 (4, 4)。' },
          { name: '不是馬可夫', A: '0.9 0.5 0.3 0.8', u: '5 5', ask: '哪裡不對？', ans: '第一行加起來是 1.2，第二行是 1.3，人會越走越多。把每行改成加起來是 1。' },
        ],
        calc(v) {
          const A = rows(v.A, 2), m = LM.markov(A, v.u), k = m.ok ? st.x.k = st.x.k || 0 : st.x.k = 0, path = [v.u];
          for (let i = 0; i < k; i++) path.push(mm(A, col(path[i])).map(r => r[0]));
          return { A, m, k, path, now: path[k] };
        },
        fit: r => 1.15 * most(r.path.map(N), r.m.ok ? [N(r.m.limit), num(r.m.total)] : mm(r.A, col(r.now)).flat().map(num)) || 1,
        draw(r) {
          plane(); const p = r.path.map(u => at2(N(u)));
          if (r.m.ok) { const t = num(r.m.total); stroke(1.8, 0.8, () => line(at2([t, 0]), at2([0, t]), 3)); if (!r.m.still) arrow(O(), at2(N(r.m.limit)), '終點', 2, [8, 6]); }
          p.slice(0, -1).forEach((a, i) => { cx.fillStyle = C.paper; cx.beginPath(); cx.arc(a[0], a[1], 5, 0, 7); cx.fill(); stroke(1.6, 0.9, () => { cx.moveTo(a[0] + 5, a[1]); cx.arc(a[0], a[1], 5, 0, 7); }); if (i < 3) text(String(i), a[0] + 14, a[1] - 12, 14); });
          arrow(O(), p[r.k], 'u' + String(r.k).replace(/./g, d => '₀₁₂₃₄₅₆₇₈₉'[d]), 4.2);
          if (!r.m.ok) arrow(O(), at2(mm(r.A, col(r.now)).flat().map(num)), 'Au₀', 2);
        },
        acts: [{ name: () => '走一步', go() { st.x.k++; }, off: r => !r.m.ok || r.k >= 40 }, { name: () => '從頭', go() { st.x.k = 0; }, off: r => !r.k }],
        read(r) {
          const { m } = r;
          if (!m.ok) return `<div class="big">不是馬可夫矩陣</div><div>${m.negative ? '有負數。人數比例不能是負的' : `兩行加起來是 ${show(m.sums[0])} 和 ${show(m.sums[1])}，要都是 1`}</div>`;
          return `<div>走了 ${r.k} 步，u = ${vec(r.now)}</div><div class="big">${m.still ? 'A = I，u 不會動' : `終點 ${vec(m.limit)}`}</div>` + (m.still ? '' : `<div>λ₂ = ${show(m.l2)}，${isZero(m.l2) ? '一步就到' : num(m.l2) === -1 ? '大小是 1，會在兩邊來回，不會停' : `離終點的差距每一步乘 ${show(m.l2)}`}</div>`);
        },
        math(r) {
          const { A, m, k } = r, s = ['每一行加起來：', [A[0][0], '+', A[1][0], '=', m.sums[0]], [A[0][1], '+', A[1][1], '=', m.sums[1]]];
          if (!m.ok) return s;
          const d = r.path[0].map((x, i) => sub(x, m.limit[i]));
          return [...s, '有一個特徵值一定是 1，另一個用跡來算：', ['λ₂', '=', A[0][0], '+', A[1][1], '−', ONE, '=', m.l2], ...(m.still ? [] : ['λ = 1 的特徵向量乘 A 不變。放大到總數相同，就是終點：', [A, col(m.limit), '=', col(m.limit)]]),
            ...(k ? ['這一步：', [A, col(r.path[k - 1]), '=', col(r.now)]] : []), ...(m.still ? [] : [`走 k = ${k} 步的公式：終點 + λ₂ᵏ × 一開始的差距`, [col(m.limit), '+', ...(k ? [{ M: m.l2, sup: k }] : [ONE]), col(d), '=', col(r.now)]])];
        },
      },
      /* ---------- 單元三 ---------- */
      {
        id: 'pd', unit: 3, name: '正定矩陣', about: 'xᵀSx 的曲面是碗、馬鞍，還是山谷',
        intro: 'S 是對稱矩陣，上排 a、b，下排 b、c。高度是 xᵀSx = ax² + 2bxy + cy²。除了原點都高於 0，S 就是正定，原點是最低點。',
        hint: '拖圓點改數字，拖空白處轉動。高度縮放過', solid: true, pull: r => { const [x, y] = N(r.x), [a, b, c] = N([r.a, r.b, r.c]), e = R(); return [{ p: [x, y, (a * x * x + 2 * b * x * y + c * y * y) / r.max / e * 0.95], flat: [x, y, 0], set: q => { const l = Math.max(1, Math.hypot(q[0], q[1]) / e / 0.95); put('x', [q[0] / l, q[1] / l]); } }]; }, fields: [{ id: 'S', name: 'S', rows: 1, cols: 3, heads: ['a', 'b', 'c'] }, { id: 'x', name: 'x', rows: 2, cols: 1 }],
        tries: [
          { name: '碗', S: '2 1 2', x: '1 -1', ask: '把 b 慢慢加大，加到多少就不是碗了？', ans: 'b = 2。那時 ac − b² = 4 − 4 = 0，曲面有一條方向是平的。超過 2 變成馬鞍。' },
          { name: '馬鞍', S: '1 2 1', x: '1 -1', ask: '對角線都是正的，為什麼不是正定？', ans: '行列式是 1 − 4 = −3。沿著 (1, −1) 走，xᵀSx = 1 − 4 + 1 = −2，低於 0。' },
          { name: '山谷', S: '1 1 1', x: '1 -1', ask: '最低的地方只有原點嗎？', ans: '不是。(1, −1) 整條線都是 0。S 是半正定，λ = 2 和 0。' },
          { name: '倒過來的碗', S: '-2 0 -1', x: '1 1', ask: '特徵值的正負是什麼？', ans: '兩個都是負的，−2 和 −1。這叫負定，原點是最高點。' },
        ],
        calc(v) { const [a, b, c] = v.S, S = [[a, b], [b, c]], x = v.x; return { a, b, c, S, x, d: LM.definite(v.S), D: LM.diag2(S), y: mm(mm([x], S), col(x))[0][0], max: Math.max(...LM.eig2([a, b, b, c]).values.map(Math.abs)) || 1 }; },
        fit: r => Math.max(1, 1.02 * Math.hypot(...N(r.x))),
        draw(r) {
          axes3(); const e = R(), [a, b, c] = N([r.a, r.b, r.c]), h = (x, y) => (a * x * x + 2 * b * x * y + c * y * y) / r.max / e * 0.95, n = 8;
          // 只畫圓盤裡的部分，高度就不會超出方塊
          const P = (i, j) => { const s = i / n * e, t = 2 * Math.PI * j / 24, x = s * Math.cos(t), y = s * Math.sin(t); return at3([x, y, h(x, y)]); };
          stroke(1.2, 0.5, () => { for (let i = 1; i < n; i++) for (let j = 0; j < 24; j++) line(P(i, j), P(i, j + 1), 1, 0.4); });
          stroke(1.2, 0.45, () => { for (let j = 0; j < 24; j += 2) for (let i = 0; i < n; i++) line(P(i, j), P(i + 1, j), 2, 0.4); });
          stroke(2.4, 1, () => { for (let j = 0; j < 24; j++) line(P(n, j), P(n, j + 1), 3, 0.5); });
          const [x, y] = N(r.x); if (Math.hypot(x, y) <= e * 1.001) { const g = at3([x, y, 0]), p = at3([x, y, h(x, y)]); stroke(1.6, 1, () => line(g, p, 5), [4, 4]); knob(p); text('x', g[0] + 14, g[1] + 10); }
        },
        read(r) {
          const w = v => typeof v === 'number' ? dec(v) : show(v), [t, s] = { pos: ['正定', '碗，原點是最低點'], neg: ['負定', '倒過來的碗，原點是最高點'], mixed: ['不定', '馬鞍，有的方向往上，有的往下'], semipos: ['半正定', '山谷，有一條線是平的'], semineg: ['半負定', '山脊，有一條線是平的'], zero: ['零矩陣', '整片都是 0'] }[r.d.kind];
          return `<div class="big">${t}：${s}</div><div>特徵值 ${r.D.values.map(w).join('、')}</div><div>xᵀSx = ${show(r.y)}</div>`;
        },
        math(r) {
          const { a, b, c, S, x } = r, out = [`xᵀSx = ${poly([[a, 'x²'], [mul(TWO, b), 'xy'], [c, 'y²']])}，代入 x：`, [[x], S, col(x), '=', r.y], '看左上角和行列式，兩個都大於 0 就是正定：', ['a', '=', a], ['ac − b²', '=', { det: S }, '=', r.d.det]];
          if (!isZero(a)) { const t = div(b, a), p = div(r.d.det, a); out.push(`配方：${show(a)}(${poly([[ONE, 'x'], [t, 'y']])})² ${p.n < 0n ? '−' : '+'} ${term(p.n < 0n ? neg(p) : p, 'y²', true) || '0'}。前面的 ${show(a)} 和 ${show(p)} 就是消去法的兩個軸元。代入：`, [a, '·', { M: add(x[0], mul(t, x[1])), sup: 2 }, '+', p, '·', { M: x[1], sup: 2 }, '=', r.y]); }
          return [...out, '特徵值：', ...charMath(S, r.D).filter(Array.isArray).slice(-2)];
        },
      },
      {
        id: 'svd', unit: 3, name: '奇異值分解', about: '任何矩陣都是旋轉、拉長、再旋轉',
        intro: 'A = UΣVᵀ。單位圓先乘 Vᵀ 轉動，再乘 Σ 沿兩軸拉長，最後乘 U 轉到定位。v₁、v₂ 互相垂直，變成 σ₁u₁、σ₂u₂ 之後還是垂直。每個矩陣都做得到，不像對角化會失敗。',
        hint: '按「乘下一個矩陣」', still: true, fields: [{ id: 'A', name: 'A', rows: 2, cols: 2 }],
        tries: [
          { name: '一般', A: '3 0 4 5', ask: '一步一步乘。圓的面積變成幾倍？', ans: '15 倍，等於 σ₁σ₂ = √45·√5，也等於行列式的絕對值。' },
          { name: '不能對角化的', A: '1 1 0 1', ask: '剪切只有一個特徵向量，SVD 做得出來嗎？', ans: '可以。σ₁ ≈ 1.618，σ₂ ≈ 0.618。SVD 的左右用兩組不同的方向，不需要特徵向量。' },
          { name: '秩 1', A: '1 2 2 4', ask: 'σ₂ 是多少？圓變成什麼？', ans: 'σ₂ = 0，圓被壓成一條線段。A 只要一項 σ₁u₁v₁ᵀ 就寫完。' },
          { name: '翻面', A: '0 1 1 0', ask: '兩個奇異值都是 1。這個矩陣改變了長度嗎？', ans: '沒有。圓還是圓，只有方向換了。奇異值都是 1 的方陣就是正交矩陣。' },
        ],
        calc(v) { const A = rows(v.A, 2), s = LM.svd2(A), k = st.x.k = st.x.k || 0, Vt = T(s.V), SV = mm(s.S, Vt); return { A, s, k, stage: [[[1, 0], [0, 1]], Vt, SV, mm(s.U, SV)] }; },
        fit: r => 1.25 * Math.max(1, r.s.s[0]),
        draw(r) {
          plane(); const M = r.stage[r.k], P = ([x, y]) => at2(M.map(w => w[0] * x + w[1] * y)), c = [...Array(73)].map((_, i) => [Math.cos(i * Math.PI / 36), Math.sin(i * Math.PI / 36)]);
          stroke(1.3, 0.5, () => shape(c.map(at2)), [5, 5]); const e = c.map(P); shade(e, 11, -0.8, 0.25); stroke(1.8, 0.9, () => shape(e));
          const n = [['v₁', 'v₂'], ['e₁', 'e₂'], ['σ₁e₁', 'σ₂e₂'], ['σ₁u₁', 'σ₂u₂']][r.k]; r.s.v.forEach((v, i) => arrow(O(), P(v), n[i], i ? 2.2 : 4));
        },
        acts: [{ name: () => '乘下一個矩陣', go() { st.x.k++; }, off: r => r.k >= 3 }, { name: () => '從頭', go() { st.x.k = 0; }, off: r => !r.k }],
        read: r => `<div class="big">σ₁ ${kit.eqs(r.s.s[0])}，σ₂ ${kit.eqs(r.s.s[1])}</div><div>圖上是單位圓${['', '乘 Vᵀ：轉動，大小不變', '再乘 Σ：沿兩軸拉長', '再乘 U：轉到定位，跟直接乘 A 一樣'][r.k]}</div><div>${['A 是 0，秩 0', '有一個奇異值是 0，秩 1', '兩個奇異值都不是 0，秩 2'][r.s.rank]}</div>`,
        math(r) {
          const { s, A } = r, D = LM.diag2(s.N), out = ['AᵀA 一定對稱，特徵值不會是負的：', ['AᵀA', '=', { M: A, sup: 'T' }, A, '=', s.N], '它的特徵值是 σ²，特徵向量是 v：', ...D.values.map((l, i) => ['σ' + sub1(i) + '²', '=', l])];
          s.v.forEach((v, i) => { if (i && s.rank === 2 && s.s[1] < 1e-6 * s.s[0]) return out.push('σ₂ 比 σ₁ 小太多，小數的位數不夠，Av₂ 這一條不寫。'); out.push(s.s[i] ? [A, col(v), '=', s.s[i], col(s.u[i])] : [A, col(v), '=', zeros(2)]); });
          if (s.rank < 2) out.push('σ = 0 的那個 u 定不出來，選跟另一個垂直的方向。');
          return [...out, 'A = UΣVᵀ：', [A, '=', s.U, s.S, { M: s.V, sup: 'T' }], '拆成兩個秩 1 的矩陣相加：', [A, '=', s.s[0], col(s.u[0]), [s.v[0]], '+', s.s[1], col(s.u[1]), [s.v[1]]]];
        },
      },
    ];
  };
})(this);
