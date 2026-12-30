// 矩陣對決的畫面和操作。規則在 duel.js，把手能停在哪在 duel-hand.js，這裡管畫圖和手勢
(function (root) {
  'use strict';
  const { Duel, Lesson, CARDS, AXIS, CAP, POWER, PRESS, SIDES, TAME, MISS, HEAL, SWEEP, PRACTICE, RAGE, FURY, ALLY, len, lens, reach, dir } = DL, { C, sk, ring, hatch, pen, tint } = Pencil, { dec } = LM;
  const $ = id => document.getElementById(id), cv = $('d-cv'), cx = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)'), wide = matchMedia('(min-width: 761px)');
  let host = null, g = null, pick = -1, step = null, note = '', w = 0, h = 0, boil = 0, dirty = true, R = 2.4, busy = 0;
  // drag：手上正在拖的東西。sides：先壓著的方向。eye：正在找特徵向量的箭頭。film：排隊播的動畫
  let hot = -1, camTo = false, drag = null, sides = [], eye = null, film = [], shotAt = null, show = { M: DL.I, B: DL.I };
  const cam = { yaw: 0.6, tilt: 0.4 }; let V = LA.view(cam.yaw, cam.tilt);
  const mat = M => [0, 1, 2].map(i => M.slice(i * 3, i * 3 + 3)), n2 = v => v && Math.abs(v) < 0.005 ? '≈0' : dec(v, 2), vec = v => `(${v.map(n2).join(',\u00a0')})`;
  const mini = M => `<span class="m mini">${M.map(v => `<span>${n2(v)}</span>`).join('')}</span>`, other = on => on === 'M' ? 'B' : 'M', lesson = () => g instanceof Lesson;
  // 方向的名字：x、y、z，或寫成向量
  const called = u => { const i = DL.AXES.findIndex(a => SK.angle(a, dir(u)) < 0.5); return i < 0 ? vec(u) : AXIS[i]; };
  const wide_ = M => Math.max(...DL.GRID.map(u => reach(M, u)));
  const mixV = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), playing = () => g?.state === 'play' && !busy;

  /* ---------- 位置 ---------- */
  // 直的畫面，BOSS 在右上，你在左下。橫的畫面左右並排
  const home = on => w > h * 1.45 ? { x: w * (on === 'M' ? 0.26 : 0.74), y: h * 0.52 } : { x: w * (on === 'M' ? 0.29 : 0.7), y: h * (on === 'M' ? 0.7 : 0.34) };
  const zoom = () => (w > h * 1.45 ? Math.min(w / 2, h) * 0.4 : Math.min(w * 0.6, h * 0.56) * 0.42) / R;
  const flatV = v => [V[0] * v[0] + V[1] * v[1] + V[2] * v[2], -(V[3] * v[0] + V[4] * v[1] + V[5] * v[2])];
  const at = (on, v, k = zoom()) => { const o = home(on), p = flatV(v); return [o.x + p[0] * k, o.y + p[1] * k]; };
  // 某個空間方向在畫面上往哪邊。正對著鏡頭的時候往下，才拖得動
  const toward = v => { const p = flatV(v), n = Math.hypot(...p); return n < 0.12 * SK.len(v) ? [0, 1] : [p[0] / n, p[1] / n]; };
  const axis = (i, s = 1) => [0, 1, 2].map(j => j === i ? s : 0), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // u 和 −u 是同一個方向。挑畫面上朝著對面的那一邊
  const facing = (on, u) => { const a = home(on), b = home(other(on)), p = flatV(u); return p[0] * (b.x - a.x) + p[1] * (b.y - a.y) < 0 ? u.map(x => -x) : u; };
  const mark = (on, i, L = lens(show[on])[i]) => { const d = toward(axis(i)), e = at(on, axis(i, L)), o = home(on), r = Math.max(R * zoom() * Math.hypot(...flatV(axis(i))) * 0.95, far(e, [o.x, o.y]) + 18, 46); return [o.x + d[0] * r, o.y + d[1] * r]; };
  // 零空間的記號放在線的反方向，才不會跟 x、y、z 的字疊在一起
  const holes = () => g.whyNot('hide') ? [] : SK.nul(g.B).slice(0, 1).map(v => { const o = home('B'), d = toward(v), r = R * zoom() * 1.05; return [o.x - d[0] * r, o.y - d[1] * r]; });

  // 把手畫在哪、往哪個方向拖
  function place(list) {
    const k = zoom(), out = list.map(H => {
      const o = home(H.on), L = lens(H.base), i = H.i, j = (i + 1) % 3; let p, d;
      if (H.kind === 'tip') { d = toward(axis(i)); const e = at(H.on, axis(i, L[i])), r = Math.max(far(e, [o.x, o.y]) + 20, 38); p = [o.x + d[0] * r, o.y + d[1] * r]; }
      else if (H.kind === 'push') { const q = toward(axis(j, -1)), e = at(H.on, axis(j, -L[j])), r = Math.max(far(e, [o.x, o.y]) + 16, 42); p = [o.x + q[0] * r, o.y + q[1] * r]; d = toward(axis(i, -1)); }
      else if (H.kind === 'turn') { const a = i === 2 ? 0 : 1, b = a + 1, r = Math.max(L[a], L[b], R * 0.5) * 0.8, c = [0, 0, 0], t = [0, 0, 0]; c[a] = c[b] = r; t[a] = -1; t[b] = 1; p = at(H.on, c); d = toward(t); }
      else if (H.kind === 'size') { d = [0.8, 0.6]; const r = Math.max(...L) * k * 0.85 + 20; p = [o.x + d[0] * r, o.y + d[1] * r]; }
      else { d = [-1, 0]; p = [o.x + 30, o.y + R * k + 14]; }
      return { ...H, p, d, o };
    });
    // 太近的推開，中心留給「打」和「拉箭頭」
    for (let n = 0; n < 24; n++) for (const a of out) {
      const push = (q, r) => { const l = far(a.p, q) || 0.01; if (l < r) a.p = [a.p[0] + (a.p[0] - q[0] || 0.5) / l * (r - l) * 0.5, a.p[1] + (a.p[1] - q[1]) / l * (r - l) * 0.5]; };
      push([a.o.x, a.o.y], 40); for (const b of out) if (b !== a) push(b.p, 36);
    }
    for (const a of out) a.p = [Math.max(18, Math.min(w - 18, a.p[0])), Math.max(18, Math.min(h - 18, a.p[1]))];
    return out;
  }
  const hands = () => !playing() || film.length || eye ? [] : place(['M', 'B'].flatMap(on => HD.handles(g, on, on === 'B' ? sides : [], pick)));

  /* ---------- 畫圖 ---------- */
  function text(s, x, y, fs = 16) {
    cx.font = `700 ${fs}px "LXGW WenKai TC", "Kaiti TC", serif`; const half = cx.measureText(s).width / 2 + 4; x = Math.max(half, Math.min(w - half, x)); y = Math.max(fs * 0.7, Math.min(h - fs * 0.7, y));
    cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.globalAlpha = 1; cx.lineWidth = 5; cx.lineJoin = 'round'; cx.strokeStyle = C.paper; cx.strokeText(s, x, y); cx.fillStyle = C.on || C.ink; cx.fillText(s, x, y);
  }
  const stroke = (wd, a, fn, dash = []) => { pen(cx, wd, a); cx.setLineDash(dash); cx.beginPath(); fn(); cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1; };
  const line = (p, q, wd, a = 1, dash) => { if (!dash) stroke(wd + 5, 1, () => { cx.strokeStyle = C.paper; cx.moveTo(...p); cx.lineTo(...q); }); stroke(wd, a, () => { cx.moveTo(...p); cx.lineTo(...q); }, dash); };
  function arrow(p, q, wd = 5) {
    const a = Math.atan2(q[1] - p[1], q[0] - p[0]), body = () => { cx.moveTo(...p); cx.lineTo(...q); if (far(p, q) > 8) for (const s of [-0.5, 0.5]) { cx.moveTo(...q); cx.lineTo(q[0] - 13 * Math.cos(a + s), q[1] - 13 * Math.sin(a + s)); } };
    stroke(wd + 5, 1, () => { cx.strokeStyle = C.paper; body(); }); stroke(wd, 1, body);
  }
  const dot = (p, r, full) => { cx.globalAlpha = 1; cx.beginPath(); cx.arc(p[0], p[1], r, 0, 7); cx.fillStyle = full ? C.ink : C.paper; cx.fill(); stroke(2.2, 1, () => ring(cx, p[0], p[1], r, 3 + boil)); };
  // 格子：邊長 2 的立方體，跟著矩陣一起變形。看得出整個空間被拉、被推、被壓
  function cage(M, on, k) {
    const s = [-1, 0, 1], P = v => at(on, LA.mul(M, ...v), k);
    for (const [a, wd] of [[0.34, 1], [0.8, 1.5]]) stroke(wd, a, () => { for (let i = 0; i < 3; i++) for (const p of s) for (const q of s) { const edge = p && q; if (!!edge !== (wd > 1)) continue; const u = [0, 0, 0], v = [0, 0, 0]; u[i] = -1; v[i] = 1; u[(i + 1) % 3] = v[(i + 1) % 3] = p; u[(i + 2) % 3] = v[(i + 2) % 3] = q; cx.moveTo(...P(u)); cx.lineTo(...P(v)); } });
  }
  // ghost 只畫外框：1 是出牌前的樣子（虛線），2 是對面的外框（點線）
  function egg(M, on, k, ghost) {
    const o = home(on), P = LA.times(V, M), a = P.slice(0, 3), b = P.slice(3, 6), dt = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], aa = dt(a, a), ab = dt(a, b), bb = dt(b, b);
    // 橢球的輪廓：每個方向 t 上最遠的點
    const rim = [...Array(61)].map((_, i) => { const t = i * Math.PI / 30, x = Math.cos(t), y = Math.sin(t), X = aa * x + ab * y, Y = ab * x + bb * y, L = Math.sqrt(Math.max(1e-12, X * x + Y * y)); return [o.x + X / L * k, o.y - Y / L * k]; });
    const path = () => rim.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    if (ghost) return ghost === 2 ? stroke(3, 0.9, path, [0.5, 7]) : stroke(1.6, 0.8, path, [5, 5]);
    cx.save(); cx.beginPath(); path(); cx.fillStyle = C.paper; cx.globalAlpha = 0.82; cx.fill(); cx.globalAlpha = 1; cx.clip(); stroke(1.1, 0.3, () => hatch(cx, o.x, o.y, Math.min(w, Math.sqrt(aa + bb) * k), 9, -0.8, 1)); cx.restore();
    stroke(1, 0.45, () => { for (let j = 0; j < 3; j++) for (let i = 0; i <= 40; i++) { const t = i * Math.PI / 20, p = [0, 0, 0]; p[(j + 1) % 3] = Math.cos(t); p[(j + 2) % 3] = Math.sin(t); cx[i ? 'lineTo' : 'moveTo'](o.x + dt(a, p) * k, o.y - dt(b, p) * k); } });
    stroke(2.2, 1, () => { path(); rim.forEach((p, i) => i % 6 === 0 && cx.moveTo(p[0], p[1])); });
  }
  // 尺：從中心往 u 走 L，在那裡放一片跟 u 垂直的板子。L 是 |Mᵀu| 時，板子剛好貼著橢球（切平面）
  function plate(on, u, L, k, dash) {
    const a = SK.unit(Math.abs(u[2]) < 0.9 ? [u[1], -u[0], 0] : [0, u[2], -u[1]]), b = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]], r = R * 0.3;
    stroke(dash ? 3 : 2.6, 1, () => { for (let i = 0; i <= 32; i++) { const t = i * Math.PI / 16, p = at(on, u.map((x, j) => x * L + (a[j] * Math.cos(t) + b[j] * Math.sin(t)) * r), k); cx[i ? 'lineTo' : 'moveTo'](...p); } }, dash ? [0.5, 6] : []);
  }
  // 把手的樣子：圓點拉長短，有橫線的推斜，彎箭頭轉，菱形整個放大縮小，倒轉箭頭抵消
  function grip(H, p, big) {
    const r = big ? 13 : 11, [x, y] = p, [a, b] = H.d; dot(p, r);
    stroke(2.4, 1, () => {
      const tip = (s, n = 7) => { const X = x + a * n * s, Y = y + b * n * s; cx.moveTo(x, y); cx.lineTo(X, Y); for (const t of [2.5, -2.5]) { const c = Math.cos(t), z = Math.sin(t); cx.moveTo(X, Y); cx.lineTo(X + (a * c - b * z) * 4 * s, Y + (a * z + b * c) * 4 * s); } };
      if (H.kind === 'turn' || H.kind === 'back') { const f = H.kind === 'back' ? -1 : 1; cx.arc(x, y, 5.5, f > 0 ? -2.6 : -0.5, f > 0 ? 1.6 : 3.7 - 9, f < 0); const e = f > 0 ? 1.6 : 3.7 - 9, X = x + Math.cos(e) * 5.5, Y = y + Math.sin(e) * 5.5; cx.moveTo(X, Y); cx.lineTo(X + 5, Y - 3 * f); cx.moveTo(X, Y); cx.lineTo(X + 2, Y + 5 * f); return; }
      if (H.kind === 'push') { cx.moveTo(x - b * 6, y + a * 6); cx.lineTo(x + b * 6, y - a * 6); }
      if (H.stops.some(s => s.d > 0)) tip(1); if (H.stops.some(s => s.d < 0)) tip(-1);
    });
  }
  const live = on => drag?.X && drag.on === on ? drag.X : on === 'B' && sides.length ? DL.flat(g.B, sides) : null;
  function draw() {
    cx.clearRect(0, 0, w, h); const k = zoom(), f = film[0], ft = f ? Math.min(1, f.t) : 0, clear = !f && playing(), grips = clear && !drag ? hands() : [], tags = [];
    for (const on of ['B', 'M']) {
      const M = show[on], L = lens(M), o = home(on), O = [o.x, o.y], gone = on === 'B' && g.how && !f;
      if (gone && g.how !== 'hit') continue;
      cage(M, on, k); egg(M, on, k);
      if (on === 'B' && !eye && !f && g.state === 'play') egg(show.M, 'B', k, 2);
      if (drag?.X && drag.on === on) egg(g[on], on, k, 1);
      for (let i = 0; i < 3; i++) {
        const p = at(on, axis(i, -R), k), q = at(on, axis(i, R), k), e = at(on, axis(i, L[i]), k), m = mark(on, i, L[i]);
        C.on = C.ax[i]; stroke(1.3, 0.6, () => sk(cx, p[0], p[1], q[0], q[1], i * 9 + boil)); stroke(hot === i ? 5.5 : 3.6, 1, () => sk(cx, O[0], O[1], e[0], e[1], i * 7 + boil, 0.7)); cx.fillStyle = C.on; cx.beginPath(); cx.arc(e[0], e[1], 3.5, 0, 7); cx.fill();
        if (!(eye && on === 'B') && drag?.type !== 'hit') { const d = toward(axis(i)); for (let n = 0; n < 5 && [...grips.map(x => x.p), ...tags].some(q => far(q, m) < 27); n++) { m[0] += d[0] * 13; m[1] += d[1] * 13; } if (m[0] > w - 26 && grips.length) m[1] -= 26; tags.push(m); text(`${AXIS[i]} ${n2(L[i])}`, m[0], m[1], hot === i ? 17 : 14); } C.on = null;
      }
      text(on === 'M' ? '你' : 'BOSS', o.x, Math.max(11, o.y - R * k * 1.12 - 8), 15);
    }
    if (f?.draw) f.draw(ft, k);
    if (!clear) return;
    const me = home('M'), foe = home('B'), O = [me.x, me.y], Q = [foe.x, foe.y];
    // BOSS 這回合要打哪裡
    if (!drag && !eye && g.op) {
      if (g.safe) text('打不到', me.x, me.y + 30, 15);
      else { const u = facing('M', dir(g.aim)), a = reach(g.M, u), b = reach(g.B, u), m = at('M', u.map(x => x * Math.max(a, b)), k); stroke(1.8, 0.7, () => { cx.moveTo(...Q); cx.lineTo(...m); }, [3, 7]); line(O, m, 1.6, 0.9, [6, 5]); plate('M', u, a, k); if (b > a) plate('M', u, b, k, true); const c = mixV(Q, m, 0.5); text(`−${g.threat()}`, c[0], c[1], 20); }
    }
    for (const p of drag?.type === 'hit' || !eye && !drag ? holes() : []) { line(Q, p, 2, 0.9, [6, 6]); dot(p, 12); text('0', p[0], p[1], 15); }
    const ok = g.known.filter(x => x.ok);
    ok.forEach(x => { const e = SK.unit(x.v).map(c => c * R); line(at('B', e.map(c => -c), k), at('B', e, k), 1.8, 0.8, [7, 6]); });
    if (eye) return drawEye(k);
    if (drag?.type === 'hit') {
      const slant = Array.isArray(drag.to);
      for (let i = 0; i < 3; i++) if (!lesson() || g.allow('打', i)) { const m = mark('B', i); dot(m, drag.to === i ? 19 : 13, false); tint(C.ax[i], () => text(AXIS[i], m[0], m[1], 15)); }
      if (slant) {
        // 只給看圖：實線的板子貼著 BOSS，點線的板子貼著你的外框，中間差多少就打多少。放手才有數字
        const u = drag.to, a = reach(g.M, u), b = reach(g.B, u), e = at('B', u.map(x => x * (Math.max(a, b) + R * 0.12)), k), z = [1.3, 1.15, 1, 0.85].map(t => at('B', u.map(x => x * R * t), k)).find(q => q[0] > 8 && q[0] < w - 8 && q[1] > 8 && q[1] < h - 8) || e;
        line(Q, e, 1.6, 0.9, [6, 5]); plate('B', u, b, k); plate('B', u, a, k, true); stroke(1.8, 0.6, () => { cx.moveTo(...O); cx.lineTo(...z); }, [3, 7]); arrow(z, e, 4);
        return text(a > b ? '放手打這裡' : '你比較短', (O[0] + Q[0]) / 2, (O[1] + Q[1]) / 2, 19);
      }
      const m = drag.to === 'hide' ? holes()[0] : drag.to != null ? mark('B', drag.to) : drag.p; arrow(O, m, 4);
      return text(drag.to === 'hide' ? '躲進零空間' : drag.to != null ? `打 ${AXIS[drag.to]}　−${g.damage(drag.to)}` : '拖到 BOSS 身上，繞著它找方向', (O[0] + m[0]) / 2, (O[1] + m[1]) / 2 - 16, 19);
    }
    if (drag?.type === 'tame') return pull3(drag.t, k);
    const H = drag?.type === 'hand' ? drag.H : null;
    if (H) {
      const p = [H.p[0] + H.d[0] * drag.d, H.p[1] + H.d[1] * drag.d];
      stroke(1.6, 0.6, () => { const a = H.stops[0].d, b = H.stops[H.stops.length - 1].d; cx.moveTo(H.p[0] + H.d[0] * Math.min(0, a), H.p[1] + H.d[1] * Math.min(0, a)); cx.lineTo(H.p[0] + H.d[0] * Math.max(0, b), H.p[1] + H.d[1] * Math.max(0, b)); });
      for (const s of H.stops) dot([H.p[0] + H.d[0] * s.d, H.p[1] + H.d[1] * s.d], 4, s === drag.stop); grip(H, p, true);
      const lost = drag.stop && H.on === 'B' && ok.filter(x => SK.eigenAt(drag.X, x.v) === null).length;
      return text(drag.stop ? drag.stop.say + (lost ? `，丟掉 ${lost} 個特徵向量` : '') : '拖遠一點', p[0], p[1] < 70 ? p[1] + 44 : p[1] - 44, 19);
    }
    if (drag?.type === 'card') { if (drag.on) text(drag.say, home(drag.on).x, home(drag.on).y - R * k - 26, 19); return; }
    if (drag) return;
    dot(O, 13, true); stroke(2, 1, () => ring(cx, O[0], O[1], 18, 9 + boil)); if (canPull()) { dot(Q, 13, true); stroke(2, 1, () => ring(cx, Q[0], Q[1], 18, 5 + boil)); if (!g.whyNot('tame')) text('往你這邊拉', Q[0], Q[1] + 32, 15); }
    for (const x of grips) grip(x, x.p);
    if (lesson()) hint(k);
  }
  const canPull = () => !g.whyNot('tame') ? !lesson() || g.allow('tame', 0) : g.ready < 3 && !g.whyNot('look') && !sides.length && pick < 0 && (!lesson() || g.allow('look', 0));
  // 沿三個特徵方向拆開
  function pull3(t, k) { const d = mixV([0, 0], [home('M').x - home('B').x, home('M').y - home('B').y], t); g.known.filter(f => f.ok || f.keep).forEach(f => { const p = at('B', [0, 0, 0], k), q = at('B', SK.unit(f.v).map(x => x * f.l), k); arrow([p[0] + d[0], p[1] + d[1]], [q[0] + d[0], q[1] + d[1]]); }); text('拆開收服', home('B').x + d[0], home('B').y + d[1] + 34, 19); }
  const off = v => { const u = LA.mul(g.B, ...v); return SK.len(u) < 1e-6 ? 0 : SK.angle(u, v); };
  function drawEye(k) {
    const v = eye.v, u = LA.mul(g.B, ...v), Q = at('B', [0, 0, 0], k), s = R * 0.92, e = at('B', v.map(x => x * s), k), b = at('B', u, k);
    line(at('B', v.map(x => -x * s), k), e, 1.8, 1, [7, 6]); arrow(Q, e, 2.2); arrow(Q, b, 5); dot(e, 11);
    const a = off(v), o = home('B'); text(`差 ${a.toFixed(1)} 度`, o.x, o.y + R * k + 22, 20);
  }
  // 教學：在圖上示範要拖的路線
  function hint() {
    const t = calm.matches ? 1 : (performance.now() / 1500) % 1, want = g.tip?.want; if (!want) return; let p, q;
    const list = hands(), O = home('M'), Q = home('B');
    if (want[0] === '打') { p = [O.x, O.y]; q = want[1] === 'free' ? at('B', facing('B', g.best.u).map(x => x * R * 0.7)) : mark('B', want[1]); } else if (want[0] === 'hide') { p = [O.x, O.y]; q = holes()[0]; } else if (want[0] === 'look') { p = [Q.x, Q.y]; q = [Q.x + 60, Q.y + 40]; } else if (want[0] === 'tame') { p = [Q.x, Q.y]; q = [O.x, O.y]; }
    else if (list[0]) { const H = list[0], s = want[0] === 'press' ? H.stops[0] : H.stops[H.stops.length - 1]; p = H.p; q = [p[0] + H.d[0] * s.d, p[1] + H.d[1] * s.d]; }
    if (!q) return; stroke(2.4, 0.9, () => { cx.moveTo(...p); cx.lineTo(...q); }, [2, 7]); const m = mixV(p, q, t * t * (3 - 2 * t)); stroke(2.4, 1, () => ring(cx, m[0], m[1], 20, 4 + boil)); dirty = true;
  }

  let last = 0;
  function frame(now) {
    if (!UI.isOpen) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (Lab.isOpen || !w || !g) return;
    const b = calm.matches ? 0 : Math.floor(now / 260) % 3; if (b !== boil) { boil = b; dirty = true; }
    if (film.length) { dirty = true; film[0].t += calm.matches ? 9 : dt / film[0].long; if (film[0].t >= 1) film.shift(); if (!film.length) numbers(); }
    // 橢球慢慢變成新的樣子。拖的時候和播動畫的時候直接照算出來的矩陣畫
    const f = calm.matches ? 1 : 1 - Math.exp(-dt * 10);
    for (const on of ['M', 'B']) {
      const F = film[0], set = F ? F[on] && F[on](Math.min(1, F.t)) : live(on), t = set || g[on];
      if (show[on].some((x, i) => Math.abs(x - t[i]) > 1e-3)) { show[on] = set ? t : show[on].map((x, i) => x + (t[i] - x) * f); dirty = true; }
    }
    if (camTo && !drag) { const a = Math.atan2(Math.sin(0.6 - cam.yaw), Math.cos(0.6 - cam.yaw)), t = 0.4 - cam.tilt; turnView(a * f, t * f); if (Math.abs(a) + Math.abs(t) < 0.01) camTo = false; }
    const want = Math.max(1.7, wide_(g.M), wide_(g.B)) * 1.08;
    if (!drag && !eye && Math.abs(want - R) > 0.005) { R += (want - R) * f; dirty = true; }
    if (dirty) { dirty = false; draw(); }
  }

  /* ---------- 文字和數字 ---------- */
  function sync() {
    if (!g) return;
    const tip = lesson() && g.tip, on = g.state === 'play', want = tip?.want;
    $('d-stage').textContent = lesson() ? `教學：${g.boss.name}` : `第 ${g.stage + 1} / ${g.bosses.length} 場：${g.boss.name}`;
    $('d-hp').textContent = `你 ${g.hp} / ${g.maxHp}`; $('d-foe').textContent = `BOSS ${g.foe} / ${g.boss.hp}`;
    $('d-hpbar').firstChild.style.transform = `scaleX(${g.hp / g.maxHp})`; $('d-foebar').firstChild.style.transform = `scaleX(${g.foe / g.boss.hp})`;
    $('d-say').innerHTML = !on && g.how ? { hit: `${note}血扣光了。`, erase: '三個方向都壓掉了，秩是 0，它消失了。', tame: '沿著三個特徵向量拆開，它過來你這邊。' }[g.how] : !on ? note : tip ? tip.say
      : eye ? `轉到兩支箭頭疊成一條線。兩支可能只是看起來疊著，轉一下圖再決定。這回合還能轉 ${Math.round(g.sweep)} 度。` : sides.length ? `秩 ${g.rank} → ${SK.rank(DL.flat(g.B, sides))}。還能再推一個方向，或是現在就壓下去。` : note || `它要打 ${called(g.aim)}，打完會${g.op.say}。`;
    $('d-ok').hidden = !(tip && !tip.want);
    const sel = pick >= 0 && g.hand[pick];
    $('d-cards').innerHTML = g.hand.map((c, k) => c ? `<button data-k="${k}" aria-pressed="${k === pick}" aria-label="${CARDS[c].name}：${CARDS[c].tip}" title="${CARDS[c].tip}" ${on && g.plays && !tip ? '' : tip && want && want[0] === c ? 'class="want"' : 'disabled'}>${CARDS[c].name}${CARDS[c].C ? mini(CARDS[c].C) : '<span>X → X²</span>'}</button>` : '<div class="none"></div>').join('');
    $('d-left-n').textContent = on ? `還能出 ${g.plays} 次` : '';
    $('d-undo').disabled = !on || !g.undo.length; const free = g.known.filter(f => f.ok).length;
    $('d-rank').textContent = `秩 ${g.rank}`; $('d-eig').textContent = on && g.whyNot('look').startsWith('看不穿') ? '看不穿' : `特徵向量 ${Math.min(3, free)}/3`;
    $('d-team').innerHTML = g.allies.map((a, i) => `<button data-i="${i}" ${on && !g.whyNot('call', i) ? '' : 'disabled'} aria-label="叫${a.name}幫忙，把它的矩陣乘到自己身上">${a.name.replace(' BOSS', '')}</button>`).join('');
    chain(); const go = $('d-go'); go.hidden = !on || !(eye || sides.length || sel);
    if (!go.hidden) go.innerHTML = eye ? `<button data-g="look" class="go">就是它</button><button data-g="shut">收起箭頭</button>` : sides.length ? `<button data-g="press" class="go" ${lesson() && !g.allow('press', sides) ? 'disabled' : ''}>壓下去</button><button data-g="shut">放開</button>`
      : `<button data-g="M">乘自己</button><button data-g="B">乘對手</button><button data-g="shut">取消</button>`;
    numbers(); dirty = true;
  }
  // 要乘的牌照算式排：最先乘的靠著 M，往左越晚乘
  function chain() {
    const on = g.state === 'play', swap = g.tip?.want?.[0] === 'swap';
    $('d-chain').innerHTML = ['M', 'B'].map(o => `<span class="on" data-on="${o}">${on && g.plays && !g.lane(o).length ? `<i>${o === 'M' ? '乘自己' : '乘對手'}</i>` : ''}${g.lane(o).map((x, j) => `<button data-c="${g.chain.indexOf(x)}" ${on && (!lesson() || swap) ? '' : 'disabled'} ${swap && j === 1 ? 'class="want"' : ''} aria-label="第 ${j + 1} 個乘：${x.name}，${x.say}。左右鍵換順序，Delete 拿掉" title="${x.say}"><small>${j + 1}</small>${x.name}</button>`).reverse().join('')}<b>${o}</b></span>`).join('');
  }
  // 旁邊的矩陣。拖的時候也跟著變
  function numbers() {
    if (!$('d-num').open) return;
    const M = live('M') || g.M, B = live('B') || g.B, a = lens(M), b = lens(B), row = i => { const c = g.aim[i] && g.state === 'play' ? ' aim' : ''; const x = ` ax-${AXIS[i]}`; return [0, 1, 2].map(j => `<span class="${(j ? '' : 'l') + c + x}">${n2(M[i * 3 + j])}</span>`).join('') + `<span class="r L${c + x}">${n2(a[i])}</span><span class="mid${x}">${AXIS[i]}</span><span class="l L${x}">${n2(b[i])}</span>` + [0, 1, 2].map(j => `<span class="${(j === 2 ? 'r' : '') + x}">${n2(B[i * 3 + j])}</span>`).join(''); };
    $('d-rows').innerHTML = `<span class="h" style="grid-column:span 3">你的 M</span><span class="h">長度</span><span></span><span class="h">長度</span><span class="h" style="grid-column:span 3">BOSS 的 B</span>` + [0, 1, 2].map(row).join('');
    $('d-math').innerHTML = math().map(e => typeof e === 'string' ? `<p>${e}</p>` : FM.render(e)).join('');
  }
  function math() {
    const out = [], col = v => v.map(x => [x]), long = X => { const l = lens(X).map((L, i) => L > CAP + 1e-9 ? AXIS[i] : '').filter(Boolean); return l.length ? [`${l.join('、')} 超過 ${CAP}，縮到 ${CAP}。每一列的長度最多 ${CAP}。`] : []; };
    if (drag?.C) { const T = drag.base, raw = LA.times(drag.C, T); return [`${drag.say || '拖'}：`, [mat(drag.C), mat(T), '=', mat(raw)], ...long(raw)]; }
    if (sides.length) return ['投影是把選的那幾列乘 0：', [mat(DL.flat(DL.I, sides)), mat(g.B), '=', mat(DL.flat(g.B, sides))], `秩變成 ${SK.rank(DL.flat(g.B, sides))}。秩是還剩幾個方向。`];
    if (eye) { const v = eye.v.map(x => Math.round(x * 1000) / 1000 + 0); return ['細箭頭是 v，粗箭頭是 Bv：', [mat(g.B), col(v), '=', col(LA.mul(g.B, ...v).map(x => Math.abs(x) < 1e-9 ? 0 : x))], '兩支在同一條線上，v 就是特徵向量。']; }
    for (const f of g.known.filter(f => f.ok)) out.push(`特徵向量，伸縮 ${dec(f.l)} 倍：`, [mat(g.B), col(f.v), '=', col(LA.mul(g.B, ...f.v))]);
    // 排好的一串：最後乘的寫在最左邊
    const row = [];
    for (const on of ['M', 'B']) { let X = g.from[on]; const Cs = g.lane(on).map(x => { const c = x.C || X; X = LA.times(c, X); return mat(c); }); if (Cs.length) row.push(`${on === 'M' ? '你' : 'BOSS '}這回合乘 ${Cs.length} 個，最右邊的先乘：`, [...Cs.reverse(), mat(g.from[on]), '=', mat(X)], ...long(X)); }
    out.unshift(...row);
    // 往 u 伸多遠：Mᵀu 的長度。u 是 x、y、z 的時候剛好是那一列
    const rate = (P, Q, u, p, q, dealt) => {
      const T = X => [0, 1, 2].map(j => X[j] * u[0] + X[j + 3] * u[1] + X[j + 6] * u[2]), sq = v => v.reduce((t, x) => t + x * x, 0), a = reach(P, u), b = reach(Q, u), d = POWER * (a - b);
      return [[{ M: mat(P), sup: 'T' }, col(u), '=', col(T(P))], [{ M: mat(Q), sup: 'T' }, col(u), '=', col(T(Q))], [`${p}伸出`, '=', { sq: sq(T(P)) }, '=', a, '，', `${q}伸出`, '=', { sq: sq(T(Q)) }, '=', b], [POWER, '·', a, '−', POWER, '·', b, '=', d], ...(dealt !== d ? [d < 1 ? '最少扣 1。' : `取整數，扣 ${dealt}。`] : [])];
    };
    if (shotAt) out.push(`你剛才打 ${called(shotAt.u)}，u 是長度 1 的方向：`, ...rate(shotAt.M, shotAt.B, shotAt.u, '你', '它', shotAt.dealt));
    if (g.state === 'play' && !g.safe) out.push(`它要打 ${called(g.aim)}：`, ...rate(g.B, g.M, dir(g.aim), '它', '你', g.threat()));
    out.push(`打一個方向，傷害 = ${POWER} ×（你在那個方向伸出多遠 − 它伸出多遠）。x、y、z 伸出多遠，就是上表每一列的長度。`);
    return [...out, '視角矩陣 V，拖空白處會改變它，不影響勝負：', [mat(V)]];
  }

  /* ---------- 做動作 ---------- */
  const lines = r => (r.hid ? '你站在零空間裡，它打不到你。' : r.taken ? `它打 ${called(r.aim)}，扣你 ${r.taken}。` : '') + (r.lost.length ? `它的矩陣變了，${r.lost.map(vec).join('、')} 不再是特徵向量。` : '') + (r.back.length ? `${r.back.map(vec).join('、')} 又是特徵向量了。` : '');
  const still = X => () => X, shot = (on, u, s, miss) => (t, k) => { const a = home(on), b = miss ? home(other(on)) : null, q = miss ? [b.x + 70, b.y - 60] : at(other(on), (on === 'B' ? facing('M', dir(u)) : u).map(x => x * Math.max(0.3, reach(show[other(on)], u))), k), p = [a.x, a.y], e = Math.min(1, t * 2.2); arrow(p, mixV(p, q, e), 5); if (e === 1) text(s, q[0], q[1] - 24 - t * 14, 30); };
  // 出手之後照順序播：你做的事、它打回來、它的矩陣操作
  function after(r, old, first, text, sound) {
    pick = -1; step = null; eye = null; sides = []; note = text; host.sound(sound); film = first ? [first] : [];
    const mid = r.act === 'press' ? DL.flat(old.B, r.is) : old.B;
    if (r.op) {
      film.push({ t: 0, long: 0.7, M: still(old.M), B: still(mid), draw: shot('B', r.aim, r.hid ? '打不到' : `−${r.taken}`, r.hid) });
      const op = r.op, on = op.on === 'm' ? 'M' : 'B', to = op.on === 'm' ? g.M : g.B, from = on === 'M' ? old.M : mid, move = t => t >= 1 ? to : op.C ? DL.left(SK.path(op.C, t), from) : LA.lerp(from, to, t);
      film.push({ t: 0, long: 0.8, M: on === 'M' ? move : still(old.M), B: on === 'B' ? move : still(mid) });
    } else if (r.taken) film.push({ t: 0, long: 0.7, M: still(old.M), B: still(mid), draw: shot('B', r.aim, `−${r.taken}`) });
    settle();
  }
  function settle() { sync(); if (g.state !== 'play') { const long = film.reduce((s, f) => s + f.long, 0) * 1000; busy = setTimeout(() => { busy = 0; over(); }, calm.matches ? 300 : long + 500); } }
  const old = () => ({ M: g.M, B: g.B });
  function hit(u) {
    if (!playing()) return; const o = old(), r = g.attack(u);
    if (!r) { if (lesson() && g.allow('打', 'free')) { sync(); $('d-say').textContent = '這裡凸出得不夠多。繞著它再找，也可以先轉一下視角。'; } return; }
    shotAt = { ...o, u: r.u, dealt: r.dealt }; after(r, o, { t: 0, long: 0.6, M: still(o.M), B: still(o.B), draw: shot('M', r.u, `−${r.dealt}`) }, `你打 ${called(r.u)}，扣它 ${r.dealt}，${r.most > r.dealt ? `最好的方向能扣 ${r.most}` : r.most > 1 ? '這是最好的方向' : '現在哪個方向都只扣 1'}。` + lines(r), r.taken > 1 ? 'hit' : 'beam');
   }
  function press() { if (!playing()) return; const o = old(), r = g.press(sides), from = show.B; if (r) after(r, o, { t: 0, long: 0.6, M: still(o.M), B: t => LA.lerp(from, DL.flat(o.B, r.is), t) }, r.rank ? `壓掉 ${r.is.map(x => AXIS[x]).join('、')}，秩變成 ${r.rank}。` + lines(r) : '', 'beam'); }
  function stage(i) { sides = [...sides, i].sort(); host.sound('cast'); const more = [0, 1, 2].some(j => !sides.includes(j) && !g.whyNot('press', j)); if (lesson() ? g.allow('press', sides) : sides.length >= SIDES || !more) press(); else sync(); }
  function look() {
    if (!playing() || !eye) return; const o = old(), v = eye.v;
    if (g.seen(v)) { host.sound('hit'); note = ''; $('d-say').textContent = '這個方向找過了，換一個。'; return; }
    const r = g.look(v); if (!r) { $('d-say').textContent = `還差 ${off(v).toFixed(1)} 度，再轉一下。`; return; }
    const s = R * 0.92, u = SK.unit(r.v), b = LA.mul(o.B, ...u);
    after(r, o, { t: 0, long: 0.9, M: still(o.M), B: still(o.B), draw(t, k) { const O = at('B', [0, 0, 0], k); line(at('B', u.map(x => -x * s), k), at('B', u.map(x => x * s), k), 2, 1, [7, 6]); arrow(O, at('B', b, k)); text(r.ok ? `${n2(r.l)} 倍` : `歪了　−${MISS}`, O[0], O[1] + R * k + 20, 22); } },
      (r.ok ? `${vec(r.v)} 是特徵向量，乘完伸縮 ${n2(r.l)} 倍。` : `乘完歪掉了，不是特徵向量，扣你 ${MISS}。`) + lines(r), r.ok ? 'pick' : 'hit');
  }
  function tame(t0 = 0) { const o = old(), keep = g.known; if (!playing() || !g.tame()) return; host.sound('cast'); note = ''; film = [{ t: 0, long: 1.1, M: still(o.M), B: t => LA.lerp(o.B, o.B.map(() => 0), t), draw(t, k) { const d = t0 + (1 - t0) * t, a = home('B'), b = home('M'); keep.filter(f => f.ok).forEach(f => { const p = [a.x + (b.x - a.x) * d, a.y + (b.y - a.y) * d], q = flatV(SK.unit(f.v).map(x => x * f.l * k)); arrow(p, [p[0] + q[0], p[1] + q[1]]); }); } }]; settle(); }
  function hide() { if (!playing() || !g.hide()) return; pick = -1; note = '你站進零空間，這回合它打不到你。'; host.sound('pick'); const p = home('M'); film = [{ t: 0, long: 0.8, draw(t) { const q = home('B'), m = mixV([p.x, p.y], [q.x - 60, q.y + 20], Math.sin(Math.PI * t)); dot(m, 13, true); text('Bx = 0', m[0], m[1] - 28, 18); } }]; sync(); }
  // 出牌以後共用：檢查丟掉的特徵向量，拖到哪就從哪接著
  function played(was, sound) {
    pick = -1; step = null; host.sound(sound); if (g.state !== 'play') { film = [{ t: 0, long: 0.6, B: still(g.B) }]; return settle(); }
    const gone = g.known.filter(f => !f.ok && was.includes(f.v)).map(f => f.v), back = g.known.filter(f => f.ok && !was.includes(f.v)).map(f => f.v);
    note = (gone.length ? `它的矩陣變了，${gone.map(vec).join('、')} 不再是特徵向量。` : '') + (back.length ? `${back.map(vec).join('、')} 又是特徵向量了。` : ''); sync();
  }
  const oks = () => g.known.filter(f => f.ok).map(f => f.v);
  function apply(on, s = step, k = pick) { if (!playing() || k < 0) return; const was = oks(); if (g.play(k, on, s ?? undefined)) played(was, on === 'M' ? 'pick' : 'cast'); }
  function rewind(t0 = 0) { if (!playing()) return; const was = oks(), C1 = g.last?.C, t = g.last?.on === 'm' ? 'M' : 'B', from = g.raw[t]; if (!g.turnBack()) return; const X = SK.inverse(C1); film = calm.matches || t0 >= 1 ? [] : [{ t: 0, long: 0.6, [t]: s => DL.left(SK.path(X, t0 + (1 - t0) * s), from) }]; played(was, 'cast'); note = '倒轉回去了。' + note; sync(); }
  function call(i) { if (!playing() || lesson()) return; const n = g.allies[i]?.name; if (g.call(i)) { pick = -1; note = `${n} 來幫忙，你的 M 乘上它的矩陣。`; host.sound('cast'); sync(); } }
  function openEye() {
    if (!playing() || eye || (lesson() && !g.allow('look', 0))) return false; const why = g.whyNot('look');
    if (why || g.ready === 3) { note = why ? why + '。' : g.whyNot('tame') || '三個都找到了，抓住 BOSS 的中心往你這邊拉。'; sync(); return false; }
    // 從畫面上看得到長度的方向開始，不要剛好就是答案
    pick = -1; sides = []; eye = { v: [[2, 1, 2], [1, 2, -2], [2, -2, 1], [1, 3, 2]].map(SK.unit).find(v => !SK.near(g.B, v, 12)) || SK.unit([3, 1, 2]) }; host.sound('pick'); sync(); return true;
  }
  function shut() { eye = null; sides = []; pick = -1; step = null; sync(); }
  function choose(k) { if (!playing() || !g.hand[k] || !g.plays || lesson()) return; eye = null; sides = []; pick = pick === k ? -1 : k; step = null; note = pick < 0 ? '' : `${CARDS[g.hand[k]].name}：${CARDS[g.hand[k]].tip}。拖圖上的把手，或把牌拖到橢球上。`; host.sound('pick'); sync(); }

  /* ---------- 手勢 ---------- */
  const spot = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  // 哪一顆橢球的地盤
  const zone = (p, r = 1.25) => ['B', 'M'].map(on => [on, far(p, [home(on).x, home(on).y])]).filter(x => x[1] < R * zoom() * r).sort((a, b) => a[1] - b[1])[0]?.[0];
  function grab(p, e) {
    const reach = e.pointerType === 'mouse' ? 20 : 30, me = home('M'), foe = home('B'); film = [];
    const free = { type: 'view', x: e.clientX, y: e.clientY, sum: 0 };
    if (!playing()) return free;
    if (eye) return zone(p, 1.1) === 'B' ? { type: 'eye', p, v: eye.v } : free;
    const spots = [...hands().map(H => ({ p: H.p, d: { type: 'hand', H, on: H.on, d: 0, X: H.base, from: p, base: H.base } })), ...(sides.length || (lesson() && !['打', 'hide'].includes(g.tip?.want?.[0])) ? [] : [{ p: [me.x, me.y], d: { type: 'hit', p, to: null } }]), ...(canPull() || (!lesson() && !sides.length) ? [{ p: [foe.x, foe.y], d: { type: g.whyNot('tame') ? 'look' : 'tame', p, t: 0 } }] : [])];
    const s = spots.map(x => ({ ...x, l: far(x.p, p) })).sort((a, b) => a.l - b.l)[0]; return s && s.l < reach ? s.d : free;
  }
  // 手指在 BOSS 身邊的哪裡，就往那個方向打。x、y、z 的字會吸住，其他地方打的是畫面上看到的斜方向，要別的方向就先轉視角
  function target(p) {
    const me = home('M'), foe = home('B'), free = !lesson() || g.allow('打', 'free'), near0 = far(p, [foe.x, foe.y]);
    if (far(p, [me.x, me.y]) < 50) return null;
    const aim = [0, 1, 2].filter(i => !lesson() || g.allow('打', i)).map(i => [i, far(p, mark('B', i))]), hole = !lesson() || g.allow('hide', 0) ? holes().map(q => ['hide', far(p, q)]) : [], best = [...aim, ...hole].sort((a, b) => a[1] - b[1])[0];
    if (best && (best[1] < (free ? 22 : 46) || (!free && near0 < R * zoom() * 1.25))) return best[0];
    if (!free || near0 < 16 || near0 > R * zoom() * 1.5) return null;
    const x = (p[0] - foe.x) / near0, y = (foe.y - p[1]) / near0; return SK.unit([0, 1, 2].map(j => V[j] * x + V[3 + j] * y));
  }
  function move(p, e) {
    const d = drag; dirty = true;
    if (d.type === 'view') { const x = e.clientX - d.x, y = e.clientY - d.y; d.sum += Math.abs(x) + Math.abs(y); d.x = e.clientX; d.y = e.clientY; turnView(x * 0.01, y * 0.008); }
    if (d.type === 'hand') { const r = HD.pull(d.H, (p[0] - d.from[0]) * d.H.d[0] + (p[1] - d.from[1]) * d.H.d[1]); if (r.stop !== d.stop && r.stop && navigator.vibrate && e.pointerType === 'touch') navigator.vibrate(8); Object.assign(d, r); d.C = r.stop && r.d === r.stop.d ? r.stop.C : null; d.say = r.stop?.say; numbers(); }
    if (d.type === 'hit') {
      d.p = p; d.to = target(p);
    }
    if (d.type === 'look' && far(p, d.p) > 12) { if (openEye()) { drag = { type: 'eye', p, v: eye.v }; } else drag = { type: 'none' }; }
    if (d.type === 'eye' && eye) {
      // 箭頭尖端跟著手指，在半徑固定的球面上走
      const k = R * 0.92 * zoom(), at0 = [0, 3, 6].map(i => V[i] * d.v[0] + V[i + 1] * d.v[1] + V[i + 2] * d.v[2]); let x = at0[0] + (p[0] - d.p[0]) / k, y = at0[1] - (p[1] - d.p[1]) / k, z2 = 1 - x * x - y * y, z = Math.sign(at0[2] || 1) * Math.sqrt(Math.max(0, z2)); const n = Math.hypot(x, y, z); x /= n; y /= n; z /= n;
      eye.v = g.aim_(eye.v, [0, 1, 2].map(j => V[j] * x + V[3 + j] * y + V[6 + j] * z)); d.v = eye.v; d.p = p; say(); numbers();
    }
    if (d.type === 'tame') { const a = home('B'), b = home('M'), L = far([a.x, a.y], [b.x, b.y]); d.t = Math.max(0, Math.min(1, ((p[0] - d.p[0]) * (b.x - a.x) + (p[1] - d.p[1]) * (b.y - a.y)) / L / L)); }
  }
  const say = () => { if (eye && !lesson()) $('d-say').textContent = `轉到兩支箭頭疊成一條線。兩支可能只是看起來疊著，轉一下圖再決定。這回合還能轉 ${Math.round(g.sweep)} 度。`; };
  function turnView(x, y) { cam.yaw += x; cam.tilt = Math.max(-0.2, Math.min(Math.PI / 2, cam.tilt + y)); V = LA.view(cam.yaw, cam.tilt); dirty = true; }
  function release(cancel) {
    const d = drag; drag = null; dirty = true; if (!d) return;
    if (d.type === 'view') { if (lesson() && d.sum > 60 && g.view()) { camTo = true; return sync(); } return numbers(); }
    if (cancel) return sync();
    if (d.type === 'hand') { const a = d.stop?.act; if (!a) return sync(); if (a.press != null) return stage(a.press); if (a.back) return rewind(1); return apply(a.on, a.s, a.card); }
    if (d.type === 'hit' && d.to != null) return d.to === 'hide' ? hide() : hit(d.to);
    if (d.type === 'tame' && d.t > 0.45) return tame(d.t);
    if (d.type === 'card' && d.on) { if (d.ally != null) return call(d.ally); return apply(d.on, null, d.k); }
    if (d.type === 'look') return openEye() ? undefined : sync();
    sync();
  }
  let held = null;
  cv.addEventListener('pointerdown', e => { if (held != null) return; held = e.pointerId; cv.setPointerCapture(held); drag = grab(spot(e), e); if (drag.type !== 'view') { show.M = live('M') || g.M; show.B = live('B') || g.B; } dirty = true; });
  cv.addEventListener('pointermove', e => { if (held === e.pointerId && drag) { move(spot(e), e); if (drag) heat(drag.type === 'hand' && axial(drag.H) ? drag.H.i : drag.type === 'hit' && drag.to >= 0 ? drag.to : -1); } else if (e.pointerType === 'mouse' && playing()) heat(near(spot(e))); });
  const drop = (e, no) => { if (held !== e.pointerId) return; held = null; heat(-1); release(no); };
  cv.addEventListener('pointerup', e => drop(e)); cv.addEventListener('pointercancel', e => drop(e, true));
  // 牌和隊友可以直接拖到橢球上，也可以點
  function carry(box, make, tap) {
    let id = null, from = null, moved = false;
    box.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b || b.disabled || id != null || !playing()) return; id = e.pointerId; from = [e.clientX, e.clientY, b]; moved = false; box.setPointerCapture(id); });
    box.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return; const x = e.clientX - from[0], y = e.clientY - from[1]; if (!moved && Math.hypot(x, y) < 10) return;
      if (!moved) { moved = true; film = []; eye = null; sides = []; }
      from[2].style.transform = `translate(${x}px, ${y}px)`; from[2].style.zIndex = 5; from[2].style.pointerEvents = 'none';
      const on = zone(spot(e), 1.35), r = make(from[2], on); drag = { type: 'card', on: null, ...(on && r) }; numbers(); dirty = true;
    });
    const end = no => e => { if (e.pointerId !== id) return; id = null; const b = from[2]; b.style.transform = b.style.zIndex = b.style.pointerEvents = ''; if (moved) release(no); else if (!no) tap(b); };
    box.addEventListener('pointerup', end(false)); box.addEventListener('pointercancel', end(true));
    // 鍵盤按下去的 click 沒有座標
    box.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !e.detail) tap(b); });
  }
  carry($('d-cards'), (b, on) => { const k = +b.dataset.k, c = g.hand[k]; if (!on || !c || (lesson() && !g.allow(c, on))) return null; return { on, k, X: g.result(k, on), C: CARDS[c].C || g.raw[on], base: g.raw[on], say: `${on === 'M' ? '乘自己' : '乘對手'}：${CARDS[c].name}` }; }, b => choose(+b.dataset.k));
  carry($('d-team'), (b, on) => { const a = g.allies[+b.dataset.i]; return on === 'M' && a ? { on, ally: +b.dataset.i, X: g.after('M', a.A), C: a.A, base: g.raw.M, say: `${a.name} 來幫忙` } : null; }, b => call(+b.dataset.i));

  // 要乘的牌：左右拖換順序，拖到另一邊換對象，拖離這一排就拿掉，點一下也是拿掉
  {
    const box = $('d-chain'); let id = null, from = null, moved = false;
    const edit = ok => { if (ok) { pick = -1; step = null; note = ''; film = []; host.sound('pick'); } sync(); }, drop1 = b => { if (playing() && !lesson()) edit(g.drop(+b.dataset.c)); };
    box.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b || b.disabled || id != null || !playing()) return; id = e.pointerId; from = [e.clientX, e.clientY, b]; moved = false; box.setPointerCapture(id); });
    box.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const x = e.clientX - from[0], y = e.clientY - from[1]; if (!moved && Math.hypot(x, y) < 8) return; if (!moved) { moved = true; eye = null; sides = []; } from[2].style.transform = `translate(${x}px, ${y}px)`; from[2].style.zIndex = 5; });
    const end = no => e => {
      if (e.pointerId !== id) return; id = null; const b = from[2], i = +b.dataset.c, x = g.chain[i]; b.style.transform = b.style.zIndex = ''; if (no || !x || !playing()) return sync(); if (!moved) return drop1(b);
      const r = box.getBoundingClientRect(); if (e.clientY < r.top - 40 || e.clientY > r.bottom + 40) return drop1(b);
      const [mine, foe] = box.querySelectorAll('.on'), a = mine.getBoundingClientRect(), c = foe.getBoundingClientRect(), split = c.top > a.bottom - 4 ? e.clientY > c.top : e.clientX > (a.right + c.left) / 2, on = x.k == null ? x.on : split ? 'B' : 'M';
      // 排在手指右邊的都比它先乘
      const j = [...(on === 'M' ? mine : foe).querySelectorAll('button')].filter(q => q !== b && q.getBoundingClientRect().left + q.offsetWidth / 2 > e.clientX).length; edit(g.move(i, j, on));
    };
    box.addEventListener('pointerup', end(false)); box.addEventListener('pointercancel', end(true));
    box.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !e.detail) drop1(b); });
    box.addEventListener('keydown', e => {
      const b = e.target.closest('button'), way = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (!b || !playing() || (!way && e.key !== 'Delete')) return; e.preventDefault(); e.stopPropagation(); if (!way) return drop1(b);
      const x = g.chain[+b.dataset.c], j = g.lane(x.on).indexOf(x) + way; if (j >= 0 && j < g.lane(x.on).length) { edit(g.move(+b.dataset.c, j)); box.querySelector(`[data-c="${g.chain.findIndex(y => y.k === x.k && y.name === x.name)}"]`)?.focus(); }
    });
  }

  /* ---------- 碰到一個方向，數字和圖上同一個方向一起加重 ---------- */
  function heat(i) { if (i === hot) return; hot = i; if (i < 0) delete $('duel').dataset.hot; else $('duel').dataset.hot = i; dirty = true; }
  const axial = H => H.kind !== 'size' && H.kind !== 'back';
  const axisOf = el => { const e = el.closest?.('[class*=ax-]'), m = e && /ax-([xyz])/.exec(e.className); return m ? 'xyz'.indexOf(m[1]) : -1; };
  for (const t of ['pointerover', 'pointerdown']) $('d-side').addEventListener(t, e => { if (!drag) heat(axisOf(e.target)); });
  $('d-side').addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !drag) heat(-1); });
  cv.addEventListener('pointerleave', () => { if (!drag) heat(-1); });
  // 圖上離哪個把手或哪個字最近
  function near(p) { const list = [...hands().filter(axial).map(H => [H.i, far(H.p, p)]), ...['M', 'B'].flatMap(on => [0, 1, 2].map(i => [i, far(mark(on, i), p)]))].sort((a, b) => a[1] - b[1])[0]; return list[1] < 26 ? list[0] : -1; }

  $('d-go').addEventListener('click', e => { const a = e.target.closest('button')?.dataset.g; if (a === 'shut') { note = ''; shut(); } else if (a === 'look') look(); else if (a === 'press') press(); else if (a) apply(a); });
  $('d-undo').addEventListener('click', () => { if (g.back()) { film = []; note = ''; shut(); } });
  $('d-ok').addEventListener('click', () => { g.ok(); sync(); }); $('d-pause').addEventListener('click', pause); $('d-num').addEventListener('toggle', () => g && numbers());
  $('d-eig').addEventListener('click', () => { if (eye) shut(); else openEye(); });

  /* ---------- 鍵盤 ---------- */
  addEventListener('keydown', e => {
    if (!UI.isOpen || Lab.isOpen || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!$('veil').hidden) { if (e.key === 'Escape' && UI.paused) resume(); else if (g.state === 'pick' && /^[1-3]$/.test(e.key)) take(+e.key - 1); return; }
    const k = e.key.toLowerCase(), way = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, 1], arrowdown: [0, -1] }[k]; film = film.length && way ? [] : film;
    if (way) {
      e.preventDefault(); if (drag?.key) { drag.th += way[0] * -0.09 + way[1] * 0.09; return keyAim(); }
      if (eye) { const a = e.shiftKey ? 0.14 : 0.035, c = Math.cos(a), q = Math.sin(a) * (way[0] || way[1]), m = LA.mul(V, ...eye.v), t = way[0] ? [m[0] * c + m[2] * q, m[1], m[2] * c - m[0] * q] : [m[0], m[1] * c + m[2] * q, m[2] * c - m[1] * q]; eye.v = g.aim_(eye.v, [0, 1, 2].map(j => V[j] * t[0] + V[3 + j] * t[1] + V[6 + j] * t[2])); say(); numbers(); dirty = true; return; }
      if (pick >= 0 && way[0]) { const n = CARDS[g.hand[pick]].steps.length; step = Math.max(0, Math.min(n - 1, (step ?? n - 1) + way[0])); $('d-say').textContent = `${CARDS[g.hand[pick]].name}：${CARDS[g.hand[pick]].steps[step].say}。M 乘自己，B 乘對手。`; return; }
      turnView(way[0] * 0.12, -way[1] * 0.1); if (lesson() && g.view()) { camTo = true; sync(); } return;
    }
    if (drag?.key && (k === 'enter' || k === 'escape' || k === 'f')) { e.preventDefault(); return release(k !== 'enter'); }
    if (k === 'f' && playing() && held == null && (!lesson() || g.allow('打', 'free'))) { shutQuiet(); film = []; sync(); drag = { type: 'hit', key: true, th: 0.4 }; return keyAim(); }
    if (k === 'enter' && document.activeElement?.tagName !== 'BUTTON') { if (eye) look(); else if (sides.length) press(); else if (lesson() && !$('d-ok').hidden) $('d-ok').click(); return; }
    if (/^[1-4]$/.test(k)) { if (lesson()) { const c = g.hand[k - 1], w = g.tip?.want; if (c && w?.[0] === c) apply(w[1], w[2] ?? null, k - 1); } else choose(+k - 1); }
    else if (k === 'm') apply('M'); else if (k === 'b') apply('B');
    else if ('xyz'.includes(k) && k.length === 1) { const i = 'xyz'.indexOf(k); if (!e.shiftKey) { if (lesson() && !g.allow('打', i)) return; shutQuiet(); drag = null; hit(i); } else if (sides.includes(i)) { sides = sides.filter(x => x !== i); sync(); } else if (playing() && sides.length < SIDES && !g.whyNot('press', i) && (!lesson() || (g.tip?.want?.[0] === 'press' && g.tip.want[1].includes(i)))) stage(i); else if (playing() && !lesson()) { note = g.whyNot('press', i) + '。'; sync(); } }
    else if (k === 'v') { if (eye) shut(); else openEye(); } else if (k === 'n') { const why = g.whyNot('hide'); if (why && !lesson()) { note = why + '。'; sync(); } else hide(); } else if (k === 'r') { const why = g.whyNot('turn'); if (why && !lesson()) { note = why + '。'; sync(); } else rewind(); }
    else if (k === 'a') call(g.allies.findIndex(a => !a.used)); else if (k === 't') tame();
    else if (k === 'backspace') { e.preventDefault(); $('d-undo').click(); } else if (k === 'escape' || k === 'p') { if ((pick >= 0 || eye || sides.length) && k === 'escape') { note = ''; shut(); } else pause(); }
  });
  // 鍵盤找方向：沿著畫面繞 BOSS 走
  function keyAim() { const o = home('B'), r = R * zoom() * 0.5; drag.p = [o.x + Math.cos(drag.th) * r, o.y - Math.sin(drag.th) * r]; drag.to = SK.unit([0, 1, 2].map(j => V[j] * Math.cos(drag.th) + V[3 + j] * Math.sin(drag.th))); dirty = true; }
  const shutQuiet = () => { eye = null; sides = []; pick = -1; };
  new ResizeObserver(() => { if (!cv.clientWidth) return; const d = Math.min(devicePixelRatio || 1, 2); w = cv.clientWidth; h = cv.clientHeight; cv.width = Math.round(w * d); cv.height = Math.round(h * d); cx.setTransform(d, 0, 0, d, 0, 0); dirty = true; }).observe(cv);

  /* ---------- 開始、結束、暫停 ---------- */
  const WAYS = `<li>扣血：把它的血扣光。生命加 ${HEAL.hit}，選一張新牌。</li><li>消滅：把 x、y、z 都推到中心壓扁。生命加 ${HEAL.erase}，選一張新牌。</li><li>收服：找齊三個特徵向量，血剩 ${TAME * 100}% 以下就能拆開。它變成隊友，生命加 ${HEAL.tame}。</li>`;
  const lab = (id, s) => `<button data-lab="${id}">${s}</button>`;
  function over() {
    if (!UI.isOpen) return;
    const s = g.state, facts = `<dl class="facts"><dt>你的 M</dt><dd>${mini(g.M)}</dd><dt>BOSS 的 B</dt><dd>${mini(g.B)}</dd></dl>`;
    if (lesson() && s === 'pick') return host.card(`<h2>學會${g.boss.name}了</h2><p>下一課是${g.bosses[g.stage + 1].name}。</p><div class="row"><button data-part="${g.stage + 1}" class="go">學${g.bosses[g.stage + 1].name}</button><button id="dstart">直接開打</button></div>`, '.go');
    if (lesson()) return host.card(`<h2>教學結束</h2><p>正式開打有 5 場，每場自己選怎麼贏。</p><ul class="ways">${WAYS}</ul><p>手上的牌決定圖上有哪些把手。M 每場從單位矩陣 I 重新開始，牌和隊友會留著。</p><div class="row"><button id="dstart" class="go">開打</button><button id="dlearn">再學一次</button></div>`, '#dstart');
    const next = `下一場是${g.bosses[g.stage + 1]?.name}。`, heal = `生命加 ${HEAL[g.how]}。`;
    if (s === 'pick' && g.how === 'tame') { const a = g.allies[g.allies.length - 1]; return host.card(`<h2>收服${a.name}</h2><p>它變成你的隊友，${heal}它帶著 3/4 的力量，每場可以叫它一次，把這個矩陣乘到自己身上：</p><div class="row">${mini(a.A)}</div><p>${next}</p><div class="row"><button data-d="0" class="go">下一場</button></div>`, '.go'); }
    if (s === 'pick') return host.card(`<h2>${g.how === 'erase' ? '消滅' : '打贏'}${g.boss.name}</h2><p>${g.how === 'erase' ? '它的秩變成 0，什麼都不剩。' : ''}${heal}選一張牌加進牌組。${next}</p><div class="picks">${g.choices.map((c, i) => `<button data-d="${i}">${CARDS[c].C ? mini(CARDS[c].C) : '<i>X²</i>'}<b>${CARDS[c].name}</b><span>${CARDS[c].tip}</span></button>`).join('')}</div>`, '');
    host.card(`<h2>${s === 'win' ? '五場都打贏了' : `倒在第 ${g.stage + 1} 場：${g.boss.name}`}</h2><p>${s === 'win' ? `剩下 ${g.hp} 點生命。${g.wins.map((x, i) => `第 ${i + 1} 場${{ hit: '扣血', erase: '消滅', tame: '收服' }[x]}`).join('，')}。` : '先看它要打哪個方向，再換換牌的順序，轉轉視角，找你凸出最多的方向。'}</p>${facts}<div class="row"><button id="dstart" class="go">再來一局</button><button id="home">主選單</button></div>`, '#dstart');
  }
  function begin(game) {
    clearTimeout(busy); busy = 0; g = game; pick = -1; step = null; note = ''; drag = eye = null; held = null; sides = []; film = []; shotAt = null; show = { M: g.M, B: g.B }; UI.paused = false;
    const was = UI.isOpen; UI.isOpen = true; $('duel').hidden = false; $('duel').scrollTop = 0; $('d-num').open = wide.matches; host.hide(); sync(); if (!was) requestAnimationFrame(frame);
  }
  function pause() {
    if (busy) return; UI.paused = true; drag = null;
    host.card(`<h2>暫停</h2><ul class="ways"><li>從你的中心拖到 BOSS 身上：打它。繞著它找方向，點線是你的外框，凸出越多打越痛。傷害 = 10 ×（你伸出多遠 − 它伸出多遠），最少 1。要別的方向，先轉視角。</li><li>拖把手：出牌。圓點拉長或壓短，有橫線的推斜，彎箭頭轉動。每回合三次。</li><li>出過的牌排成一排，靠近 M 的先乘。左右拖換順序，拖到另一邊換對象，點一下拿掉。出手才定下來。</li><li>把 BOSS 的圓點推到中心：投影。你要比它長 ${PRESS} 倍，一次最多兩個方向。</li><li>從 BOSS 的中心拉出箭頭：找特徵向量。每回合一次，找對了還能出手。</li><li>拖倒轉的箭頭：反矩陣，抵消它上次的變形。</li><li>從你的中心拖到虛線上的 0：站進零空間，它打不到你。</li><li>第 ${RAGE} 回合起，BOSS 每回合會再放大 ${FURY} 倍。</li></ul><p>三種贏法：</p><ul class="ways">${WAYS}</ul>
      <p>看實驗：</p><div class="row tight">${lab('gs', '投影')}${lab('eigen', '特徵向量')}${lab('lu', '反矩陣')}${lab('null', '零空間')}${lab('diag', '拆開')}</div>
      <p class="small">鍵盤：1–4 選牌，左右鍵選幾格，M 乘自己，B 乘對手。X、Y、Z 打，F 找斜的方向（方向鍵轉，Enter 打），Shift＋X、Y、Z 投影，V 找特徵向量（方向鍵轉，Enter 決定），R 反矩陣，N 零空間，A 叫隊友，T 收服，Backspace 收回。選到排好的牌時，左右鍵換順序，Delete 拿掉。沒有選東西的時候，方向鍵轉視角。</p>
      <div class="row"><button id="dresume" class="go">繼續</button><button id="lessons">教學</button><button id="lab">實驗</button><button id="home">主選單</button>${host.buttons()}</div>`, '#dresume');
  }
  function lessons() { host.card(`<h2>教學</h2><p>三種贏法各一課。</p><div class="row">${PRACTICE.map((p, i) => `<button data-part="${i}" ${i ? '' : 'class="go"'}>${p.name}</button>`).join('')}<button id="${g && UI.isOpen ? 'dresume' : 'home'}">返回</button></div>`, '.go'); }
  function resume() { UI.paused = false; host.hide(); }
  function take(i) { if (g?.state === 'pick' && g.pick(i)) { note = ''; film = []; shotAt = null; show = { M: g.M, B: g.B }; $('duel').scrollTop = 0; host.hide(); shut(); } }
  function close() { clearTimeout(busy); busy = 0; UI.isOpen = UI.paused = false; $('duel').hidden = true; }

  const UI = root.DuelUI = {
    isOpen: false, paused: false, init(x) { host = x; }, start: () => begin(new Duel((Math.random() * 2 ** 32) >>> 0)), learn: (part = 0) => begin(new Lesson(part)), lessons,
    resume, take, close, redraw() { dirty = true; }, get game() { return g; }, begin, math,
    // 給測試用：現在圖上有什麼可以抓，在哪裡
    called, get spots() { const c = on => [home(on).x, home(on).y]; return { hands: hands(), me: c('M'), foe: c('B'), marks: [0, 1, 2].map(i => mark('B', i)), holes: holes(), k: zoom() * R * 0.92, V, eye: eye?.v, busy: !!busy || !!film.length, drag: drag?.type, sides }; },
  };
})(this);
