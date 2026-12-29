// 動畫用的畫圖工具。劇本（lab-show.js）只給真正的座標，兩個數字是平面，三個是立體。
(function (root) {
  'use strict';
  const { h, sk, ring } = Pencil, len = p => Math.hypot(...p), mix = (p, q, t) => p.map((x, i) => x + (q[i] - x) * t);
  root.LabPen = kit => {
    const { cx, C, at2, at3, line, stroke, shape, shade, text, arrow } = kit; let room = null;
    const inRoom = (p, i) => [kit.size * (0.25 + 0.5 * i) + (p[0] - kit.size / 2) * 0.54, kit.size / 2 + (p[1] - kit.size / 2) * 0.54];
    const at = p => { const s = p.length === 2 ? at2(p) : at3(p); return room === null ? s : inRoom(s, room); };
    const spot = (s, r, full, a) => { cx.globalAlpha = 1; cx.fillStyle = C.paper; cx.beginPath(); cx.arc(s[0], s[1], r + 1.5, 0, 7); cx.fill(); cx.globalAlpha = a; if (full) { cx.fillStyle = C.ink; cx.beginPath(); cx.arc(s[0], s[1], r, 0, 7); cx.fill(); } else stroke(1.5, a, () => ring(cx, s[0], s[1], r, 4)); cx.globalAlpha = 1; };
    // 直線留在立方體裡的那一段
    function inside(a, b) { let lo = 0, hi = 1; for (let i = 0; i < 3; i++) { const d = b[i] - a[i], R = kit.R; if (Math.abs(d) < 1e-12) { if (Math.abs(a[i]) > R) return null; continue; } const s = [(-R - a[i]) / d, (R - a[i]) / d].sort((x, y) => x - y); lo = Math.max(lo, s[0]); hi = Math.min(hi, s[1]); } return lo < hi ? [mix(a, b, lo), mix(a, b, hi)] : null; }
    const K = {
      get R() { return kit.R; },
      seg(a, b, { w = 2, a: al = 1, dash = [], clip } = {}) { if (clip) { const c = inside(a, b); if (!c) return; [a, b] = c; } stroke(w, al, () => line(at(a), at(b), 3, 0.7), dash); },
      path(pts, { w = 2, a = 1, dash = [] } = {}) { stroke(w, a, () => shape(pts.map(at), false), dash); },
      dot(p, label, { r = 6, full = true, a = 1 } = {}) { const s = at(p); spot(s, r, full, a); if (label) text(label, s[0] + r + 12, s[1] - r - 9, 16); },
      arr(p, label, { w = 2.4, a = 1, dash = [], from } = {}) { arrow(at(from || p.map(() => 0)), at(p), label, w, dash, a); },
      poly(pts, { a = 0.3, w = 1.6, line: la = 1, ang = -0.8, dash = [], gap = 9 } = {}) { const s = pts.map(at); if (a > 0) shade(s, gap, ang, a); if (la > 0) stroke(w, la, () => s.forEach((p, i) => line(p, s[(i + 1) % s.length], i * 7, 0.7)), dash); },
      sheet(m, { a = 0.3, line: la = 0.9, ang = -0.8, gap = 9, label } = {}) { const p = LM.planePolygon(m, m[3], kit.R); if (p.length < 3) return; K.poly(p, { a, w: 1.8, line: la, ang, gap }); if (label && la > 0.4) { const s = at(p.reduce((q, z) => z[2] > q[2] ? z : q)); text(label, s[0], s[1] - 10, 16); } },
      txt(s, p, { dx = 0, dy = 0 } = {}) { const q = at(p); text(s, q[0] + dx, q[1] + dy, 16); },
      note(s) { if (s) text(s, 0, 14, 17); },
      cross(p) { const [x, y] = at(p); stroke(3.4, 1, () => { sk(cx, x - 11, y - 11, x + 11, y + 11, 3, 1); sk(cx, x + 11, y - 11, x - 11, y + 11, 9, 1); }); },
      room(i, fn) { room = i; fn(); room = null; },
      cube() { const e = kit.R; stroke(1, 0.35, () => { for (const s of [-e, e]) for (const t of [-e, e]) for (let k = 0; k < 3; k++) { const p = [0, 0, 0], q = [0, 0, 0]; p[(k + 1) % 3] = q[(k + 1) % 3] = s; p[(k + 2) % 3] = q[(k + 2) % 3] = t; p[k] = -e; q[k] = e; line(at(p), at(q), k * 9, 0.6); } }); },
      // 從左邊的盒子飛到右邊的盒子
      fly(p, q, e, { r = 3.4, full = true } = {}) { const a = inRoom(at3(p), 0), b = inRoom(at3(q), 1), s = mix(a, b, e); s[1] -= Math.sin(Math.PI * e) * kit.size * 0.07; spot(s, r, full, 1); },
    };
    return K;
  };

  // 這一刻圖的範圍：要拉遠就先拉遠，東西才不會跑出去；拉近用前半段慢慢換
  root.LabRange = (S, i, e) => { const z = k => k < 0 ? S.R : S.steps[k].zoom || S.R; return 1 / (1 / z(i - 1) + (1 / z(i) - 1 / z(i - 1)) * Math.min(1, e * (z(i) > z(i - 1) ? 6 : 2))); };

  // 挑一個看得清楚的角度：箭頭不要重疊，平面不要剛好看到側邊。look 是箭頭，faces 是平面的法向量
  root.LabLook = ({ look = [], faces = [], along, off }) => {
    // 指定從哪個方向看過去：沿著 along，偏開 off
    if (along) { let b = null; for (let t = -0.2; t <= 1.5; t += 0.1) for (let k = 0; k < 36; k++) { const yaw = k * Math.PI / 18, c = LA.mul(LA.view(yaw, t), ...along)[2] / len(along), s = Math.abs(Math.acos(Math.min(1, Math.abs(c))) - off); if (!b || s < b.s - 1e-9) b = { s, yaw, tilt: t }; } return b; }
    const un = l => l.filter(p => len(p) > 1e-9).map(p => p.map(x => x / Math.max(...p.map(Math.abs)))).map(p => p.map(x => x / len(p))), L = un(look), F = un(faces), pairs = [];
    L.forEach((p, i) => L.slice(0, i).forEach(q => { const s = Math.hypot(p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]); if (s > 0.05) pairs.push([p, q, s]); }));
    let best = null;
    for (const tilt of [0.45, 0.25, 0.7, 0.95]) for (let k = 0; k < 24; k++) {
      const yaw = 0.6 + k * Math.PI / 12, V = LA.view(yaw, tilt), P = p => LA.mul(V, ...p); let s = 1 - (k ? 0 : -0.04) - (tilt === 0.45 ? 0 : 0.02);
      for (const p of L) { const a = P(p); s = Math.min(s, 1.3 * Math.hypot(a[0], a[1])); } for (const n of F) s = Math.min(s, 1.6 * Math.abs(P(n)[2]));
      for (const [p, q, d] of pairs) { const a = P(p), b = P(q); s = Math.min(s, 1.2 * Math.abs(a[0] * b[1] - a[1] * b[0]) / d); }
      if (!best || s > best.s + 1e-9) best = { s, yaw, tilt };
    }
    return best;
  };

  /* ---------- 時間軸 ---------- */
  // 每一步：先停一下讓人看字，動作做 m 秒，再留時間把字讀完
  const LEAD = 0.5, ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
  root.LabTime = steps => {
    let sum = 0; const list = steps.map(s => { const m = s.m || 1.8, d = Math.max(LEAD + m + 1, 1 + s.say.length * 0.15), t = { from: sum, m, d }; sum += d; return t; });
    const at = t => { let i = list.length - 1; while (i && t < list[i].from - 1e-9) i--; return { i, e: ease((t - list[i].from - LEAD) / list[i].m) }; };
    return { total: sum, at, from: i => list[i].from, end: i => list[i].from + list[i].d - 1e-6 };
  };
})(this);
