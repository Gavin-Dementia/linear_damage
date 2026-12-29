// 每個實驗的動畫。劇本是幾個步驟，每步一句話和一個畫面：draw(e) 的 e 從 0 走到 1。
// 位置全部從填的數字算。K 是畫圖的工具（LabPen），測試時換成只記錄的版本，核對畫在哪裡。
(function (root) {
  'use strict';
  const { num, val, dec, show, isZero, T, mm, col, eye } = LM;
  const N = v => v.map(val), sum = (p, q) => p.map((x, i) => x + q[i]), sc = (p, k) => p.map(x => x * k), sub = (p, q) => p.map((x, i) => x - q[i]);
  const mix = (p, q, t) => p.map((x, i) => x + (q[i] - x) * t), len = p => Math.hypot(...p), dot = (p, q) => p.reduce((s, x, i) => s + x * q[i], 0), unit = p => sc(p, 1 / (len(p) || 1));
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const app = (M, p) => M.map(r => dot(r, p)), mixM = (A, B, t) => A.map((r, i) => mix(r, B[i], t)), NM = A => A.map(N), most = (...v) => Math.max(...v.flat(Infinity).map(Math.abs));
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), part = (e, a, b) => clamp((e - a) / (b - a));      // 一步裡面再分先後
  const I2 = [[1, 0], [0, 1]], I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], O2 = [0, 0], O3 = [0, 0, 0], sub1 = i => '₁₂₃'[i], cn = ['零', '一', '二', '三'];
  const say = x => LabUse.say(x), vec = v => LabUse.vec(v), circle = [...Array(49)].map((_, i) => [Math.cos(i * Math.PI / 24), Math.sin(i * Math.PI / 24)]);
  const BALL = n => Array.from({ length: n }, (_, i) => { const z = 1 - 2 * (i + 0.5) / n, w = Math.sqrt(1 - z * z); return [w * Math.cos(i * 2.39996), w * Math.sin(i * 2.39996), z]; });
  // 箭頭從 p 變到 q：轉過去，同時伸縮。剛好在同一條線上就直接伸縮
  const turn = (p, q, t) => { const L = len(p), M = len(q), s = p[0] * q[1] - p[1] * q[0]; if (Math.abs(s) <= 1e-9 * L * M) return mix(p, q, t); const a = Math.atan2(p[1], p[0]) + Math.atan2(s, dot(p, q)) * t, r = L + (M - L) * t; return [r * Math.cos(a), r * Math.sin(a)]; };
  const times = x => { const a = Math.abs(val(x)); return a === 0 ? '縮成一點' : a === 1 ? `長度不變${val(x) < 0 ? '，方向反過來' : ''}` : `長度變成 ${say(typeof x === 'number' ? a : LM.num(x) < 0 ? LM.sub(LM.ZERO, x) : x)} 倍${val(x) < 0 ? '，方向反過來' : ''}`; };

  root.LabShow = K => {
    const tidy = s => s.replace(/([\u4e00-\u9fff]) 約 /g, '$1約 ').replace(/\s+([，。；])/g, '$1');
    // 直角記號：在 o 點，沿 u、v 兩個方向
    const corner = (o, u, v, s, a = 1) => { const p = sc(unit(u), s), q = sc(unit(v), s); K.seg(sum(o, p), sum(o, sum(p, q)), { w: 1.6, a }); K.seg(sum(o, sum(p, q)), sum(o, q), { w: 1.6, a }); };
    const axisLine = (v, o = {}) => { const k = K.R / most(v); K.seg(sc(v, -k), sc(v, k), { w: 1.6, a: 0.8, dash: [10, 6], ...o }); };
    // 幾個方向張開的範圍：線、平面，或整個空間的點
    function span(basis, e, o = {}) {
      if (basis.length === 1) axisLine(basis[0], { a: 0.9 * e, w: 2.4, dash: [], ...o });
      if (basis.length === 2) K.sheet([...cross(unit(basis[0]), unit(basis[1])), 0], { a: 0.35 * e, line: 0.8 * e, ...o });
      if (basis.length === 3) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) K.dot(sc([i, j, k], K.R / 2.2 * e), '', { r: 1.8, a: 0.7 });
    }

    const SHOW = {
      /* ---------- Gram-Schmidt：找出互相垂直的三條軸 ---------- */
      gs({ g, V }) {
        const v = V.map(N), w = g.w.map(N), name = 'abc', zero = g.w.map(x => x.every(isZero)), axes = [], steps = [], R = 1.05 * most(v, w) || 1;
        const old = (upto, e = 1) => axes.slice(0, upto).forEach((i, k) => { axisLine(w[i], { a: 0.5 * e }); K.arr(w[i], `第${cn[k + 1]}軸`, { w: 4 }); });
        const rest = i => v.slice(i).forEach((p, k) => K.arr(p, name[i + k], { w: 1.8, a: 0.8 }));
        for (let i = 0; i < 3; i++) {
          const n = axes.length, before = axes.slice();
          if (!n) {
            if (zero[i]) { steps.push({ say: `${name[i]} 是 0，沒有方向，當不了軸。先跳過。`, draw() { rest(i); } }); continue; }
            axes.push(i); steps.push({ say: `拿 ${name[i]} 當第一條軸。接下來要找另外的軸，每一條都要跟前面的垂直。`, draw(e) { rest(i + 1); const k = K.R / most(w[i]) * e; K.seg(sc(w[i], -k), sc(w[i], k), { w: 1.6, a: 0.8, dash: [10, 6] }); K.arr(w[i], '第一軸', { w: 2 + 2 * e }); } });
            continue;
          }
          const sh = before.map(j => sc(w[j], val(g.coef[i][j]))), all = sh.reduce(sum, O3), none = before.every(j => isZero(g.coef[i][j])), where = n === 1 ? '第一條軸' : '前兩條軸';
          steps.push({ say: none ? `${name[i]} 在${where}上的影子長度是 0。它本來就跟${where}垂直。` : `想像燈光正對著軸照下來，${name[i]} 在${where}上${n > 1 ? '各' : ''}投下一段影子。`,
            draw(e) { old(n); rest(i + 1); K.arr(v[i], name[i], { w: 3 }); if (!none) sh.forEach(s => { K.seg(v[i], mix(v[i], s, part(e, 0, 0.6)), { w: 1.4, a: 0.7, dash: [4, 5] }); K.seg(O3, sc(s, part(e, 0.5, 1)), { w: 8, a: 0.45, name: '影子' }); }); } });
          if (zero[i]) { steps.push({ say: `把影子拿掉，什麼都不剩。${name[i]} 本來就在前面的軸攤開的範圍裡，所以這裡少一條軸。`, draw(e) { old(n); rest(i + 1); if (n === 2) span(before.map(j => w[j]), 0.7 * e); K.arr(mix(v[i], O3, e), e < 1 ? name[i] : '', { w: 3 }); } }); continue; }
          axes.push(i); const at = n + 1;
          steps.push({ say: `${none ? `沒有影子要拿掉，${name[i]} 自己` : `把影子那一段拿掉。${name[i]} 剩下的部分跟${where}垂直，這`}就是第${cn[at]}條軸。${n === 1 ? `它還在 ${name[before[0]]} 和 ${name[i]} 攤開的平面裡。` : ''}`,
            draw(e) {
              if (n === 1) span([w[before[0]], w[i]], 0.6); old(n); rest(i + 1); K.arr(v[i], name[i], { w: 1.4, a: 0.5, dash: [4, 5] });
              K.arr(sub(v[i], sc(all, e)), e < 1 ? '' : `第${cn[at]}軸`, { w: 4 }); if (e === 1) before.forEach(j => corner(O3, w[j], w[i], R * 0.07));
            } });
        }
        const k = axes.length;
        if (!k) return { R: 1, steps: [{ say: '三支箭頭都是 0，一條軸也找不到。', draw() {} }] };
        steps.push({ say: k === 3 ? '最後把三條軸都調成長度 1。現在有三支一樣長、互相垂直的箭頭，像一組新的 x、y、z 軸。' : `最後把找到的軸調成長度 1。只有 ${k} 條，因為三支箭頭沒有張開整個空間。`, zoom: 1.5,
          draw(e) { axes.forEach((i, n) => { const L = len(w[i]); axisLine(w[i], { a: 0.4 }); K.arr(sc(w[i], K.R * ((1 - e) / R + e / 1.5 / L)), `第${cn[n + 1]}軸`, { w: 4 }); }); if (e === 1) for (let p = 0; p < k; p++) for (let q = p + 1; q < k; q++) corner(O3, w[axes[p]], w[axes[q]], 0.13); } });
        return { R, steps, plain: true, look: [...axes.map(i => w[i]), ...v] };
      },

      /* ---------- 行列式：方格變成平行四邊形，數面積 ---------- */
      det({ A, d }, v) {
        const M = [[A[0], A[1]], [A[2], A[3]]], D = Math.abs(num(d)), flip = d.n < 0n, flat = isZero(d), box = [[0, 0], [1, 0], [1, 1], [0, 1]], mid = app(M, [0.5, 0.5]), F = [[[.35, .2], [.35, .8]], [[.35, .8], [.7, .8]], [[.35, .52], [.6, .52]]];
        const cells = (m, a = 1) => { K.poly(box.map(p => app(m, p)), { a: 0.32 * a, w: 2.2 }); for (let i = 1; i < 4; i++) { K.seg(app(m, [i / 4, 0]), app(m, [i / 4, 1]), { w: 1, a: 0.6 * a }); K.seg(app(m, [0, i / 4]), app(m, [1, i / 4]), { w: 1, a: 0.6 * a }); } };
        const mark = m => F.forEach(([p, q]) => K.seg(app(m, p), app(m, q), { w: 4 })), ghost = () => box.forEach((p, i) => K.seg(p, box[(i + 1) % 4], { w: 1.4, a: 0.7, dash: [5, 5] }));
        const n = Math.ceil(D - 1e-9), many = D > 12, side = Math.ceil(Math.sqrt(n)), sx = mid[0] > 0 ? -1 : 1, sy = mid[1] > 0 ? -1 : 1;
        let R = 1.12 * Math.max(1.1, most(box.map(p => app(M, p))), many || flat ? 0 : side + 0.3);
        const steps = [{ say: '這是一個方格，面積是 1。裡面分成 16 個小格，寫了一個 F。', draw(e) { cells(I2, e); if (e > 0.4) mark(I2); K.note('面積 1'); } },
          { say: flat ? `矩陣把整個方格壓成${v.A.every(isZero) ? '一點' : '一條線'}，面積變成 0。` : flip ? '矩陣把方格翻過去，看到的是背面，F 變成鏡子裡的樣子。16 個小格一起變，還是一樣大。' : '矩陣把方格拉長、推斜。16 個小格一起變，每一格還是一樣大。', m: 3, draw(e) { const m = mixM(I2, M, e); ghost(); cells(m); mark(m); } }];
        if (flat) {
          const z = v.A.every(isZero) ? [1, 0] : unit(Math.hypot(...M[0]) > Math.hypot(...M[1]) ? [-M[0][1], M[0][0]] : [-M[1][1], M[1][0]]), p = [sum([.5, .5], sc(z, 0.35)), sum([.5, .5], sc(z, -0.35))];
          steps.push({ say: '看這兩個點。原本分開，壓扁之後疊在一起，分不出誰是誰。所以這個動作沒辦法倒回去。', m: 3, draw(e) { const m = mixM(I2, M, e); ghost(); cells(m, 0.6); p.forEach((q, i) => K.dot(app(m, q), e < 0.5 ? '甲乙'[i] : '', { r: 7, full: !i, name: 'fold' })); K.note(e === 1 ? '面積 1 → 0' : ''); } });
          return { R, steps };
        }
        if (many) R *= 1; const what = LM.show(flip ? LM.sub(LM.ZERO, d) : d);
        steps.push({ say: many ? `量量看：它跟 ${what} 個原來的方格一樣大。` : `拿原來的方格來比。它剛好跟 ${dec(D)} 個方格一樣大。`, draw(e) {
          cells(M); mark(M); K.note(`面積 1 → ${what}`);
          if (!many) for (let i = 0; i < n; i++) { const x = i % side, y = Math.floor(i / side), wide = Math.min(1, D - i), a = part(e, i / n * 0.8, i / n * 0.8 + 0.2); if (a > 0) K.poly([[x, y], [x + wide, y], [x + wide, y + 1], [x, y + 1]].map(p => [sx * (p[0] + 0.15), sy * (p[1] + 0.15)]), { a: 0.25 * a, line: a, ang: 0.8, name: 'unit' }); }
        } }, { say: `換成圓也一樣，面積變成 ${what} 倍。這個倍數就是行列式${flip ? '，負號表示翻了面' : ''}。`, m: 3, draw(e) {
          const m = mixM(I2, M, e), c = circle.slice(0, 48).map(([x, y]) => [0.5 + x / 2, 0.5 + y / 2]); ghost(); K.poly(box.map(p => app(m, p)), { a: 0, w: 1.4, line: 0.6 }); K.poly(c.map(p => app(m, p)), { a: 0.4, w: 2.4 }); K.note(`行列式 ${show(d)}`);
        } });
        return { R, steps };
      },

      /* ---------- 特徵向量：哪些箭頭留在原來的線上 ---------- */
      eigen({ A }, v) {
        const M = [[A[0], A[1]], [A[2], A[3]]], D = LM.diag2(LabMath.rows(v.A, 2)), dirs = [...Array(24)].map((_, i) => [Math.cos(i * Math.PI / 12), Math.sin(i * Math.PI / 12)]), u = (D.vectors || []).map(p => unit(N(p)));
        const R = 1.15 * Math.max(1, ...dirs.map(p => len(app(M, p))), ...u.map((p, i) => Math.abs(val(D.values[i]))));
        const fan = (e, a = 0.8) => dirs.forEach(p => { K.seg(O2, p, { w: 1.2, a: 0.55 * a, dash: [3, 4] }); K.arr(turn(p, app(M, p), e), '', { w: 1.8, a, name: 'fan' }); });
        const steps = [{ say: '從中心往每個方向各畫一支箭頭，全部一樣長。', draw(e) { dirs.forEach(p => K.arr(sc(p, e), '', { w: 1.8 })); } }];
        const kept = D.kind === 'all';
        steps.push({ say: kept ? '矩陣一次改變所有箭頭。每一支都留在自己原來的線上。' : D.kind === 'complex' ? '矩陣一次改變所有箭頭。虛線是原來的方向，每一支都偏離了。' : '矩陣一次改變所有箭頭。虛線是原來的方向，大部分箭頭都偏離了。', m: 3, draw: e => fan(e) });
        if (kept) steps.push({ say: `每個方向都一樣：${times(D.values[0])}。所以每個方向都是特徵向量。`, draw: () => fan(1) });
        else if (D.kind === 'complex') steps.push({ say: '再看一次。沒有一支箭頭留在原來的線上，所以這個矩陣找不到（實數的）特徵向量。盯著粗的那一支看。', m: 3, draw(e) { fan(e, 0.35); axisLine(dirs[1]); K.arr(turn(dirs[1], app(M, dirs[1]), e), '', { w: 4.5 }); } });
        else {
          steps.push({ say: `但是有${u.length === 2 ? '兩條線' : '一條線'}不一樣：線上的箭頭沒有離開這條線。這種方向叫做特徵向量。`, m: 3, draw(e) { fan(e, 0.35); u.forEach(p => { axisLine(p); K.arr(mix(p, sc(app(M, p), 1), e), '', { w: 4.5, name: 'keep' }); }); } });
          u.forEach((p, i) => steps.push({ say: `這條線上的箭頭，${times(D.values[i])}。${val(D.values[i]) === 0 ? '特徵值是 0。' : `特徵值就是這個倍數：${say(D.values[i])}。`}${u.length === 1 ? '只有這一條。' : ''}`, draw(e) { u.forEach(q => axisLine(q, { a: 0.4 })); K.seg(O2, p, { w: 9, a: 0.3 }); const q = app(M, p); K.arr(mix(p, q, e), '', { w: 4.5, name: 'λ' }); K.txt(`${dec(val(D.values[i]), 2)} 倍`, e ? mix(p, q, e) : p, { dx: -p[1] * 30, dy: -p[0] * 30 }); } }));
        }
        return { R, steps };
      },

      /* ---------- 對角化：拆成兩支，各自伸縮，再接起來 ---------- */
      diag({ A, D, x }) {
        const M = NM(A), p = N(x), y = app(M, p), y2 = app(M, y);
        if (!len(p)) return { R: 1, steps: [{ say: 'x 現在是 0，沒有箭頭可以看。填一個別的 x。', draw() { K.dot(O2); } }] };
        if (!D.S) {
          const path = [p]; for (let i = 0; i < 4; i++) path.push(app(M, path[i])); const R = 1.15 * most(p);
          const trail = n => path.slice(0, n + 1).forEach((q, i) => { K.dot(q, '', { r: 4 }); if (i) K.seg(path[i - 1], q, { w: 1.2, a: 0.6, dash: [4, 5] }); }), go = i => e => { trail(i); K.arr(turn(path[i], path[i + 1], e), '', { w: 4 }); K.note(e === 1 ? `乘了 ${i + 1} 次` : ''); if (D.kind === 'one') axisLine(N(D.vectors[0])); };
          return { R, steps: [{ say: D.kind === 'one' ? '這個矩陣只有一條不會轉向的線（虛線）。要拆成兩支箭頭，需要兩條線，所以拆不了。' : '這個矩陣會轉動每一支箭頭，沒有哪條線留在原地。所以沒辦法拆成兩支各自伸縮。', draw(e) { K.arr(sc(p, e), 'x', { w: 4 }); if (D.kind === 'one') axisLine(N(D.vectors[0]), { a: e }); } },
            ...[0, 1, 2, 3].map(i => ({ say: i ? `乘第 ${i + 1} 次。${i === 3 ? (D.kind === 'one' ? '方向越來越靠近那條線，但不能拆開來算。' : `每次都在轉，平均每次大約轉 ${Math.round(D.angle)} 度。`) : ''}` : '只能直接一次一次乘。這是第 1 次。', zoom: 1.15 * most(path.slice(0, i + 2)), draw: go(i) }))] };
        }
        const u = D.vectors.map(N), l = D.values.map(val), c = app(NM(D.Si), p), q = (i, k) => sc(u[i], c[i] * l[i] ** k), has = c.map((z, i) => len(q(i, 0)) > 1e-9 * len(p)), R = 1.15 * most(p, y, y2, [0, 1].flatMap(i => [0, 1, 2].map(k => q(i, k))));
        const near = 1.15 * most(p, y, [0, 1].flatMap(i => [q(i, 0), q(i, 1)])); const lines = (a = 1) => u.forEach(z => axisLine(z, { a: 0.7 * a })), two = (k, e, a = 1) => [0, 1].forEach(i => has[i] && K.arr(mix(q(i, k), q(i, k + 1), e), `第${cn[i + 1]}支`, { w: 3, a })), join = (k, e, name) => { const s = sum(q(0, k), q(1, k)); [0, 1].forEach(i => K.seg(q(i, k), mix(q(i, k), s, e), { w: 1.3, a: 0.8, dash: [4, 5] })); K.arr(sc(s, e), e === 1 ? name : '', { w: 4.6 }); };
        const how = `第一支${times(D.values[0])}；第二支${times(D.values[1])}。`;
        return { R: near, steps: [
          { say: D.kind === 'all' ? '這個矩陣不會轉動任何箭頭，所以隨便選兩條線都行。這裡選橫的和直的。' : '兩條虛線是這個矩陣不會轉向的方向。箭頭在線上只會伸縮，不會離開。', draw(e) { lines(e); K.arr(p, 'x', { w: 4 }); } },
          { say: has.every(Boolean) ? '把 x 拆成兩支箭頭，各在一條線上。兩支接起來就是 x。' : 'x 剛好就在其中一條線上，另一支的長度是 0。', draw(e) { lines(); K.arr(p, 'x', { w: 4 }); [0, 1].forEach(i => { if (has[i]) { K.arr(sc(q(i, 0), e), e === 1 ? `第${cn[i + 1]}支` : '', { w: 3 }); if (e === 1) K.seg(q(i, 0), p, { w: 1.3, a: 0.8, dash: [4, 5] }); } }); } },
          { say: `乘矩陣。${how}兩支各做各的，不會互相影響。`, m: 3, draw(e) { lines(); K.arr(p, '', { w: 1.6, a: 0.4 }); two(0, e); } },
          { say: '再接起來，就是答案。跟直接用矩陣乘 x 的結果一樣。', draw(e) { lines(); two(0, 1, 0.8); join(1, e, 'Ax'); } },
          { say: '再乘一次，也只要兩支各自再伸縮一次。乘 100 次也是這樣算，這就是對角化的用處。', m: 3, zoom: R, draw(e) { lines(); two(1, part(e, 0, 0.6), 0.8); if (e > 0.6) join(2, part(e, 0.6, 1), 'A²x'); } },
        ] };
      },

      /* ---------- 奇異值：轉、拉長、再轉 ---------- */
      svd({ A, s }) {
        const rot = a => [[Math.cos(a), -Math.sin(a)], [Math.sin(a), Math.cos(a)]], mul = (P, Q) => mm(P, Q), a0 = Math.atan2(s.v[0][1], s.v[0][0]), a1 = Math.atan2(s.u[0][1], s.u[0][0]), flip = s.U[0][0] * s.U[1][1] - s.U[0][1] * s.U[1][0] < 0, [p, q] = s.s, R = 1.2 * Math.max(1, p);
        const scene = (m, lab, e = 1) => { K.poly(circle.slice(0, 48), { a: 0, w: 1.2, line: 0.5, dash: [5, 5] }); K.poly(circle.slice(0, 48).map(z => app(m, z)), { a: 0.3, w: 2.2 }); s.v.forEach((z, i) => K.arr(app(m, z), lab[i], { w: i ? 3 : 4.6, name: 'v' + i })); };
        const V = e => rot(-a0 * e), S = e => [[1 + (p - 1) * e, 0], [0, 1 + (q - 1) * e]], U = e => mul(rot(a1 * e), [[1, 0], [0, flip ? Math.cos(Math.PI * e) : 1]]), long = p === q ? `每個方向都變成 ${say(p)} 倍` : `粗的變成 ${say(p)} 倍，細的${q === 0 ? '壓成 0' : `變成 ${say(q)} 倍`}`;
        const R0 = Math.min(R, 1.6); return { R: R0, steps: [
          { say: '這是一個圓，上面有兩支互相垂直的箭頭，一粗一細。等一下看它們怎麼變。', draw: () => scene(I2, ['', '']) },
          { say: `第一個動作：轉。讓粗箭頭對齊橫軸，細箭頭對齊直軸。${Math.abs(a0) < 1e-9 ? '這裡本來就對齊了，不用轉。' : '圓的大小不變。'}`, draw: e => scene(V(e), ['', '']) },
          { say: `第二個動作：沿橫軸、直軸拉長或縮短。${long}。這兩個倍數叫奇異值。`, m: 3, zoom: R, draw: e => scene(mul(S(e), V(1)), e === 1 ? [`${dec(p, 2)} 倍`, `${dec(q, 2)} 倍`] : ['', '']) },
          { say: `第三個動作：${flip ? '翻面，再' : '再'}轉到最後的位置。兩支箭頭還是互相垂直。`, m: 3, zoom: R, draw: e => scene(mul(U(e), mul(S(1), V(1))), ['', '']) },
          { say: s.rank ? '這三個動作合起來，跟直接乘這個矩陣完全一樣。每個矩陣都能這樣拆。' : '這個矩陣把所有東西都變成 0，所以拉長那一步就全部縮成一點。', zoom: R, draw(e) { scene(mul(U(1), mul(S(1), V(1))), ['', '']); } },
        ] };
      },

      /* ---------- 向量空間：做兩種動作，會不會跑出範圍 ---------- */
      vs(r) {
        const u = N(r.u), w = N(r.w), S = N(r.S), Q = N(r.K), k = num(r.k), nums = N([r.a, r.b, r.c]);
        if (r.empty) return { R: 2, steps: [{ say: '沒有任何點符合這個條件，範圍裡是空的。', draw() {} }] };
        const near = r.s || r.flat ? 1 : Math.abs(nums[2]) / Math.hypot(nums[0], nums[1]), R = 1.2 * most(u, w, S, Q, near) || 1;
        const zone = (a = 1) => { const e = R * 1.1; if (r.s === 'quad') K.poly([O2, [e, 0], [e, e], [0, e]], { a: 0.3 * a, w: 3, name: 'zone' }); else if (r.s === 'axes') { K.seg([-e, 0], [e, 0], { w: 16, a: 0.22 * a }); K.seg([0, -e], [0, e], { w: 16, a: 0.22 * a }); } else if (r.flat) K.poly([[-e, -e], [e, -e], [e, e], [-e, e]], { a: 0.25 * a, line: 0 }); else { const [a1, b1, c1] = nums, L = Math.hypot(a1, b1), p = [a1 * c1 / L / L, b1 * c1 / L / L], d = [-b1 / L * e * 3, a1 / L * e * 3]; K.seg(sub(p, d), sum(p, d), { w: 16, a: 0.22 * a }); } };
        const what = r.s === 'quad' ? '塗起來的右上角' : r.s === 'axes' ? '兩條寬寬的淡線' : r.flat ? '整個平面' : '這條寬寬的淡線', inn = p => r.has(p), end = (p, exact, e) => { if (e === 1) K.txt(inn(exact) ? '還在範圍裡' : '跑出去了', p, { dy: 32 }); if (e === 1 && !inn(exact)) K.cross(p); };
        const off = ['u', 'w'].filter(n => !inn(r[n])), yes = Object.values(r.ok).every(Boolean), z = r.s ? true : isZero(r.c), bad = [r.ok.add ? '' : '相加', r.ok.mul ? '' : '乘倍數', z ? '' : '縮到原點'].filter(Boolean);
        return { R, steps: [
          { say: `我們的範圍是${what}。${off.length ? `${off.join('、')} 現在不在範圍裡，先把它填到範圍裡再看。` : '兩支箭頭 u、w 的尖端都在範圍裡。'}`, draw(e) { zone(e); K.arr(u, 'u', { w: 3 }); K.arr(w, 'w', { w: 3 }); } },
          { say: `第一種動作：相加。把 w 搬到 u 的尖端接著走，看會走到哪裡。`, m: 3, draw(e) { zone(); K.arr(u, 'u', { w: 3 }); K.arr(w, 'w', { w: 1.6, a: 0.4 }); K.arr(sum(sc(u, part(e, 0, 0.6)), w), '', { w: 3, from: sc(u, part(e, 0, 0.6)), name: 'move' }); if (e > 0.6) K.arr(sc(S, part(e, 0.6, 1)), e === 1 ? 'u+w' : '', { w: 4.6 }); end(S, r.S, e); } },
          { say: `第二種動作：把 u 乘上 ${say(r.k)}，${k < 0 ? '它會反過來指' : k === 0 ? '它縮成一點' : Math.abs(k) > 1 ? '它會變長' : k === 1 ? '它不變' : '它會變短'}。`, m: 3, draw(e) { zone(); K.arr(u, 'u', { w: 1.6, a: 0.4 }); K.arr(mix(u, Q, e), e === 1 ? 'ku' : '', { w: 4.6 }); end(Q, r.K, e); } },
          { say: `也可以乘 0，縮到原點。原點${z ? '在' : '不在'}範圍裡。`, draw(e) { zone(); K.arr(sc(u, 1 - e), '', { w: 4 }); K.dot(O2, '', { r: 6 }); if (e === 1 && !z) K.cross(O2); } },
          { say: yes ? '不管怎麼加、怎麼乘，都不會離開這個範圍。這種範圍叫做子空間。' : `有的動作會離開範圍：${bad.join('、')}。所以它不是子空間。`, draw() { zone(); K.arr(u, 'u', { w: 2 }); K.arr(w, 'w', { w: 2 }); K.arr(S, 'u+w', { w: 3.4 }); K.arr(Q, 'ku', { w: 3.4 }); if (!inn(r.S)) K.cross(S); if (!inn(r.K)) K.cross(Q); } },
        ] };
      },

      /* ---------- 最小平方：落差畫成方塊，找總面積最小的線 ---------- */
      fit(r) {
        const f = r.f, P = r.P, b = P.map(p => p[1]), t = P.map(p => p[0]), m = b.reduce((s, x) => s + x, 0) / b.length, wide = Math.max(...b) - Math.min(...b) || Math.max(1, Math.abs(m) * 0.5);
        const area = (c, d) => P.reduce((s, [x, y]) => s + (y - c - d * x) ** 2, 0), pts = () => P.forEach(p => K.dot(p, '', { r: 6 })), line = (c, d, a = 1) => { const e = K.R * 1.1; K.seg([-e, c - d * e], [e, c + d * e], { w: 3.4, a, name: 'line' }); };
        const boxes = (c, d) => P.forEach(([x, y]) => { const g = c + d * x - y; if (g) K.poly([[x, y], [x + Math.abs(g), y], [x + Math.abs(g), y + g], [x, y + g]], { a: 0.22, w: 1.4, name: 'box' }); });
        if (!f.ok) {
          const R = 1.25 * most(P, m) || 1, x0 = t[0];
          return { R, steps: [{ say: '每個點都在同一個 t 上，直直排成一排。', draw() { pts(); } }, { say: '把線繞著中間轉。不管轉到哪個角度，點到線的上下落差都一樣，所以選不出哪一條最好。', m: 4, draw(e) { const d = Math.sin(e * 2 * Math.PI) * 1.2; boxes(m - d * x0, d); line(m - d * x0, d); pts(); K.note(`方塊總面積 ${dec(area(m, 0))}`); } }] };
        }
        const C = num(f.C), D = num(f.D), c0 = m + wide * 0.35, n = LabUse.USE.fit.next(r), nx = N([n.t, n.b]), R = 1.15 * most(P, N(f.p), nx, c0) || 1, at = s => [c0 + (C - c0) * s, D * s], E = num(f.E);
        const scene = s => { const [c, d] = at(s); boxes(c, d); line(c, d); pts(); K.note(`方塊總面積 ${dec(area(c, d))}`); };
        return { R, steps: [
          { say: '這些點是量到的資料。想畫一條線，讓它離每個點都不遠。', draw() { pts(); } },
          { say: '先隨便放一條線。每個點到線的上下落差，拿來當邊長，畫成一個正方形。', draw(e) { const [c, d] = at(0); line(c, d); P.forEach(([x, y]) => { const g = (c + d * x - y) * e; if (g) K.poly([[x, y], [x + Math.abs(g), y], [x + Math.abs(g), y + g], [x, y + g]], { a: 0.22, w: 1.4, name: 'box' }); }); pts(); K.note(e === 1 ? `方塊總面積 ${dec(area(c, d))}` : ''); } },
          { say: `慢慢移動這條線，方塊的總面積越來越小，最後是 ${FM.rounded(E) ? '約 ' : ''}${dec(E)}。${E === 0 ? '每個點都在線上，方塊全部不見了。' : ''}`, m: 4, draw: e => scene(e) },
          { say: '再移過頭，總面積又變大了。所以剛才那條就是最好的線。', m: 4, draw: e => scene(1 + 0.35 * Math.sin(Math.PI * e)) },
          { say: `有了線就能猜：往右多走一格，t = ${plain(n.t)} 的地方，b 大概是 ${plain(n.b)}。`, draw(e) { line(C, D); pts(); const t0 = nx[0] - 1, q = [t0 + e, C + D * (t0 + e)]; K.dot(q, e === 1 ? '猜這裡' : '', { r: 8, full: false, name: 'next' }); } },
        ] };
        function plain(x) { return dec(num(x)); }
      },

      /* ---------- 馬可夫：一百個人在兩格之間搬家 ---------- */
      markov({ A, m }, v) {
        const M = NM(A), u = N(v.u), R = 10, slot = (room, i) => [(room ? 1 : -9) + (i % 8) * 1.1, 5.5 - Math.floor(i / 8) * 0.95];
        const rooms = (a, b) => { for (const x of [-9.7, 0.3]) K.poly([[x, 6.3], [x + 9.2, 6.3], [x + 9.2, -7.3], [x, -7.3]], { a: 0, w: 2.2, line: 0.9 }); K.txt(`第一格 ${a} 人`, [-5, 7.6]); K.txt(`第二格 ${b} 人`, [5, 7.6]); };
        const person = p => K.dot(p, '', { r: 3.4, name: 'man' }), crowd = (a, b) => { for (let i = 0; i < a; i++) person(slot(0, i)); for (let i = 0; i < b; i++) person(slot(1, i)); };
        if (!m.ok) {
          if (m.negative) return { R, bare: true, steps: [{ say: '表裡有負數。「負三成的人搬走」沒有意義，所以不能拿來搬人。', draw() { rooms(50, 50); crowd(50, 50); } }] };
          const n = [0, 1].map(i => Math.round(50 * (M[i][0] + M[i][1]))), cap = n.map(x => Math.min(112, x));
          return { R, bare: true, steps: [{ say: '兩格各放 50 個人，照這張表搬一次看看。', draw() { rooms(50, 50); crowd(50, 50); } }, { say: `搬完變成 ${n[0] + n[1]} 個人。${m.sums.map((s, j) => LM.same(s, LM.ONE) ? '' : `第${cn[j + 1]}格每個人變成 ${say(num(s))} 個`).filter(Boolean).join('，')}。人不會憑空多出來或不見，所以每一直行加起來要是 1。`, draw(e) { const g = i => Math.round(50 + (cap[i] - 50) * e); rooms(e === 1 ? n[0] : g(0), e === 1 ? n[1] : g(1)); crowd(g(0), g(1)); } }] };
        }
        const total = u[0] + u[1], fair = total > 0 && u.every(x => x >= 0), share = [fair ? u[0] / total : 1]; for (let i = 0; i < 40; i++) share.push(M[0][0] * share[i] + M[0][1] * (1 - share[i]));
        // 每個人記住自己在哪一格。搬走的是排在最後的，新來的接在後面，留下的站著不動。人數跟算出來的比例一致
        const cnt = share.map(p => Math.round(100 * p)), hold = [[[...Array(cnt[0]).keys()], [...Array(100 - cnt[0]).keys()].map(i => i + cnt[0])]], moved = [];
        for (let i = 0; i < 40; i++) { const [a, b] = hold[i]; let out = Math.min(a.length, Math.round(a.length * M[1][0])), back = cnt[i + 1] - a.length + out; if (back < 0) { out -= back; back = 0; } if (back > b.length) { out -= back - b.length; back = b.length; } moved.push([out, back]); const A1 = a.length - out, B1 = b.length - back; hold.push([[...a.slice(0, A1), ...b.slice(B1)], [...b.slice(0, B1), ...a.slice(A1)]]); }
        const place = i => { const p = []; hold[i].forEach((g, r2) => g.forEach((id, k) => { p[id] = slot(r2, k); })); return p; }, day = i => ({ say: `搬第 ${i + 1} 次：第一格有 ${moved[i][0]} 個人搬去第二格，第二格有 ${moved[i][1]} 個人搬去第一格。`, m: 2.6, draw(e) { const p = place(i), q = place(i + 1), c = cnt[e < 1 ? i : i + 1]; rooms(c, 100 - c); p.forEach((z, k) => person(mix(z, q[k], e))); } });
        const first = { say: `${fair ? '把全部的人當成 100 個小點。' : '人數要是正的，這裡改成 100 個人都從第一格出發。'}現在第一格 ${cnt[0]} 個，第二格 ${100 - cnt[0]} 個。`, draw() { rooms(cnt[0], 100 - cnt[0]); crowd(cnt[0], 100 - cnt[0]); } };
        if (m.still) return { R, bare: true, steps: [first, { say: '這張表說每個人都留在原地，所以人數一直不變。', draw() { first.draw(); } }] };
        const l = Math.abs(num(m.l2)), end = l === 1 ? 4 : 40, last = l === 1 ? null : { say: l ** 40 < 0.004 ? `搬到第 40 次。還是有人在搬，但搬走和搬來的一樣多，人數停在 ${cnt[40]} 和 ${100 - cnt[40]}。從哪裡開始都會停在這裡。` : `搬到第 40 次是 ${cnt[40]} 和 ${100 - cnt[40]}。每次都靠近一點，但是很慢。`, m: 5, draw(e) { const s = 3 + e * 37, i = Math.min(39, Math.floor(s)), p = place(i), q = place(i + 1), c = cnt[e === 1 ? 40 : i]; rooms(c, 100 - c); p.forEach((z, k) => person(mix(z, q[k], e === 1 ? 1 : s - i))); K.txt(`第 ${e === 1 ? 40 : i} 次`, [0, -8.7]); } };
        return { R, bare: true, steps: [first, day(0), day(1), day(2), last || { say: '兩格的人每次全部對調，永遠不會停。', m: 2.6, draw: day(3).draw }] };
      },

      ...root.LabShow3(K, { N, NM, sum, sc, sub, mix, len, dot, unit, cross, app, mixM, most, clamp, part, I3, O3, sub1, cn, say, vec, BALL, times, axisLine, span, corner }),
    };
    return Object.fromEntries(Object.entries(SHOW).map(([id, f]) => [id, (...a) => { const s = f.apply(SHOW, a); s.steps.forEach(p => { p.say = tidy(p.say); }); return s; }]));
  };
})(this);
