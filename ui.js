// 畫面、操作、聲音。規則都在 engine.js。
"use strict";
{
  const { Game, PHASES, UPGRADES, PLAYER_R, BOSS_R, REACH } = Engine;
  const $ = id => document.getElementById(id);
  const cv = $('cv'), cx = cv.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const store = {
    get: k => { try { return localStorage.getItem('ld-' + k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem('ld-' + k, v); } catch { /* 無痕模式 */ } },
  };

  const HOME = { yaw: 0, tilt: 50 * Math.PI / 180 };
  let g = null, paused = false, size = 0, dpr = 1;
  let sparks = [], shake = 0, eye = [0, 0], sound = store.get('mute') !== '1';

  /* ---------- 操作 ---------- */
  const keys = new Set(), drag = { id: null, x: 0, y: 0, dx: 0, dy: 0 };
  let bombPressed = false;
  const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ShiftLeft: 'slow', ShiftRight: 'slow', KeyQ: 'yaw+', KeyE: 'yaw-', KeyR: 'tilt+', KeyF: 'tilt-' };

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (g?.state === 'pick' && /^(Digit|Numpad)[1-3]$/.test(e.code)) return pick(+e.code.slice(-1) - 1);
    if (!playing()) { if (e.code === 'Escape' && paused) resume(); return; }
    if (KEY[e.code]) { keys.add(KEY[e.code]); e.preventDefault(); }
    if (e.code === 'KeyC') lookHome();
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) bombPressed = true; }
    if (e.code === 'Enter' && g.tutorial && !e.repeat) { e.preventDefault(); g.press(); }
    if (e.code === 'Escape' || e.code === 'KeyP') pause();
  });
  addEventListener('keyup', e => keys.delete(KEY[e.code]));

  // 相對拖曳：手指放哪都行，不會蓋住自己
  const area = $('game');
  area.addEventListener('pointerdown', e => {
    if (e.target.closest('button, #view') || drag.id !== null || !playing()) return;
    Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
    area.setPointerCapture(e.pointerId);
  });
  area.addEventListener('pointermove', e => {
    if (e.pointerId !== drag.id) return;
    // 手指移動換成地面上的移動。地面是斜的，所以上下要多走一些
    const k = P(g.player.x, g.player.y, 0)[2] / 1.25;
    const [wx, wy] = LA.toGround(cam.V, (e.clientX - drag.x) / k, -(e.clientY - drag.y) / k / cam.S);
    drag.dx += wx; drag.dy += wy;
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const drop = e => { if (e.pointerId === drag.id) clearInput(); };
  area.addEventListener('pointerup', drop); area.addEventListener('pointercancel', drop);
  area.addEventListener('contextmenu', e => e.preventDefault());
  const clearInput = () => { keys.clear(); Object.assign(drag, { id: null, dx: 0, dy: 0 }); bombPressed = false; };

  // 視角：拖曳矩陣 V，或按 Q E R F。跟移動用的是不同手指、不同按鍵
  function look(yaw, tilt) {
    const t = Math.max(0.44, Math.min(Math.PI / 2, want.tilt + tilt));      // 25 度到正上方
    if (g?.tutorial) g.turned += Math.abs(yaw) + Math.abs(t - want.tilt);
    want.yaw += yaw; want.tilt = t;
  }
  function lookHome() { want.yaw = Math.round(cam.yaw / (2 * Math.PI)) * 2 * Math.PI; want.tilt = HOME.tilt; }
  const pad = $('view'), grip = { id: null, x: 0, y: 0, far: 0 };
  pad.addEventListener('pointerdown', e => {
    if (grip.id !== null) return;
    Object.assign(grip, { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }); pad.setPointerCapture(e.pointerId);
  });
  pad.addEventListener('pointermove', e => {
    if (e.pointerId !== grip.id) return;
    const dx = e.clientX - grip.x, dy = e.clientY - grip.y;
    grip.x = e.clientX; grip.y = e.clientY; grip.far += Math.abs(dx) + Math.abs(dy);
    if (grip.far > 6) look(dx * 0.012, dy * 0.009);
  });
  pad.addEventListener('pointerup', e => { if (e.pointerId === grip.id) { grip.id = null; if (grip.far <= 6) lookHome(); } });
  pad.addEventListener('pointercancel', e => { if (e.pointerId === grip.id) grip.id = null; });

  // pointerdown 才能在另一隻手指拖曳時立刻反應；click 留給鍵盤與輔助工具
  $('bomb').addEventListener('pointerdown', () => { bombPressed = true; });
  $('bomb').addEventListener('click', e => { if (e.detail === 0) bombPressed = true; e.currentTarget.blur(); });
  $('act').addEventListener('click', e => { e.currentTarget.blur(); if (playing() && g.tutorial) g.press(); });
  $('pause').addEventListener('click', pause);
  addEventListener('blur', () => pause());
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  const playing = () => g && g.state === 'play' && !paused;
  function readInput() {
    const has = k => keys.has(k) ? 1 : 0;
    const [mx, my] = LA.toGround(cam.V, has('r') - has('l'), has('u') - has('d'));
    const i = { mx, my, slow: keys.has('slow'), dx: drag.dx, dy: drag.dy, bomb: bombPressed };
    bombPressed = false;
    return i;
  }

  /* ---------- 聲音 ---------- */
  let ac = null;
  function beep(f0, f1, dur, vol, type = 'triangle') {
    if (!sound || !ac) return;
    const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur);
  }
  function wakeAudio() {
    try { ac ??= new AudioContext(); ac.resume(); } catch { /* 沒有聲音也能玩 */ }
  }
  const SOUND = {
    charge: () => beep(180, 360, 0.6, 0.05), cast: () => beep(420, 110, 0.5, 0.13),
    aim: () => beep(110, 700, 1.2, 0.08, 'sawtooth'), beam: () => beep(900, 60, 0.55, 0.16, 'sawtooth'),
    hit: () => beep(300, 50, 0.35, 0.25, 'square'), block: () => beep(700, 1100, 0.2, 0.12),
    zero: () => beep(800, 40, 0.5, 0.2), pick: () => beep(440, 880, 0.35, 0.12), win: () => beep(330, 990, 0.9, 0.16),
  };

  /* ---------- 旁白 ---------- */
  const memo = {};
  function narrate(kind) {
    if (g.tutorial) return;
    if (g.phase > 0) return say('');
    if (g.cycle === 0) {
      const n = g.steps.filter(s => s[0] === 'cast').length;
      if (kind === 'charge') say(n === g.cfg.casts ? 'BOSS 要拿 A 乘每顆子彈。虛線圈是它們要去的地方' : '同一個 A，再乘一次');
      if (kind === 'gap') say(n === g.cfg.casts - 1 ? '落到地面的子彈才碰得到你' : '子彈往同一條線擠');
      if (kind === 'aim') say('看出是哪條線了嗎？離開它');
      if (kind === 'rest') say('那條線就是主特徵向量的方向。這一局都是它');
      return;
    }
    if (g.cycle === 1 && kind === 'spawn') return say('靠近 BOSS，傷害較高');
    if (kind === 'charge') say('');
  }
  const say = t => { if (memo.say !== t) { memo.say = t; $('say').textContent = t; } };

  /* ---------- 面板 ---------- */
  const num = (v, n = 2) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(n);
  const vec = u => `(${u.map(c => num(c)).join(', ')})`;
  const put = (id, html) => { if (memo[id] !== html) { memo[id] = html; $(id).innerHTML = html; } };
  function hud() {
    put('phase', g.tutorial ? `教學 ${g.number} / ${g.total}` : `第 ${g.phase + 1} / ${PHASES.length} 階段`);
    if (g.tutorial) say(g.text);
    const act = g.tutorial ? g.button : '';
    if (memo.act !== act) { memo.act = act; $('act').hidden = !act; $('act').textContent = act; }
    put('A', g.A.map(v => `<span>${num(v, 1)}</span>`).join(''));
    put('V', cam.V.map(v => `<span>${num(Math.abs(v) < 0.005 ? 0 : v)}</span>`).join(''));
    pad.classList.toggle('mark', g.lesson?.id === 'view');
    put('eigen', g.revealed
      ? `λ = ${g.eig.map(e => num(e.value)).join('、')}<br>v₁ = ${vec(g.eig[0].vector)}`
      : 'λ = ？<br>v₁ = ？');
    put('hp', Array.from({ length: g.maxHp }, (_, i) => `<i class="${i < g.hp ? 'on' : ''}"></i>`).join('')
      + '<i class="shield"></i>'.repeat(g.shield));
    $('hp').ariaLabel = `生命 ${g.hp} / ${g.maxHp}`;
    put('mods', UPGRADES.filter(u => g.taken[u.id]).map(u => u.name + (g.taken[u.id] > 1 ? ` ×${g.taken[u.id]}` : '')).join('<br>'));
    put('bombs', String(g.bombs));
    $('bomb').disabled = g.bombs <= 0;
    $('bossbar').firstElementChild.style.transform = `scaleX(${g.bossHp / g.cfg.hp})`;
  }

  /* ---------- 繪圖：把三維的點投影到紙上，再用鉛筆線畫。只有紙色和鉛筆色 ---------- */
  const C = { ink: '#1b1b1b', paper: '#ffffff' };
  let sprites = null, grain = null, boil = 0;

  const resize = () => {
    const w = cv.clientWidth; if (!w) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    size = w;
    cv.width = cv.height = Math.round(w * dpr);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    makeSprites();
  };
  function readTheme() {
    const s = getComputedStyle(document.documentElement);
    C.ink = s.getPropertyValue('--ink').trim(); C.paper = s.getPropertyValue('--paper').trim();
    if (size) makeSprites();
  }

  // 相機：x 先乘視角矩陣 V，得到（右, 上, 朝向觀眾），再按遠近縮放
  const DIST = 3.6, MID = 0.12;                          // 看著原點上方一點
  const cam = { ...HOME, V: LA.view(HOME.yaw, HOME.tilt), zoom: 1, mid: 0, S: 1 };
  const want = { ...HOME };
  function setView(yaw, tilt) {
    cam.yaw = yaw; cam.tilt = tilt; cam.V = LA.view(yaw, tilt); cam.S = Math.sin(tilt);
    // 轉到斜角時地板比較寬，縮放到剛好放得下
    let w = 0, lo = 0, hi = 0;
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const [k, z] of [[1.06, 0], [0.6, 0.8]]) {
      const [a, b, c] = LA.mul(cam.V, x * k, y * k, z - MID), d = DIST - c;
      w = Math.max(w, Math.abs(a / d)); lo = Math.min(lo, b / d); hi = Math.max(hi, b / d);
    }
    cam.zoom = Math.min(0.48 / w, 0.86 / (hi - lo)); cam.mid = 0.97 + lo * cam.zoom;
  }
  setView(HOME.yaw, HOME.tilt);
  // 回傳 [畫面 x, 畫面 y, 每單位幾像素, 離相機多遠]
  function P(x, y, z) {
    const [a, b, c] = LA.mul(cam.V, x, y, z - MID), d = DIST - c, k = size * cam.zoom / d;
    return [size / 2 + a * k, size * cam.mid - b * k, k, d];
  }

  // 固定的亂數：同一個 seed 每次抖得一樣，線才不會閃
  const h = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
  // 手畫的線：兩端和中間各偏一點
  function sk(c, x1, y1, x2, y2, seed, amp = 1.2) {
    const mx = (x1 + x2) / 2 + h(seed) * amp * 1.6, my = (y1 + y2) / 2 + h(seed + 1) * amp * 1.6;
    c.moveTo(x1 + h(seed + 2) * amp, y1 + h(seed + 3) * amp);
    c.quadraticCurveTo(mx, my, x2 + h(seed + 4) * amp, y2 + h(seed + 5) * amp);
  }
  // 手畫的圓：頭尾不接在同一點。squash 把它壓扁
  function ring(c, x, y, r, seed, amp = 0.05, squash = 1) {
    const a0 = h(seed) * 3, n = Math.max(14, Math.round(r * 0.6));
    for (let i = 0; i <= n + 1; i++) {
      const a = a0 + i / n * Math.PI * 2, q = r * (1 + h(seed + i + 1) * amp);
      c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q * squash);
    }
  }
  // 在圓裡塗排線。from 是從哪裡開始塗（-1 整個塗滿，0 只塗一半）
  function hatch(c, x, y, r, gap, ang, seed, from = -1) {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    for (let d = from * r + gap / 2; d < r; d += gap) {
      const l = Math.sqrt(r * r - d * d);
      sk(c, x + ca * -l - sa * d, y + sa * -l + ca * d, x + ca * l - sa * d, y + sa * l + ca * d, seed + d, gap * 0.25);
    }
  }
  const pen = (c, w, a = 1) => { c.strokeStyle = C.ink; c.lineWidth = w; c.globalAlpha = a; c.lineCap = c.lineJoin = 'round'; };
  const seg3 = (a, b, seed, amp) => { const p = P(...a), q = P(...b); sk(cx, p[0], p[1], q[0], q[1], seed, amp); };
  const poly = pts => { cx.beginPath(); for (const p of pts) cx.lineTo(p[0], p[1]); cx.closePath(); };

  // 子彈數量多，先畫好幾顆再貼上去
  function makeSprites() {
    const r = Math.max(5, size * 0.013), pad = r * 1.7, make = fn => {
      const c = document.createElement('canvas'), q = c.getContext('2d');
      c.width = c.height = Math.ceil(pad * 2 * dpr * 1.3); const k = c.width / (pad * 2);
      q.setTransform(k, 0, 0, k, c.width / 2, c.width / 2);
      fn(q); return c;
    };
    const halo = q => { q.fillStyle = C.paper; q.beginPath(); q.arc(0, 0, r * 1.25, 0, 7); q.fill(); };
    const outline = (q, i) => { pen(q, Math.max(1, r * 0.2)); q.beginPath(); ring(q, 0, 0, r, i * 31); ring(q, 0, 0, r * 1.02, i * 31 + 17); q.stroke(); };
    // 低的：碰得到人，塗黑，左上留一點光
    const low = [0, 1, 2, 3].map(i => make(q => {
      halo(q); q.fillStyle = C.ink; q.globalAlpha = 0.72; q.beginPath(); q.arc(0, 0, r * 0.97, 0, 7); q.fill();
      pen(q, Math.max(1, r * 0.3)); q.beginPath(); hatch(q, 0, 0, r * 0.9, r * 0.4, -0.8, i * 9); q.stroke();
      q.globalAlpha = 0.9; q.fillStyle = C.paper; q.beginPath(); q.ellipse(-r * 0.36, -r * 0.4, r * 0.27, r * 0.17, -0.8, 0, 7); q.fill();
      outline(q, i);
    }));
    // 高的：碰不到人，只在右下塗陰影
    const high = [0, 1, 2, 3].map(i => make(q => {
      halo(q); pen(q, Math.max(0.8, r * 0.14), 0.8); q.beginPath(); hatch(q, 0, 0, r * 0.95, r * 0.3, -0.8, i * 9, 0.1); q.stroke(); outline(q, i);
    }));
    const ghost = make(q => { pen(q, 1.2, 0.65); q.setLineDash([3, 3]); q.beginPath(); ring(q, 0, 0, r, 5); q.stroke(); });
    const shadow = make(q => { pen(q, Math.max(1, r * 0.22), 0.75); q.beginPath(); hatch(q, 0, 0, r * 0.95, r * 0.42, 0, 4); q.stroke(); });
    sprites = { low, high, ghost, shadow, pad, r, k0: size * 1.26 / DIST };
    // 紙的顆粒：從鉛筆線上挖掉一些點
    const n = 160, t = document.createElement('canvas'), q = t.getContext('2d'), im = q.createImageData(n, n);
    t.width = t.height = n;
    for (let i = 3; i < im.data.length; i += 4) im.data[i] = Math.random() ** 2.2 * 190;
    q.putImageData(im, 0, 0); grain = cx.createPattern(t, 'repeat');
  }
  function stamp(s, [x, y, k], scale = 1, squash = 1) {
    const w = sprites.pad * k / sprites.k0 * scale;
    cx.drawImage(s, x - w, y - w * squash, w * 2, w * 2 * squash);
  }

  // 地板格線和一個方框，都跟著矩陣變形：看得到整個空間被 A 帶走
  function drawSpace(M) {
    const E = 1.03, T = -0.07, floor = [[-E, -E], [E, -E], [E, E], [-E, E]];
    cx.save(); poly(floor.map(p => P(...p, 0))); cx.clip();
    const line = (a, b, seed) => {                       // 變形後可能伸到相機後面，先裁到場地附近
      const p = LA.mul(M, ...a), q = LA.mul(M, ...b), k = v => Math.min(1, 1.6 / Math.max(Math.abs(v[0]), Math.abs(v[1]), 1e-6));
      const m = p.map((v, i) => (v + q[i]) / 2), cut = v => { const d = v.map((c, i) => c - m[i]), s = Math.min(1, k(d)); return m.map((c, i) => c + d[i] * s); };
      if (Math.abs(m[0]) < 1.6 && Math.abs(m[1]) < 1.6) seg3(cut(p), cut(q), seed, 1.3);
    };
    pen(cx, 1, 0.22); cx.beginPath();
    for (let i = -8; i <= 8; i++) if (i) { line([i / 4, -2, 0], [i / 4, 2, 0], i * 7); line([-2, i / 4, 0], [2, i / 4, 0], i * 7 + 200); }
    cx.stroke();
    pen(cx, 1.4, 0.55); cx.beginPath();
    for (const s of [400, 420]) { line([0, -2, 0], [0, 2, 0], s); line([-2, 0, 0], [2, 0, 0], s + 7); }
    cx.stroke(); cx.restore();
    // 地板是一塊有厚度的板子，只畫朝向觀眾的側面
    pen(cx, 1.8, 0.9); cx.beginPath();
    for (let i = 0; i < 4; i++) for (const j of [0, 60]) seg3([...floor[i], 0], [...floor[(i + 1) % 4], 0], i * 11 + j, 1.4);
    const eyeAt = [cam.V[6] * DIST, cam.V[7] * DIST], sides = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const seen = sides.map(n => eyeAt[0] * n[0] + eyeAt[1] * n[1] > E);
    seen.forEach((v, i) => { if (!v) return; const a = floor[i], b = floor[(i + 1) % 4]; seg3([...a, T], [...b, T], i + 71); seg3([...a, 0], [...a, T], i + 73); seg3([...b, 0], [...b, T], i + 79); });
    cx.stroke();
    pen(cx, 1, 0.45); cx.beginPath();
    seen.forEach((v, i) => { if (!v) return; const a = floor[i], b = floor[(i + 1) % 4]; for (let t = 0; t < 1; t += 0.017) { const m = q => a.map((c, k) => c + (b[k] - c) * q); seg3([...m(t), 0], [...m(Math.min(1, t + 0.01)), T], t * 190 + i, 0.6); } });
    cx.stroke();
    if (M !== LA.I) {                                    // 乘矩陣時才畫方框
      const H = 0.8, q = [[-.8, -.8], [.8, -.8], [.8, .8], [-.8, .8]];
      pen(cx, 1.3, 0.5); cx.setLineDash([6, 5]); cx.beginPath();
      q.forEach((p, i) => { const n = q[(i + 1) % 4]; for (const z of [0, H]) seg3(LA.mul(M, ...p, z), LA.mul(M, ...n, z), i, 0.5); seg3(LA.mul(M, ...p, 0), LA.mul(M, ...p, H), i + 9, 0.5); });
      cx.stroke(); cx.setLineDash([]);
    }
    cx.globalAlpha = 1;
  }

  const reach = u => 1.03 / Math.max(Math.abs(u[0]), Math.abs(u[1]));
  function drawLine(u, dash) {
    const t = reach(u);
    pen(cx, 2, 0.85); cx.setLineDash(dash); cx.beginPath(); seg3([-t * u[0], -t * u[1], 0], [t * u[0], t * u[1], 0], 3); cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1;
  }

  // 光束：沿著線立起來的一道牆，來回塗黑
  function drawBeam(u, half, k) {
    const t = reach(u), H = 0.2 * (1 - k * 0.3), n = [-u[1], u[0]], a = 1 - k * 0.4;
    const at = (s, d, z) => P(u[0] * s + n[0] * d, u[1] * s + n[1] * d, z);
    const front = at(0, half, 0)[3] < at(0, -half, 0)[3] ? half : -half, end = at(t, 0, 0)[3] < at(-t, 0, 0)[3] ? t : -t;
    const faces = [[at(-t, -half, H), at(t, -half, H), at(t, half, H), at(-t, half, H)], [at(-t, front, 0), at(t, front, 0), at(t, front, H), at(-t, front, H)],
      [at(end, -half, 0), at(end, half, 0), at(end, half, H), at(end, -half, H)]];
    faces.forEach((f, i) => {
      poly(f); cx.fillStyle = C.paper; cx.globalAlpha = 1; cx.fill();
      cx.fillStyle = C.ink; cx.globalAlpha = (i ? 0.75 : 0.42) * a; cx.fill();
    });
    pen(cx, Math.max(1.6, size * 0.005), 0.85 * a); cx.beginPath();
    for (let i = 0, s = -t; s < t; i++, s += 0.025) { const p = at(s + h(i + boil) * 0.01, (i % 2 ? 1 : -1) * half * (0.93 + h(i * 3 + boil) * 0.07), H); cx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }
    cx.stroke();
    pen(cx, 2.2); cx.beginPath();
    for (const f of faces) f.forEach((p, i) => { const q = f[(i + 1) % 4]; sk(cx, p[0], p[1], q[0], q[1], i * 5 + boil, 1.3); });
    cx.stroke(); cx.globalAlpha = 1;
  }

  // 一個方塊：o 是中心，ex ey ez 是三個半邊的向量。只畫看得到的面，側面加排線
  function box(o, ex, ey, ez, seed) {
    const at = (a, b, c) => P(...o.map((v, i) => v + ex[i] * a + ey[i] * b + ez[i] * c));
    const F = [];
    for (const s of [-1, 1]) {
      F.push([[s, -s, -1], [s, s, -1], [s, s, 1], [s, -s, 1], 1], [[s, s, -1], [-s, s, -1], [-s, s, 1], [s, s, 1], 0], [[-1, -s, s], [1, -s, s], [1, s, s], [-1, s, s], 2]);
    }
    for (const [a, b, c, d, side] of F) {
      const q = [a, b, c, d].map(p => at(...p));
      if ((q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) >= 0) continue;
      poly(q); cx.fillStyle = C.paper; cx.globalAlpha = 1; cx.fill();
      if (side < 2) {
        pen(cx, 1, side ? 0.8 : 0.45); cx.beginPath();
        const n = Math.max(2, Math.round(Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]) / (side ? 3 : 5)));
        for (let i = 1; i < n; i++) { const m = (u, v, j) => u[j] + (v[j] - u[j]) * i / n; sk(cx, m(q[0], q[3], 0), m(q[0], q[3], 1), m(q[1], q[2], 0), m(q[1], q[2], 1), seed + i, 0.5); }
        cx.stroke();
      }
      pen(cx, Math.max(1.4, size * 0.0032)); cx.beginPath();
      q.forEach((p, i) => { const n = q[(i + 1) % 4]; sk(cx, p[0], p[1], n[0], n[1], seed + i * 3 + boil * 40, 0.8); }); cx.stroke();
    }
    cx.globalAlpha = 1;
  }

  // BOSS：一對立體的矩陣括號夾著一顆眼珠，轉身面向玩家
  function drawBoss(look, squeeze, mad, lift) {
    const a = Math.atan2(look[1], look[0]), f = [Math.cos(a), Math.sin(a), 0], r = [-f[1], f[0], 0];
    const Z = 0.24 + lift, w = 0.15 - squeeze * 0.045, H = 0.17, T = 0.02, D = 0.035;
    const mix = (x, y, z) => [r[0] * x + f[0] * y, r[1] * x + f[1] * y, Z + z];
    const parts = [];
    for (const s of [-1, 1]) {
      parts.push([mix(s * w, 0, 0), T, H]);
      for (const v of [-1, 1]) parts.push([mix(s * (w - 0.045), 0, v * (H - T)), 0.027, T]);
    }
    const draw = parts.map((p, i) => ({ d: P(...p[0])[3], go: () => box(p[0], r.map(v => v * p[1]), f.map(v => v * D), [0, 0, p[2]], i * 13) }));
    draw.push({ d: P(0, 0, Z)[3], go: () => {
      const [x, y, k] = P(0, 0, Z), R = 0.092 * k, b = boil * 40, g0 = P(f[0] * 0.06, f[1] * 0.06, Z);
      cx.fillStyle = C.paper; cx.beginPath(); cx.arc(x, y, R * 1.06, 0, 7); cx.fill();
      pen(cx, Math.max(0.9, R * 0.045), 0.7); cx.beginPath(); hatch(cx, x, y, R * 0.98, R * 0.16, -0.8, 60, mad ? -0.9 : 0.2); cx.stroke();
      if (mad) { cx.beginPath(); hatch(cx, x, y, R * 0.98, R * 0.16, 0.8, 90, -0.2); cx.stroke(); }
      const ex = x + (g0[0] - x) * 0.7, ey = y + (g0[1] - y) * 0.7;
      cx.globalAlpha = 1; cx.fillStyle = C.paper; cx.beginPath(); cx.arc(ex, ey, R * 0.62, 0, 7); cx.fill();
      pen(cx, Math.max(1.4, R * 0.07)); cx.beginPath(); ring(cx, x, y, R, b + 3, 0.02); ring(cx, x, y, R * 1.02, b + 23, 0.02); ring(cx, ex, ey, R * 0.62, b + 9, 0.03); cx.stroke();
      cx.fillStyle = C.ink; cx.font = `700 ${R * (mad ? 1.15 : 0.98)}px "LXGW WenKai TC", serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText('λ', ex, ey + R * 0.04);
      pen(cx, Math.max(2.4, R * 0.13)); cx.beginPath();                   // 眉毛
      for (const s of [-1, 1]) sk(cx, ex + s * R * 0.1, ey - R * (mad ? 0.5 : 0.62), ex + s * R * 0.6, ey - R * 0.84, b + s, 0.6);
      cx.stroke();
    } });
    draw.sort((p, q) => q.d - p.d).forEach(p => p.go());
  }

  // 玩家：一架紙飛機，機頭朝向原點。留白、粗框，和塗黑的子彈分開
  function drawPlayer(p, now) {
    if (g.inv > 0 && g.state === 'play' && Math.floor(now / 90) % 2) return;
    const d = Math.hypot(p.x, p.y) || 1, f = [-p.x / d, -p.y / d], r = [-f[1], f[0]], L = 0.062;
    const at = (a, b, z) => P(p.x + (f[0] * a + r[0] * b) * L, p.y + (f[1] * a + r[1] * b) * L, z);
    const nose = at(1.5, 0, 0.05), lw = at(-1, 1, 0.075), rw = at(-1, -1, 0.075), keel = at(-0.8, 0, 0.012);
    if (g.shield > 0) {
      pen(cx, 1.8); cx.beginPath(); const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => P(p.x + a * 0.1, p.y + b * 0.1, 0));
      q.forEach((a, i) => { const b = q[(i + 1) % 4]; sk(cx, a[0], a[1], b[0], b[1], i * 9 + boil); }); cx.stroke();
    }
    const wings = [[nose, lw, keel], [nose, rw, keel]];
    cx.lineJoin = 'round'; cx.globalAlpha = 1;
    for (const w of wings) { poly(w); cx.strokeStyle = cx.fillStyle = C.paper; cx.lineWidth = 7; cx.stroke(); cx.fill(); }
    wings.forEach((w, i) => {
      if (i) {                                                           // 一邊的翅膀有陰影
        pen(cx, 1, 0.6); cx.beginPath();
        for (let t = 0.15; t < 1; t += 0.14) { const m = (a, b, j) => a[j] + (b[j] - a[j]) * t; sk(cx, m(nose, w[1], 0), m(nose, w[1], 1), m(nose, w[2], 0), m(nose, w[2], 1), t * 50, 0.3); }
        cx.stroke();
      }
      pen(cx, Math.max(2, size * 0.0042)); cx.beginPath();
      w.forEach((a, j) => { const b = w[(j + 1) % 3]; sk(cx, a[0], a[1], b[0], b[1], i * 20 + j * 7 + boil, 0.6); }); cx.stroke();
    });
    const c = P(p.x, p.y, 0.03), q = Math.max(2.6, PLAYER_R * g.mods.size * c[2]);
    cx.fillStyle = C.paper; cx.beginPath(); cx.arc(c[0], c[1], q + 1.8, 0, 7); cx.fill();
    cx.fillStyle = C.ink; cx.beginPath(); cx.arc(c[0], c[1], q, 0, 7); cx.fill();
  }

  function draw(now) {
    if (!g || !size || !sprites) return;
    boil = calm.matches ? 0 : Math.floor(now / 170) % 4;                   // 每 0.17 秒重描一次
    if (Math.abs(want.yaw - cam.yaw) + Math.abs(want.tilt - cam.tilt) > 1e-4) {
      const e = calm.matches ? 1 : 0.25; setView(cam.yaw + (want.yaw - cam.yaw) * e, cam.tilt + (want.tilt - cam.tilt) * e);
    }
    cx.clearRect(0, 0, size, size);
    cx.save();
    if (shake > 0 && !calm.matches) cx.translate((Math.random() - 0.5) * shake * 12, (Math.random() - 0.5) * shake * 12);
    drawSpace(g.M);

    const k = Math.min(1, g.t / g.dur) || 0, u = g.line, st = g.step_;
    if (st === 'aim' && (g.mods.preview || (!g.tutorial && g.phase === 0 && g.cycle === 0 && k > 0.35))) drawLine(u, [12, 9]);
    if (st === 'rest' || (g.casts === 4 && st === 'idle')) drawLine(u, []);
    if (st === 'aim') {                                                    // 蓄力圈往內收，不透露方向
      const c = P(0, 0, 0), R = (BOSS_R + (1 - k) * 0.5) * c[2];
      pen(cx, 2.2); cx.beginPath(); for (const j of [0, 40]) ring(cx, c[0], c[1], R, j + boil, 0.012, cam.S); cx.stroke();
    }
    if (g.target) {                                                        // 教學的目的地
      const c = P(...g.target, 0);
      pen(cx, 2.4); cx.beginPath(); for (const j of [0, 40]) ring(cx, c[0], c[1], 0.13 * c[2], j + boil, 0.03, cam.S); cx.stroke();
      const b = (calm.matches ? 0 : Math.sin(now / 200) * 0.02) + 0.12, tip = P(...g.target, b), top = P(...g.target, b + 0.17);
      cx.beginPath(); sk(cx, top[0], top[1], tip[0], tip[1], 5, 0.6); sk(cx, tip[0], tip[1], tip[0] - 7, tip[1] - 9, 8, 0.6); sk(cx, tip[0], tip[1], tip[0] + 7, tip[1] - 9, 12, 0.6); cx.stroke();
    }

    // 影子：子彈在地面的位置。越高越淡
    const dots = g.bullets.map((b, i) => ({ b, i, p: P(b.x, b.y, b.z) }));
    for (const { b } of dots) if (b.arm <= 0 || g.tutorial) { cx.globalAlpha = Math.max(0.25, 1 - b.z); stamp(sprites.shadow, P(b.x, b.y, 0), 1.05, cam.S * 0.8); }
    const bs = P(0, 0, 0); cx.globalAlpha = 0.8; stamp(sprites.shadow, bs, BOSS_R * 1.1 * sprites.k0 / sprites.r, cam.S);
    const ps = P(g.player.x, g.player.y, 0); cx.globalAlpha = 0.7; stamp(sprites.shadow, ps, 0.055 * sprites.k0 / sprites.r, cam.S);
    pen(cx, 1, 0.3); cx.beginPath();                                       // 從空中垂到影子
    for (const { b, p } of dots) if (b.z > REACH && b.arm <= 0) { const q = P(b.x, b.y, 0); cx.moveTo(p[0], p[1]); cx.lineTo(q[0], q[1]); }
    cx.stroke();
    if (st === 'cast') {                                                   // 從出發點拉一條線
      pen(cx, Math.max(1.1, sprites.r * 0.22), 0.4); cx.beginPath();
      for (const { b, i, p } of dots) { const q = P(b.qx, b.qy, b.qz); sk(cx, q[0], q[1], p[0], p[1], i * 7, 1); } cx.stroke();
    }
    if (st === 'beam') drawBeam(u, g.cfg.beam, k);
    pen(cx, 1.6, 0.75); cx.beginPath();                                    // 玩家的攻擊是短線
    for (const s of g.shots) { const a = P(s.x, s.y, 0.1), b = P(s.x - s.vx * 0.016, s.y - s.vy * 0.016, 0.1); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); }
    cx.stroke(); cx.globalAlpha = 1;

    cx.globalCompositeOperation = 'destination-out'; cx.fillStyle = grain; cx.fillRect(-20, -20, size + 40, size + 40);
    cx.globalCompositeOperation = 'source-over';

    // 子彈、BOSS、玩家畫在顆粒之後，保持清楚。遠的先畫
    if (g.showPreview) for (const b of g.bullets) stamp(sprites.ghost, P(...LA.mul(g.A, b.qx, b.qy, b.qz)));
    const mad = st === 'aim' || st === 'beam' || st === 'cast', lift = calm.matches ? 0 : Math.sin(now / 500) * 0.012;
    const things = dots.map(({ b, i, p }) => ({ d: p[3], go() {
      if (b.arm > 0) { pen(cx, 1.3); cx.beginPath(); ring(cx, p[0], p[1], sprites.r * p[2] / sprites.k0 * (1 + b.arm), i * 5); cx.stroke(); }
      else stamp(sprites[b.z < REACH ? 'low' : 'high'][i % 4], p);
    } }));
    things.push({ d: P(0, 0, 0.1)[3], go: () => drawBoss(eye, st === 'charge' ? k : st === 'cast' ? 1 - k : 0, mad, lift) });
    if (g.collapse) { const s = 1 - g.collapse.t; g.collapse.points.forEach(([x, y, z], i) => { const p = P(x * s, y * s, z * s); things.push({ d: p[3], go: () => stamp(sprites.low[i % 4], p) }); }); }
    things.sort((a, b) => b.d - a.d).forEach(t => t.go());

    pen(cx, 1.6); cx.beginPath();
    for (const p of sparks) { const a = P(p.x, p.y, 0.14), b = P(p.x - p.vx * 0.05 * p.life, p.y - p.vy * 0.05 * p.life, 0.14); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); }
    cx.stroke();
    drawPlayer(g.player, now);
    cx.restore();
  }

  /* ---------- 主迴圈 ---------- */
  let last = 0, acc = 0;
  const STEP = 1 / 120;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!g) return;
    if (playing()) {
      const on = k => keys.has(k) ? dt * 1.8 : 0;
      if (on('yaw+') || on('yaw-') || on('tilt+') || on('tilt-')) look(on('yaw+') - on('yaw-'), (on('tilt+') - on('tilt-')) * 0.6);
      acc += dt;
      while (acc >= STEP && g.state === 'play') {
        const [mx, my] = g.update(STEP, readInput());
        // 扣掉走完的部分；貼牆時丟掉剩下的，反向拖才會立刻動
        if (drag.dx || drag.dy) {
          drag.dx = Math.abs(g.player.x) >= 0.98 && mx === 0 ? 0 : drag.dx - mx;
          drag.dy = Math.abs(g.player.y) >= 0.98 && my === 0 ? 0 : drag.dy - my;
        }
        acc -= STEP;
      }
      handleEvents();
      const { x, y } = g.player, r = Math.hypot(x, y) || 1;
      eye = [eye[0] + (x / r - eye[0]) * 0.1, eye[1] + (y / r - eye[1]) * 0.1];
      shake = Math.max(0, shake - dt * 3);
      for (const p of sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 4; }
      sparks = sparks.filter(p => p.life > 0);
      hud();
    }
    draw(now);
  }

  function handleEvents() {
    const list = g.events; g.events = [];
    for (const e of list) {
      SOUND[e.type]?.();
      if (e.type === 'spark') { const a = Math.random() * 7; sparks.push({ x: e.x, y: e.y, vx: Math.cos(a) * 0.5, vy: Math.sin(a) * 0.5, life: 1 }); }
      else if (e.type === 'hit' || e.type === 'zero') shake = 1;
      else if (e.type === 'beam') shake = 0.6;
      if (e.type === 'pick' && g.state === 'pick') showPick();
      else if (e.type === 'done') showReady();
      else if (e.type === 'win' || e.type === 'lose') showEnd(e.type === 'win');
      else narrate(e.type);
    }
  }

  /* ---------- 選單 ---------- */
  let demoStop = null;
  function card(html, focus) {
    demoStop?.(); demoStop = null; clearInput();
    $('card').innerHTML = html; $('veil').hidden = false; $('veil').scrollTop = 0;
    if (focus) $('card').querySelector(focus).focus();
  }
  const hide = () => { demoStop?.(); demoStop = null; $('veil').hidden = true; last = performance.now(); acc = 0; };
  const root = document.documentElement, night = matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : night.matches;
  const inkName = () => isDark() ? '改成白底黑字' : '改成黑底白字';
  const soundBtn = () => `<button id="snd">聲音：${sound ? '開' : '關'}</button><button id="ink">${inkName()}</button>`;
  $('card').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    wakeAudio();
    if (b.id === 'snd') { sound = !sound; store.set('mute', sound ? '0' : '1'); b.textContent = `聲音：${sound ? '開' : '關'}`; }
    else if (b.id === 'ink') { root.dataset.theme = isDark() ? 'light' : 'dark'; store.set('theme', root.dataset.theme); }
    else if (b.id === 'start') start();
    else if (b.id === 'learn') learn();
    else if (b.id === 'resume') resume();
    else if (b.dataset.i) pick(+b.dataset.i);
  });

  function start() {
    const first = !store.get('played'); store.set('played', '1'); store.set('learned', '1');
    begin(new Game((Math.random() * 2 ** 32) >>> 0, { firstRun: first }));
  }
  const learn = () => begin(new Tut.Tutorial({ touch: matchMedia('(pointer: coarse)').matches }));
  function begin(game) {
    g = game;
    paused = false; sparks = []; shake = 0; say(''); hide(); hud();
  }
  function pause() {
    if (!playing()) return;
    paused = true;
    card(`<h2>暫停</h2><p>方向鍵或 WASD 移動，Shift 慢走，空白鍵用零矩陣。<br>Q、E、R、F 轉視角，C 回正。<br>觸控：在畫面任何地方拖曳來移動，拖曳矩陣 V 轉視角。<br>攻擊是自動的。</p>
      <div class="row"><button id="resume" class="go">繼續</button>${g.tutorial ? '<button id="start">跳過教學</button>' : '<button id="start">重開一局</button><button id="learn">教學</button>'}${soundBtn()}</div>`, '#resume');
  }
  function resume() { paused = false; hide(); }

  function showReady() {
    say('');
    card(`<h2>教學結束</h2><p>接下來是正式的。矩陣每局都不同，BOSS 有 ${PHASES.length} 個階段，你有 4 格生命。</p>
      <p>第一波還會畫出線在哪裡，之後要自己看。</p>
      <div class="row"><button id="start" class="go">開打</button><button id="learn">再學一次</button></div>`, '#start');
  }

  function showPick() {
    hud(); say('');
    card(`<h2>第 ${g.phase + 1} 階段結束，選一項</h2><div class="picks">${g.choices.map((u, i) =>
      `<button data-i="${i}"><i>${u.math.replace('<', '&lt;')}</i><b>${u.name}</b><span>${u.text}</span></button>`).join('')}</div>`, '');
  }
  function pick(i) {
    if (g?.state !== 'pick' || !g.choices[i]) return;
    g.choose(i); hide(); hud();
  }

  function showEnd(win) {
    hud(); say('');
    const [p, q, w] = g.eig, s = Math.round(g.time), best = +store.get('best') || 0;
    if (win && (!best || s < best)) store.set('best', s);
    const why = { beam: '最後一擊：站在主特徵向量的線上', bullet: '最後一擊：子彈', boss: '最後一擊：撞到 BOSS' }[g.lastHit];
    const flip = p.value < 0 ? '<p>λ₁ 是負的，所以每乘一次，子彈就換到原點的另一邊。</p>'
      : q.value < 0 ? '<p>λ₂ 是負的，所以每乘一次，子彈就翻到線的另一側。</p>' : '';
    card(`<h2>${win ? '打贏了' : `倒在第 ${g.phase + 1} 階段`}</h2>${win ? '' : `<p>${why}</p>`}
      <dl class="facts"><dt>矩陣</dt><dd class="m">${g.A.map(v => `<span>${num(v, 1)}</span>`).join('')}</dd>
      <dt>λ₁，v₁</dt><dd>${num(p.value)}，${vec(p.vector)}</dd><dt>λ₂，v₂</dt><dd>${num(q.value)}，${vec(q.vector)}</dd><dt>λ₃，v₃</dt><dd>${num(w.value)}，${vec(w.vector)}</dd>
      <dt>時間</dt><dd>${s} 秒${win && best ? `（最快 ${Math.min(best, s)} 秒）` : ''}</dd><dt>中彈</dt><dd>${g.hits} 次</dd></dl>
      <p>乘一次 A，v₁ 方向的分量變成 ${num(Math.abs(p.value))} 倍長，v₂ 方向剩 ${num(Math.abs(q.value))} 倍，v₃ 方向剩 ${num(w.value)} 倍。乘幾次之後只剩 v₁ 方向，所以子彈落到地面，擠成一條線。</p>${flip}
      <div class="row"><button id="start" class="go">換一個矩陣，再來</button>${soundBtn()}</div>`, '#start');
  }

  function title() {
    const learned = store.get('learned');
    card(`<canvas id="demo" aria-label="一球子彈反覆乘上矩陣，變成一條線"></canvas><h1>線性傷害</h1>
      <p>子彈的位置是三維向量。BOSS 拿一個 3×3 矩陣，乘空間裡每一顆子彈。<br>乘幾次，子彈就落到地面，擠成一條線。看出是哪條線，離開它。</p>
      <div class="row">${learned ? '<button id="start" class="go">開始</button><button id="learn">教學</button>'
        : '<button id="learn" class="go">開始（先教學）</button><button id="start">跳過教學</button>'}${soundBtn()}</div>`, '.go');
    // 標題畫面：一球點反覆乘 A，鏡頭繞著轉
    const c = $('demo'), q = c.getContext('2d'), n = 480, A = [1, 0.4, 0.2, 0.3, 0.7, -0.2, 0, 0, 0.45];
    const ball = Array.from({ length: 70 }, (_, i) => { const z = 1 - 2 * (i + 0.5) / 70, w = Math.sqrt(1 - z * z); return [w * Math.cos(i * 2.4) * 0.55, w * Math.sin(i * 2.4) * 0.55, z * 0.55]; });
    c.width = c.height = n;
    let on = true; demoStop = () => { on = false; };
    const tick = now => {
      if (!on) return;
      const t = calm.matches ? 1.5 : (now / 1300) % 6, i = Math.min(4, Math.floor(t)), f = i < 4 ? Math.max(0, (t - i) * 2 - 1) : 0;
      let M = LA.I;
      for (let j = 0; j < i; j++) M = LA.times(A, M);
      M = LA.times(LA.lerp(LA.I, A, f * f * (3 - 2 * f)), M);
      const yaw = calm.matches ? 0.5 : now / 5000, ca = Math.cos(yaw), sa = Math.sin(yaw);
      const at = ([x, y, z]) => { const a = x * ca - y * sa, b = x * sa + y * ca, d = 3.4 + b * 0.87 - z * 0.5, k = n * 1.5 / d; return [n / 2 + a * k, n / 2 - (b * 0.5 + z * 0.87) * k, k, d]; };
      const b = calm.matches ? 0 : Math.floor(now / 170) % 4;
      q.clearRect(0, 0, n, n);
      pen(q, 2.2, 0.5); q.beginPath();
      [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((v, j) => { const l = v.map(e => e * 0.95), p = at(l.map(e => -e)), o = at(l); for (const e of [0, 9]) sk(q, p[0], p[1], o[0], o[1], j * 20 + e, 2); });
      q.stroke();
      ball.map((v, j) => [at(LA.mul(M, ...v)), j]).sort((x, y) => y[0][3] - x[0][3]).forEach(([p, j]) => {
        const r = 0.042 * p[2];
        q.fillStyle = C.paper; q.globalAlpha = 1; q.beginPath(); q.arc(p[0], p[1], r * 1.2, 0, 7); q.fill();
        pen(q, 2.2); q.beginPath(); ring(q, p[0], p[1], r, j * 5 + b); hatch(q, p[0], p[1], r * 0.9, r * 0.42, -0.8, j + b, -0.35); q.stroke();
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // 預設跟著系統；按過按鈕就記住
  if (store.get('theme')) root.dataset.theme = store.get('theme');
  const onTheme = () => { readTheme(); if ($('ink')) $('ink').textContent = inkName(); };
  night.addEventListener('change', onTheme);
  const themeWatch = new MutationObserver(onTheme);
  themeWatch.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  readTheme();
  const sizeWatch = new ResizeObserver(resize);
  sizeWatch.observe(cv);

  // 標題後面也有場地可看
  g = new Game(3); g.state = 'idle'; g.bullets = [];
  hud(); title();
  requestAnimationFrame(frame);
}
