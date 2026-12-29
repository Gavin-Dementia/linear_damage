// 立體的動畫：消去、LU、行空間、零空間、四個子空間、冪法、正定
(function (root) {
  'use strict';
  const { num, val, dec, show, isZero, mm, eye } = LM;
  root.LabShow3 = (K, { N, NM, sum, sc, sub, mix, len, dot, unit, cross, app, mixM, most, clamp, part, I3, O3, sub1, cn, say, vec, BALL, axisLine, span }) => {
    const box = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], sides = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]];
    const plus = x => x.n < 0n ? '加上' : '減掉', pos = x => x.n < 0n ? LM.sub(LM.ZERO, x) : x, lattice = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) if (i || j || k) lattice.push([i, j, k]);
    return {
      /* ---------- 消去：平板轉動，答案不動 ---------- */
      elim({ e }, v, x, R) {
        const M = e.steps.map(s => s.M.map(N)), n = e.steps.length - 1, ans = e.x && N(e.x), slab = (row, i, a = 1) => len(row.slice(0, 3)) && K.sheet(row, { a: [0.3, 0.3, 0.26][i] * a, line: 0.9 * a, ang: [-0.8, 0.8, 0][i], gap: [9, 10, 8][i], label: `${i + 1}`, name: 'slab' });
        const point = () => { if (e.result === 'one') K.dot(ans, '答案', { r: 7 }); }, all = m => m.forEach((r, i) => slab(r, i));
        const line = () => { if (e.result !== 'many') return; const free = LM.space(LabMath.rows(v.A, 3)).nullspace.map(N); if (free.length === 1) { const d = unit(free[0]); K.seg(sum(ans, sc(d, -2 * R)), sum(ans, sc(d, 2 * R)), { w: 5, clip: true, name: 'answers' }); } };
        const steps = [{ say: '每條方程式是一塊平板，平板上的每一點都符合那條方程式。' + (e.result === 'one' ? '三塊平板碰在一起的那一點，就是答案。' : '要找三塊平板都碰到的地方。'), draw(t) { M[0].forEach((r, i) => slab(r, i, part(t, i * 0.3, i * 0.3 + 0.4))); if (t === 1) point(); } }];
        for (let i = 1; i < n; i++) {
          const s = e.steps[i];
          if (s.kind === 'swap') { steps.push({ say: `第 ${s.a + 1} 條和第 ${s.b + 1} 條對調順序。只是換編號，平板沒有動。`, draw(t) { all(M[t < 0.5 ? i - 1 : i]); point(); } }); continue; }
          const to = M[i][s.target], gone = !len(to.slice(0, 3)), k = s.target;
          steps.push({ say: `第 ${k + 1} 條${plus(s.factor)}第 ${s.from + 1} 條的 ${show(pos(s.factor))} 倍。` + (gone ? (to[3] ? `左邊全部消掉，剩下「0 = ${show(s.M[k][3])}」，不可能成立。這塊平板不見了。` : '整條變成「0 = 0」，沒有說任何事。這塊平板不見了。') : `第 ${k + 1} 塊平板轉了一個角度${e.result === 'one' ? '，但答案那一點沒有動' : ''}。`), m: 3,
            draw(t) { M[i].forEach((r, j) => j !== k && slab(r, j)); if (gone) slab(M[i - 1][k], k, 1 - t); else slab(mix(M[i - 1][k], to, t), k); point(); } });
        }
        // 無解：每兩塊平板碰出一條線。這些線互相平行，碰不到一起
        const seams = e.result !== 'none' ? [] : [[0, 1], [1, 2], [0, 2]].flatMap(([i, j]) => { const [p, q] = [M[0][i], M[0][j]].map(r => sc(r, 1 / (len(r.slice(0, 3)) || 1))), a = p.slice(0, 3), b = q.slice(0, 3), c = cross(a, b), L = dot(c, c); return L < 1e-9 ? [] : [{ o: sc(sum(sc(cross(b, c), p[3]), sc(cross(c, a), q[3])), 1 / L), d: unit(c) }]; });
        const seen = seams.length > 1 && seams.every(s => most(s.o) < 4 * R), wide = seen ? Math.max(R, 1.3 * most(seams.map(s => s.o))) : R;
        const dims = 3 - e.rank;
        steps.push({ say: e.result === 'one' ? `現在最後一條只剩一個未知數，馬上算得出來。再往上一條一條代回去，答案是 ${vec(e.x)}。` : e.result === 'none' ? seen ? `回頭看原來的三塊平板。每兩塊碰在一起的地方是一條粗線，這 ${seams.length} 條線互相平行，碰不到一起。沒有一點是三塊都碰到的，所以沒有答案。` : '回頭看原來的三塊平板：沒有一點是三塊都碰到的，所以沒有答案。' : dims === 1 ? '剩下兩塊平板，碰在一起的地方是一條線。線上每一點都是答案。' : dims === 2 ? '只剩一塊平板，上面每一點都是答案。' : '三條都是「0 = 0」，空間裡每一點都是答案。', draw() { all(M[e.result === 'none' ? 0 : n]); point(); line(); if (seen) seams.forEach(s => K.seg(sum(s.o, sc(s.d, -4 * wide)), sum(s.o, sc(s.d, 4 * wide)), { w: 5, clip: true, name: 'seam' })); }, zoom: wide });
        const free = LM.space(LabMath.rows(v.A, 3)).nullspace.map(N);
        return { R, steps, box: true, along: e.result !== 'one' && dims < 3 ? free[0] : null, off: 0.7, faces: M.flat().map(r => r.slice(0, 3)) };
      },

      /* ---------- LU：把盒子一步步推回去，記下推了多少 ---------- */
      lu({ A, f }) {
        const PA = NM(mm(f.P, A)), L = NM(f.L), U = NM(f.U), flat = isZero(f.det), swap = f.log.some(s => s.swap), vol = say(f.det.n < 0n ? LM.sub(LM.ZERO, f.det) : f.det), rank = LM.four(A).rank;
        // 照 L 記的倍數，對 PA 做一次消去。路上每個盒子的體積都一樣
        const path = [PA]; const moves = []; for (let j = 0; j < 3; j++) for (let i = j + 1; i < 3; i++) if (!isZero(f.L[i][j])) { const M = path.at(-1).map(r => r.slice()); M[i] = M[i].map((z, k) => z - L[i][j] * M[j][k]); path.push(M); moves.push([i, j, f.L[i][j]]); }
        path[path.length - 1] = U;
        const all = [I3, ...path].flatMap(M => box.map(p => app(M, p))), lo = [0, 1, 2].map(i => Math.min(...all.map(p => p[i]))), hi = [0, 1, 2].map(i => Math.max(...all.map(p => p[i]))), mid = lo.map((x, i) => (x + hi[i]) / 2), R = 0.95 * Math.max(...hi.map((x, i) => x - mid[i])), body = M => { sides.forEach((s, i) => K.poly(s.map(k => app(M, box[k])), { a: i % 2 ? 0.1 : 0.2, w: 1.8, ang: [-0.8, 0, 0.8][i >> 1], gap: 11, name: 'side' })); }, notes = k => moves.slice(0, k).map(m => show(m[2]));
        const ax = 'xyz', steps = [{ say: `矩陣把體積 1 的方塊變成一個斜的盒子${flat ? `，而且壓扁成${['一點', '一條線', '一片'][rank]}` : ''}。${swap ? '（先把兩列對調，不然第一步沒有東西可以用。）' : ''}`, m: 3, draw(e) { body(mixM(I3, PA, e)); } }];
        moves.forEach(([i, j, m], k) => steps.push({ say: `把盒子推正一點：每一點的 ${ax[i]} ${plus(m)} ${show(pos(m))} 倍的 ${ax[j]}。像推一疊紙，體積不變。${m.n < 0n ? `加上的記成負的，記下 ${show(m)}` : `把 ${show(m)} 記下來`}。`, m: 2.8, draw(e) { body(mixM(path[k], path[k + 1], e)); const n = e === 1 ? k + 1 : k; if (n) K.note(`記下：${notes(n).join('、')}`); } }));
        steps.push({ say: `${moves.length ? '推完了。' : '這個盒子不用推。'}剩下的盒子叫 U，體積直接看對角線三個數相乘${f.det.n < 0n || swap ? '（不看正負）' : ''}：${say(f.U[0][0])}、${say(f.U[1][1])}、${say(f.U[2][2])}。${flat ? '有一個是 0，所以體積是 0。' : `體積是 ${vol}。`}`, draw() { body(U); K.note(moves.length ? `記下：${notes(9).join('、')}` : ''); } });
        steps.push({ say: moves.length ? `記下的數排成 L。照著它推回去，又得到原來的盒子。所以${swap ? '對調過的 ' : ' '}A 就是「先做 U，再做 L」。` : 'L 什麼都不用做，A 本身就是 U。', m: 3, draw(e) { body(NM(mm(mixM(I3, L, e), U))); } });
        const edge = M => [0, 1, 2].map(j => M.map(r => r[j])); return { R, steps, mid, look: edge(PA), faces: [[0, 1], [1, 2], [0, 2]].map(([i, j]) => cross(...[i, j].map(k => edge(U)[k]))) };
      },

      /* ---------- 行空間：箭頭伸縮、相加，走得到哪裡 ---------- */
      space({ a, b, s, e }) {
        const R = 1.05 * most(a, b) || 1, piv = s.pivotCols, arrows = (n, w = 2.6) => a.forEach((p, i) => K.arr(p, 'a' + sub1(i), { w: i < n ? w : 1.6, a: i < n ? 1 : 0.35 })), steps = [{ say: 'A 的三個直行，畫成三支箭頭。', draw(t) { a.forEach((p, i) => K.arr(sc(p, part(t, i * 0.25, i * 0.25 + 0.5)), t === 1 ? 'a' + sub1(i) : '', { w: 2.8 })); } }], place = ['', '一條線', '一個平面', '整個空間'];
        a.forEach((p, j) => {
          const had = piv.filter(i => i < j).map(i => a[i]), now = piv.includes(j) ? [...had, p] : had, d = now.length, zero = !len(p);
          // 一個點沿著現有的方向走來走去，走過的地方就是範圍
          const walk = t => now.reduce((q, u, i) => sum(q, sc(u, 0.8 * R / (most(u) * d) * Math.sin(t * Math.PI * 2 * (i + 1) + i))), O3);
          steps.push({ say: zero ? `a${sub1(j)} 是 0，加進來也走不動。` : piv.includes(j) ? (d === 1 ? `只用 a${sub1(j)}，可以拉長、縮短、反過來。走得到的地方是一條線。` : `再加上 a${sub1(j)}，${cn[d] === '二' ? '兩' : cn[d]}種步伐混著走。走得到的地方變成${place[d]}。`) : `再加上 a${sub1(j)}。但它本來就在${['原點', '那條線上', '那個平面上', '範圍裡'][had.length]}，沒有帶來新的地方。`, m: 4,
            draw(t) { if (had.length && d > had.length) span(had, had.length === 3 ? 1 : 0.7); span(now, d > had.length ? t : 1); arrows(j + 1); if (d && !zero) K.dot(walk(t), '', { r: 6, name: 'walk' }); } });
        });
        const base = piv.map(i => a[i]);
        if (e.result === 'none') steps.push({ say: `b 在外面。不管三支箭頭怎麼伸縮、怎麼接，都走不到 b。所以 Ax = b 無解。`, draw(t) { span(base, 1); arrows(3, 1.8); K.arr(sc(b, t), 'b', { w: 4.6, dash: [9, 6] }); if (t === 1) K.cross(b); } });
        else {
          const c = N(e.x), pts = [O3]; c.forEach((k, i) => pts.push(sum(pts[i], sc(a[i], k)))); const far = 1.2 * most(pts);
          steps.push({ say: len(b) ? `b 在範圍裡。三支箭頭各拿 ${e.x.map(show).join('、')} 份，頭尾接起來，剛好走到 b。這三個數就是 x。` : 'b 是 0，三支箭頭都拿 0 份，留在原點就好。', m: 4, zoom: Math.max(R, far), draw(t) { span(base, piv.length === 3 ? 0.6 : 1); K.arr(b, 'b', { w: 2, dash: [9, 6] }); pts.slice(1).forEach((q, i) => { const g = part(t, 0.2 + i * 0.26, 0.46 + i * 0.26); if (g > 0 && len(sub(q, pts[i]))) K.arr(mix(pts[i], q, g), '', { w: 4, from: pts[i], name: 'chain' }); }); } });
        }
        steps.push({ say: `走得到的地方合起來叫行空間，這裡是${place[piv.length] || '原點一個點'}。${piv.length === 3 ? '任何 b 都走得到。' : 'b 要在裡面，才有解。'}`, draw() { span(base, 1); arrows(3); if (len(b)) K.arr(b, 'b', { w: 3.4, dash: [9, 6] }); } });
        return { R, steps, look: [...a, b], faces: base.length === 2 ? [cross(unit(base[0]), unit(base[1]))] : [] };
      },

      /* ---------- 零空間：哪些點掉到原點 ---------- */
      null({ A, f, x, y }) {
        const M = NM(A), nul = f.nul.map(N), n = nul.length, R = 1.35 * Math.max(1, most(N(x)), ...nul.map(s => most(sum(N(x), s)))) || 1, g = R * 0.62;
        const grid = lattice.map(p => sc(p, g)), on = n === 1 ? [-2, -1, 1, 2].map(k => sc(nul[0], k * g / 2 / most(nul[0]) * 1.3)) : n === 2 ? [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => sum(sc(nul[0], i * g * 0.8 / most(nul[0])), sc(nul[1], j * g * 0.8 / most(nul[1]))))).filter(p => len(p) > 1e-9) : n === 3 ? grid : [];
        const isOn = p => n === 3 || (len(p) > 0 && f.R.slice(0, f.rank).every(r => Math.abs(dot(N(r), p)) < 1e-9 * len(p) * (most(N(r)) || 1))), rest = n === 3 ? [] : grid.filter(p => !isOn(p)), px = N(x), py = N(y);
        // 結果太大就整個縮小，比例不變
        const big = most(rest.map(p => app(M, p)), py), k = big > R ? R / big : 1, S = M.map(r => sc(r, k)), small = k < 1 ? '（結果太大，畫面整個縮小了。）' : '', place = ['', '一條線', '一個平面', '整個空間'][n];
        const cloud = (e, a = 1) => { rest.forEach(p => K.dot(mix(p, app(S, p), e), '', { r: 3.4, full: false, a, name: 'rest' })); on.forEach(p => K.dot(mix(p, app(S, p), e), '', { r: 5, name: 'null' })); };
        const steps = [{ say: n ? '空間裡放一些點。塗黑的這幾個是特別挑的，等一下看它們去哪裡。' : '空間裡放一些點，中間那個是原點。', draw() { cloud(0); K.dot(O3, '', { r: 4 }); } },
          { say: n === 3 ? '這個矩陣全部是 0，每個點都掉到原點。' : n ? `矩陣把每個點搬到新的位置。塗黑的點全部掉到原點。${small}` : `矩陣把每個點搬到新的位置。沒有別的點掉到原點，只有原點自己留在那裡。${small}`, m: 3.4, draw(e) { cloud(e); K.dot(O3, '', { r: 4 }); } }];
        if (n) steps.push({ say: `倒回去看。掉到原點的點，本來排成${place}。這${n === 1 ? '條線' : n === 2 ? '個平面' : '裡'}就是零空間。`, m: 3, draw(e) { if (n < 3) span(nul, e); cloud(1 - e, 0.6); K.dot(O3, '', { r: 4 }); } });
        if (n && len(px)) {
          const row = [-1, 0, 1].map(j => sum(px, sc(nul[0], j)));
          steps.push({ say: `再看你填的 x。沿著${n === 1 ? '這條線' : '零空間'}的方向，往前往後各走一步，三個點都被搬到同一個地方。所以只看結果，猜不出原來是哪一個。`, m: 3.6, draw(e) { if (n < 3) span(nul, 0.5); K.seg(mix(row[0], app(S, row[0]), e), mix(row[2], app(S, row[2]), e), { w: 1.4, a: 0.7, dash: [4, 5] }); row.forEach((p, i) => K.dot(mix(p, app(S, p), e), e === 1 ? (i === 1 ? 'Ax' : '') : ['x−s₁', 'x', 'x+s₁'][i], { r: 6, full: i === 1, name: 'same' })); K.dot(O3, '', { r: 3 }); } });
        } else if (!n) steps.push({ say: '每個點都去了不同的地方，沒有兩個疊在一起。所以看到結果，就能倒推回原來的點。', m: 3, draw(e) { cloud(1 - e); K.dot(O3, '', { r: 4 }); } });
        const rows = f.row.map(N); return { R, steps, look: [...nul.slice(0, 1), ...(n ? [px, py] : []), ...f.col.map(N).slice(0, 1)], faces: n === 2 ? rows : [] };
      },

      /* ---------- 四個子空間：左邊輸入，右邊輸出 ---------- */
      four({ A, f }) {
        const M = NM(A), k = f.rank, row = f.row.map(N), nul = f.nul.map(N), cs = f.col.map(N), left = f.left.map(N), place = ['只有原點', '一條線', '一個平面', '整個空間'], R = 1;
        const mesh = b => { const u = b.map(p => sc(p, 0.72 / most(p))), g = [-1, -0.5, 0, 0.5, 1]; return u.length === 1 ? g.map(i => sc(u[0], i)) : u.length === 2 ? g.flatMap(i => g.map(j => sc(sum(sc(u[0], i), sc(u[1], j)), 0.75))) : u.length === 3 ? lattice.map(p => sc(p, 0.65)) : [O3]; };
        const pr = mesh(row), pn = mesh(nul), top = most(pr.map(p => app(M, p))) || 1, S = M.map(r => sc(r, 0.8 / top));
        const rooms = (a, b) => { K.room(0, () => { K.cube(); a?.(); K.txt('輸入', [0, 0, 1.4]); }); K.room(1, () => { K.cube(); b?.(); K.txt('輸出', [0, 0, 1.4]); }); }, fly = (pts, e, o) => pts.forEach(p => K.fly(p, app(S, p), e, o)), hatch = { gap: 7 };
        return { R, bare: true, look: [nul, row, cs, left].filter(b => b.length === 1).flat(), faces: [[nul, row], [row, nul], [cs, left], [left, cs]].filter(b => b[0].length === 2).flatMap(b => b[1]), steps: [
          { say: '左邊是放進去的點，右邊是矩陣算出來的點。看左邊的點會被送到右邊哪裡。', draw(e) { rooms(); fly(lattice.map(p => sc(p, 0.65)), e, { r: 3, full: false, name: 'any' }); } },
          { say: nul.length ? `左邊這${['', '條線', '個平面', '裡'][nul.length]}上的點，全部被送到右邊的原點，等於被丟掉。這叫零空間。` : '左邊沒有東西被丟掉，只有原點送到原點。零空間只有原點。', m: 3, draw(e) { rooms(() => nul.length < 3 && nul.length && span(nul, 1, hatch), () => K.dot(O3, '', { r: 5 })); fly(pn, e, { r: 3.6, name: 'nul' }); } },
          { say: k === 3 ? '左邊整個空間都有用，所以列空間就是整個空間。每個點都送到不同的地方。' : k ? `左邊跟零空間垂直的是${place[k]}，叫列空間。這裡的點送過去，每個都到不同的地方。` : '這個矩陣全部是 0，沒有別的方向了。列空間只有原點。', m: 3, draw(e) { rooms(() => { if (nul.length === 1) span(nul, 0.6, { w: 1.6 }); if (k && k < 3) span(row, 1, hatch); }); fly(pr, e, { r: 3.6, name: 'row' }); } },
          { say: `它們在右邊鋪成${place[k]}，叫行空間。${k === 3 ? '右邊每個地方都到得了。' : '右邊到得了的地方就只有這裡。'}`, draw(e) { rooms(() => k && k < 3 && span(row, 0.7, hatch), () => k && k < 3 && span(cs, e, hatch)); fly(pr, 1, { r: 3.6, name: 'col' }); } },
          { say: left.length ? `右邊跟行空間垂直的${left.length === 3 ? '是整個空間' : `是${place[left.length]}`}，叫左零空間。${k ? '除了原點，' : '除了原點，'}沒有點會送到這裡。` : '右邊每個地方都到得了，左零空間只有原點。', draw(e) { rooms(null, () => { if (k && k < 3) span(cs, 0.6, hatch); if (left.length && left.length < 3) span(left, e, { ...hatch, ang: 0.8, dash: left.length === 1 ? [8, 5] : [] }); }); fly(pr, 1, { r: 3, name: 'col' }); } },
          { say: `左右兩邊有用的部分一樣大，都是 ${k} 維。這個數叫秩。`, draw() { rooms(() => { if (k && k < 3) span(row, 1, hatch); }, () => { if (k && k < 3) span(cs, 1, hatch); }); pr.forEach(p => { K.fly(p, O3, 0, { r: 3, name: 'in' }); K.fly(p, app(S, p), 1, { r: 3, name: 'col' }); }); } },
        ] };
      },

      /* ---------- 冪法：一群箭頭靠向同一條線 ---------- */
      power({ A, ev, w }) {
        const M = LabMath.rows(A, 3), s = most(A) || 1, dirs = BALL(44), far = w.kind === 'ok' ? clamp(2 * LabUse.until(w.ratio), 6, 90) : w.kind === 'complex' || w.kind === 'tie' ? 8 : 30, path = [dirs];
        for (let i = 0; i < far; i++) path.push(path[i].map(p => { const q = sc(app(M, p), 1 / s), L = len(q); return L > 1e-9 ? sc(q, 1 / L) : O3; }));
        const pts = t => { const i = Math.min(far - 1, Math.floor(t)), e = t - i; return path[i].map((p, j) => { const q = path[i + 1][j], m = mix(p, q, e), L = len(m); return len(q) ? (L > 1e-6 ? sc(m, 1 / L) : q) : m; }); }, fan = (t, a = 1) => pts(t).forEach(p => len(p) && K.arr(p, '', { w: 1.6, a, name: 'dir' }));
        const v = w.kind === 'ok' ? LabUse.axis(A, ev[0].re) : null, close = v && Math.max(...path[far].filter(len).map(p => 1 - Math.abs(dot(p, v)))) < 0.02;
        const steps = [{ say: '很多箭頭從中心出發，朝向每個方向。只看方向，所以每支都畫成一樣長。', draw(e) { path[0].forEach(p => K.arr(sc(p, Math.max(0.05, e)), '', { w: 1.6 })); } }];
        for (let i = 0; i < 3; i++) steps.push({ say: i ? `第 ${i + 1} 次。${w.kind === 'ok' ? '又靠近一點。' : w.kind === 'zero' ? '' : '繼續變。'}` : `乘一次矩陣，每支箭頭都轉到新的方向。${w.kind === 'ok' && w.ratio < 0.8 ? '整群往同一條線靠。' : ''}`, m: 2.4, draw: e => fan(i + e) });
        const end = { zero: '再乘下去，每一支都縮成 0，什麼都不剩。', complex: '再乘幾次，還是一直轉，不會停在一條線上。', tie: '再乘幾次，箭頭一直在幾個方向之間跳，不會停在一條線上。', repeat: `乘到第 ${far} 次。最大的倍數出現兩次以上，可能靠得很慢，也可能停在不同的方向。` }[w.kind]
          || (close ? `乘到第 ${far} 次，全部擠在同一條線上。這條線就是主要的特徵向量，不管從哪個方向出發都會到這裡。` : `乘到第 ${far} 次，還在慢慢靠近這條線。這個矩陣要乘很多次才會到。`);
        steps.push({ say: end, m: 5, draw(e) { if (v) axisLine(v, { a: e, w: 2.4 }); fan(3 + e * (far - 3)); K.note(`第 ${Math.round(3 + e * (far - 3))} 次`); } });
        return { R: 1.1, steps, look: v ? [v] : [] };
      },

      /* ---------- 正定：放一顆球，看它往哪裡滾 ---------- */
      pd({ a, b, c, d, D, max }) {
        const [p, q, r] = N([a, b, c]).map(x => x / max), h = (x, y) => (p * x * x + 2 * q * x * y + r * y * y) * 0.95, at = ([x, y]) => [x, y, h(x, y)], es = D.values.map((l, i) => ({ l: val(l) / max, v: unit(N(D.vectors[i])) })).sort((m, n) => m.l - n.l), kind = d.kind, n = 7;
        const net = (g = 1) => { const P = (i, j) => { const s = i / n, t = Math.PI * 2 * j / 24, z = at([s * Math.cos(t), s * Math.sin(t)]); return [z[0], z[1], z[2] * g]; }; for (let i = 1; i <= n; i++) K.path([...Array(25)].map((_, j) => P(i, j)), { w: i === n ? 2.4 : 1.1, a: i === n ? 1 : 0.45, name: 'net' }); for (let j = 0; j < 24; j += 2) K.path([...Array(n + 1)].map((_, i) => P(i, j)), { w: 1.1, a: 0.4, name: 'net' }); };
        // 沿兩個特徵方向各走各的：往上彎的方向擺動後停在中間，往下彎的方向越走越遠，平的方向不動
        const s0 = es.map(z => z.l > 1e-12 ? 0.6 : z.l < -1e-12 ? 0.07 : 0.45), pos = e => {
          const k = es.map((z, i) => z.l > 1e-12 ? s0[i] * (1 - e) ** 2 * Math.cos(e * 9 * Math.sqrt(z.l)) : z.l < -1e-12 ? s0[i] * Math.exp(e * 3 * Math.sqrt(z.l / es[0].l)) : s0[i]), g = Math.hypot(...k); return sum(sc(es[0].v, k[0]), sc(es[1].v, k[1])).map(x => g > 1 ? x / g : x);
        };
        const ball = z => K.dot([z[0], z[1], z[2] + 0.04], '', { r: 8, name: 'ball' }), trail = e => K.path([...Array(41)].map((_, i) => at(pos(e * i / 40))), { w: 2, a: 0.8, dash: [3, 4], name: 'trail' });
        const shape = { pos: '像一個碗。', neg: '像倒過來的碗。', mixed: '像馬鞍，有的方向往上彎，有的方向往下彎。', semipos: '像一條山谷，有一個方向是平的。', semineg: '像一條山脊，有一個方向是平的。', zero: '是平的，哪裡都一樣高。' }[kind];
        const roll = { pos: '球滾到碗底，停在正中間。放在哪裡都會滾回這裡。', neg: '球一離開正中間，就一路滾下去，不會回來。', mixed: '球先滾向中間，再從往下彎的那一邊滑出去，停不住。', semipos: '球滾到谷底就停了。沿著山谷的方向，停在哪裡都可以。', semineg: '球從山脊旁邊滾下去，不會回來。', zero: '球放在哪裡就停在哪裡。' }[kind];
        const end = { pos: '中間是唯一的最低點。這種矩陣叫正定。', neg: '中間是唯一的最高點。這種矩陣叫負定。', mixed: '中間不是最低點，也不是最高點。這種矩陣叫不定。', semipos: '整條谷底都一樣低，最低點不只一個。這種矩陣叫半正定。', semineg: '整條山脊都一樣高，最高點不只一個。這種矩陣叫半負定。', zero: '全部都是 0，沒有高低。' }[kind];
        return { R: 1, mid: [0, 0, { pos: 0.4, semipos: 0.4, neg: -0.4, semineg: -0.4 }[kind] || 0], steps: [{ say: `矩陣決定每個位置有多高，連起來變成一個曲面。這一個${shape}`, m: 2.6, draw(e) { net(e); } }, { say: kind === 'neg' || kind === 'semineg' || kind === 'mixed' ? '放一顆球，稍微偏離中間。' : '在旁邊放一顆球。', draw(e) { net(); const z = at(pos(0)); ball([z[0], z[1], z[2] + (1 - e) * 0.25]); } }, { say: roll, m: 5, draw(e) { net(); trail(e); ball(at(pos(e))); } }, { say: end, draw() { net(); if (kind === 'semipos' || kind === 'semineg') { const f = es.find(z => Math.abs(z.l) < 1e-12).v; K.seg(at(sc(f, -1)), at(f), { w: 4, name: 'flat' }); } else if (kind !== 'zero') K.dot(O3, '', { r: 7, name: 'mid' }); } }] };
      },
    };
  };
})(this);
