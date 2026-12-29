// 畫面、操作、聲音。規則都在 engine.js。
"use strict";
{
  const { Game, PHASES, UPGRADES, BULLET_R, PLAYER_R, BOSS_R } = Engine;
  const $ = id => document.getElementById(id);
  const cv = $('cv'), cx = cv.getContext('2d'), VIEW = 1.06;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const store = {
    get: k => { try { return localStorage.getItem('ld-' + k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem('ld-' + k, v); } catch { /* 無痕模式 */ } },
  };

  let g = null, paused = false, size = 0, unit = 1, dpr = 1;
  let sparks = [], shake = 0, eye = [0, 0], sound = store.get('mute') !== '1';

  /* ---------- 操作 ---------- */
  const keys = new Set(), drag = { id: null, x: 0, y: 0, dx: 0, dy: 0 };
  let bombPressed = false;
  const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ShiftLeft: 'slow', ShiftRight: 'slow' };

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (g?.state === 'pick' && /^(Digit|Numpad)[1-3]$/.test(e.code)) return pick(+e.code.slice(-1) - 1);
    if (!playing()) { if (e.code === 'Escape' && paused) resume(); return; }
    if (KEY[e.code]) { keys.add(KEY[e.code]); e.preventDefault(); }
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) bombPressed = true; }
    if (e.code === 'Escape' || e.code === 'KeyP') pause();
  });
  addEventListener('keyup', e => keys.delete(KEY[e.code]));

  // 相對拖曳：手指放哪都行，不會蓋住自己
  const area = $('game');
  area.addEventListener('pointerdown', e => {
    if (e.target.closest('button') || drag.id !== null || !playing()) return;
    Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
    area.setPointerCapture(e.pointerId);
  });
  area.addEventListener('pointermove', e => {
    if (e.pointerId !== drag.id) return;
    drag.dx += (e.clientX - drag.x) / unit * 1.25; drag.dy -= (e.clientY - drag.y) / unit * 1.25;
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const drop = e => { if (e.pointerId === drag.id) clearInput(); };
  area.addEventListener('pointerup', drop); area.addEventListener('pointercancel', drop);
  area.addEventListener('contextmenu', e => e.preventDefault());
  const clearInput = () => { keys.clear(); Object.assign(drag, { id: null, dx: 0, dy: 0 }); bombPressed = false; };

  // pointerdown 才能在另一隻手指拖曳時立刻反應；click 留給鍵盤與輔助工具
  $('bomb').addEventListener('pointerdown', () => { bombPressed = true; });
  $('bomb').addEventListener('click', e => { if (e.detail === 0) bombPressed = true; e.currentTarget.blur(); });
  $('pause').addEventListener('click', pause);
  addEventListener('blur', () => pause());
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  const playing = () => g && g.state === 'play' && !paused;
  function readInput() {
    const has = k => keys.has(k) ? 1 : 0;
    const i = { mx: has('r') - has('l'), my: has('u') - has('d'), slow: keys.has('slow'), dx: drag.dx, dy: drag.dy, bomb: bombPressed };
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
  function narrate(kind) {
    if (g.phase > 0) return say('');
    if (g.cycle === 0) {
      const n = g.steps.filter(s => s[0] === 'cast').length;
      if (kind === 'charge') say(n === g.cfg.casts ? 'BOSS 要拿 A 乘每顆子彈。虛線圈是落點' : '同一個 A，再乘一次');
      if (kind === 'gap') say(n === g.cfg.casts - 1 ? '每顆子彈從 x 移到 Ax' : '子彈往同一條線擠');
      if (kind === 'aim') say('看出是哪條線了嗎？離開它');
      if (kind === 'rest') say('那條線就是主特徵向量的方向。這一局都是它');
      return;
    }
    if (g.cycle === 1 && kind === 'spawn') return say('靠近 BOSS，傷害較高');
    if (kind === 'charge') say('');
  }
  const say = t => { $('say').textContent = t; };

  /* ---------- 面板 ---------- */
  const num = (v, n = 2) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(n);
  const vec = u => `(${num(u[0])}, ${num(u[1])})`;
  const memo = {};
  const put = (id, html) => { if (memo[id] !== html) { memo[id] = html; $(id).innerHTML = html; } };
  function hud() {
    $('say').className = g.player.y < 0 ? 'top' : '';   // 旁白放在玩家的對側
    put('phase', `第 ${g.phase + 1} / ${PHASES.length} 階段`);
    put('A', g.A.map(v => `<span>${num(v, 1)}</span>`).join(''));
    put('eigen', g.revealed
      ? `λ₁ = ${num(g.eig[0].value)}，v₁ = ${vec(g.eig[0].vector)}<br>λ₂ = ${num(g.eig[1].value)}`
      : 'λ₁ = ？<br>v₁ = ？');
    put('hp', Array.from({ length: g.maxHp }, (_, i) => `<i class="${i < g.hp ? 'on' : ''}"></i>`).join('')
      + '<i class="shield"></i>'.repeat(g.shield));
    $('hp').ariaLabel = `生命 ${g.hp} / ${g.maxHp}`;
    put('mods', UPGRADES.filter(u => g.taken[u.id]).map(u => u.name + (g.taken[u.id] > 1 ? ` ×${g.taken[u.id]}` : '')).join('<br>'));
    put('bombs', String(g.bombs));
    $('bomb').disabled = g.bombs <= 0;
    $('bossbar').firstElementChild.style.transform = `scaleX(${g.bossHp / g.cfg.hp})`;
  }

  /* ---------- 繪圖：只有紙色和鉛筆色，靠線條、排線和留白區分 ---------- */
  const C = { ink: '#1b1b1b', paper: '#ffffff' };
  let sprites = null, grain = null, boil = 0;

  const resize = () => {
    const w = cv.clientWidth; if (!w) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    size = w; unit = w / 2 / VIEW;
    cv.width = cv.height = Math.round(w * dpr);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    makeSprites();
  };
  function readTheme() {
    const s = getComputedStyle(document.documentElement);
    C.ink = s.getPropertyValue('--ink').trim(); C.paper = s.getPropertyValue('--paper').trim();
    if (size) makeSprites();
  }

  const X = x => size / 2 + x * unit, Y = y => size / 2 - y * unit;
  // 固定的亂數：同一個 seed 每次抖得一樣，線才不會閃
  const h = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };

  // 手畫的線：兩端和中間各偏一點
  function sk(c, x1, y1, x2, y2, seed, amp = 1.2) {
    const mx = (x1 + x2) / 2 + h(seed) * amp * 1.6, my = (y1 + y2) / 2 + h(seed + 1) * amp * 1.6;
    c.moveTo(x1 + h(seed + 2) * amp, y1 + h(seed + 3) * amp);
    c.quadraticCurveTo(mx, my, x2 + h(seed + 4) * amp, y2 + h(seed + 5) * amp);
  }
  // 手畫的圓：頭尾不接在同一點
  function ring(c, x, y, r, seed, amp = 0.05) {
    const a0 = h(seed) * 3, n = Math.max(14, Math.round(r * 0.6));
    for (let i = 0; i <= n + 1; i++) {
      const a = a0 + i / n * Math.PI * 2, q = r * (1 + h(seed + i + 1) * amp);
      c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
  }
  // 在圓裡塗排線
  function hatch(c, x, y, r, gap, ang, seed) {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    for (let d = -r + gap / 2; d < r; d += gap) {
      const l = Math.sqrt(r * r - d * d);
      sk(c, x + ca * -l - sa * d, y + sa * -l + ca * d, x + ca * l - sa * d, y + sa * l + ca * d, seed + d, gap * 0.25);
    }
  }
  const pen = (c, w, a = 1) => { c.strokeStyle = C.ink; c.lineWidth = w; c.globalAlpha = a; c.lineCap = c.lineJoin = 'round'; };

  // 子彈數量多，先畫好幾顆再貼上去
  function makeSprites() {
    const r = BULLET_R * unit * 1.15, pad = r * 1.6, make = fn => {
      const c = document.createElement('canvas'), q = c.getContext('2d');
      c.width = c.height = Math.ceil(pad * 2 * dpr); q.setTransform(dpr, 0, 0, dpr, pad * dpr, pad * dpr);
      fn(q); return c;
    };
    const live = [0, 1, 2, 3].map(i => make(q => {
      q.fillStyle = C.paper; q.beginPath(); q.arc(0, 0, r * 1.4, 0, 7); q.fill();   // 留白，疊在線上也看得清楚
      q.fillStyle = C.ink; q.globalAlpha = 0.6; q.beginPath(); q.arc(0, 0, r * 0.95, 0, 7); q.fill();
      pen(q, Math.max(1, r * 0.3)); q.beginPath(); hatch(q, 0, 0, r * 0.9, r * 0.45, 0.8 + i, i * 9); q.stroke();
      pen(q, Math.max(1, r * 0.25)); q.beginPath(); ring(q, 0, 0, r, i * 31); ring(q, 0, 0, r * 1.02, i * 31 + 17); q.stroke();
    }));
    const ghost = make(q => { pen(q, 1.2, 0.6); q.setLineDash([3, 3]); q.beginPath(); ring(q, 0, 0, r, 5); q.stroke(); });
    sprites = { live, ghost, pad, r };
    // 紙的顆粒：從鉛筆線上挖掉一些點
    const n = 160, t = document.createElement('canvas'), q = t.getContext('2d'), im = q.createImageData(n, n);
    t.width = t.height = n;
    for (let i = 3; i < im.data.length; i += 4) im.data[i] = Math.random() ** 2.2 * 190;
    q.putImageData(im, 0, 0); grain = cx.createPattern(t, 'repeat');
  }
  const stamp = (s, x, y) => cx.drawImage(s, X(x) - sprites.pad, Y(y) - sprites.pad, sprites.pad * 2, sprites.pad * 2);

  // 格線跟著矩陣變形：看得到整個平面被 A 帶走
  function drawGrid(M) {
    const line = (a, b, c, d, s) => { const p = LA.mul(M, a, b), q = LA.mul(M, c, d); sk(cx, X(p[0]), Y(p[1]), X(q[0]), Y(q[1]), s, 1.5); };
    pen(cx, 1, 0.2); cx.beginPath();
    for (let i = -12; i <= 12; i++) if (i) { line(i / 4, -3, i / 4, 3, i * 7); line(-3, i / 4, 3, i / 4, i * 7 + 200); }
    cx.stroke();
    pen(cx, 1.4, 0.55); cx.beginPath();
    for (const s of [400, 420]) { line(0, -3, 0, 3, s); line(-3, 0, 3, 0, s + 7); }
    cx.stroke(); cx.globalAlpha = 1;
  }

  function drawLine(u, dash) {
    pen(cx, 1.8, 0.8); cx.setLineDash(dash); cx.beginPath();
    sk(cx, X(-2 * u[0]), Y(-2 * u[1]), X(2 * u[0]), Y(2 * u[1]), 3); cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1;
  }

  // 光束：沿著線來回塗黑
  function drawBeam(u, half, k) {
    const nx = -u[1], ny = u[0], at = (t, d) => [X(u[0] * t + nx * d), Y(u[1] * t + ny * d)];
    cx.fillStyle = C.ink; cx.globalAlpha = 0.5 * (1 - k * 0.4); cx.beginPath();
    for (const [t, d] of [[-2, -half], [2, -half], [2, half], [-2, half]]) cx.lineTo(...at(t, d));
    cx.fill();
    pen(cx, Math.max(2, unit * 0.013), 0.85 * (1 - k * 0.4)); cx.beginPath();
    for (let i = 0, t = -1.6; t < 1.6; i++, t += 0.022) cx[i ? 'lineTo' : 'moveTo'](...at(t + h(i + boil) * 0.01, (i % 2 ? 1 : -1) * half * (0.93 + h(i * 3 + boil) * 0.07)));
    cx.stroke();
    pen(cx, 2.5); cx.beginPath();
    for (const s of [-1, 1]) for (const j of [0, 50]) sk(cx, ...at(-1.6, s * half), ...at(1.6, s * half), j + s + boil, 1.5);
    cx.stroke(); cx.globalAlpha = 1;
  }

  // BOSS：一對矩陣括號夾著一顆眼睛
  function drawBoss(look, squeeze, mad, wob) {
    const r = BOSS_R * unit, x = X(0), y = Y(0) + wob, w = r * (1.25 - squeeze * 0.4), t = r * 1.15, b = boil * 40;
    cx.fillStyle = C.paper; cx.beginPath(); cx.ellipse(x, y, w * 1.12, t * 1.12, 0, 0, 7); cx.fill();
    pen(cx, Math.max(1, r * 0.05), 0.65); cx.beginPath(); hatch(cx, x, y, r * 0.93, r * 0.13, -0.8, 60); cx.stroke();
    if (mad) { cx.beginPath(); hatch(cx, x, y, r * 0.93, r * 0.13, 0.8, 90); cx.stroke(); }
    pen(cx, Math.max(2, r * 0.09)); cx.beginPath();
    for (const s of [-1, 1]) for (const j of [0, 20]) {
      sk(cx, x + s * w * 0.6, y - t, x + s * w, y - t, b + j + s); sk(cx, x + s * w, y - t, x + s * w, y + t, b + j + s + 5); sk(cx, x + s * w, y + t, x + s * w * 0.6, y + t, b + j + s + 9);
    }
    cx.stroke();
    cx.save(); cx.translate(x, y); cx.scale(1, mad ? 1 : 0.78);
    cx.fillStyle = C.paper; cx.beginPath(); cx.arc(0, 0, r * 0.72, 0, 7); cx.fill();
    pen(cx, Math.max(1.5, r * 0.06)); cx.beginPath(); ring(cx, 0, 0, r * 0.72, b + 3, 0.03); ring(cx, 0, 0, r * 0.73, b + 23, 0.03); cx.stroke();
    cx.restore();
    cx.fillStyle = C.ink; cx.font = `700 ${r * (mad ? 1.15 : 0.95)}px "LXGW WenKai TC", serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText('λ', x + look[0] * r * 0.28, y - look[1] * r * 0.2 + r * 0.04);
    pen(cx, Math.max(2.5, r * 0.13)); cx.beginPath();                      // 眉毛
    for (const s of [-1, 1]) sk(cx, x + s * r * 0.12, y - r * (mad ? 0.6 : 0.74), x + s * r * 0.66, y - r * 0.94, b + s, 0.6);
    cx.stroke();
  }

  // 玩家：從原點指過來的向量，箭頭朝向原點。留白、粗框，和塗黑的子彈分開
  function drawPlayer(p, now) {
    if (g.inv > 0 && g.state === 'play' && Math.floor(now / 90) % 2) return;
    const r = Math.max(10, 0.046 * unit);
    cx.save(); cx.translate(X(p.x), Y(p.y));
    if (g.shield > 0) { pen(cx, 1.8); cx.beginPath(); const q = r * 1.6; for (const [i, a] of [[-q, -q, q, -q], [q, -q, q, q], [q, q, -q, q], [-q, q, -q, -q]].entries()) sk(cx, ...a, i * 9 + boil); cx.stroke(); }
    cx.rotate(-Math.atan2(p.y, p.x) + Math.PI);
    const v = [[1.35, 0], [-1, 0.9], [-0.5, 0], [-1, -0.9]].map(([a, b]) => [a * r, b * r]);
    cx.beginPath(); for (const a of v) cx.lineTo(...a); cx.closePath();
    cx.strokeStyle = cx.fillStyle = C.paper; cx.lineWidth = 7; cx.lineJoin = 'round'; cx.stroke(); cx.fill();
    pen(cx, 2.4); cx.beginPath(); v.forEach((a, i) => { for (const j of [0, 30]) sk(cx, ...a, ...v[(i + 1) % 4], i * 7 + j + boil, 0.7); }); cx.stroke();
    cx.restore();
    cx.fillStyle = C.ink; cx.beginPath(); cx.arc(X(p.x), Y(p.y), Math.max(2.5, PLAYER_R * g.mods.size * unit), 0, 7); cx.fill();
  }

  function draw(now) {
    if (!g || !size || !sprites) return;
    boil = calm.matches ? 0 : Math.floor(now / 170) % 4;                   // 每 0.17 秒重描一次
    cx.clearRect(0, 0, size, size);
    cx.save();
    if (shake > 0 && !calm.matches) cx.translate((Math.random() - 0.5) * shake * 14, (Math.random() - 0.5) * shake * 14);
    drawGrid(g.M);

    const k = Math.min(1, g.t / g.dur), u = g.line, st = g.step_;
    if (st === 'aim' && (g.mods.preview || (g.phase === 0 && g.cycle === 0 && k > 0.35))) drawLine(u, [12, 9]);
    if (st === 'beam') drawBeam(u, g.cfg.beam, k);
    if (st === 'rest') drawLine(u, []);
    if (st === 'aim') {                                                    // 蓄力圈往內收，不透露方向
      pen(cx, 2.2); cx.beginPath(); for (const j of [0, 40]) ring(cx, X(0), Y(0), (BOSS_R + (1 - k) * 0.5) * unit, j + boil, 0.012); cx.stroke();
    }
    if (st === 'cast') {                                                   // 從出發點拉一條線
      pen(cx, Math.max(1.2, sprites.r * 0.3), 0.4); cx.beginPath();
      g.bullets.forEach((b, i) => sk(cx, X(b.qx), Y(b.qy), X(b.x), Y(b.y), i * 7, 1)); cx.stroke(); cx.globalAlpha = 1;
    }
    pen(cx, 1.6, 0.75); cx.beginPath();                                    // 玩家的攻擊是短線
    for (const s of g.shots) { cx.moveTo(X(s.x), Y(s.y)); cx.lineTo(X(s.x - s.vx * 0.014), Y(s.y - s.vy * 0.014)); }
    cx.stroke(); cx.globalAlpha = 1;
    drawBoss(eye, st === 'charge' ? k : st === 'cast' ? 1 - k : 0, st === 'aim' || st === 'beam' || st === 'cast', calm.matches ? 0 : Math.sin(now / 500) * 2);

    cx.globalCompositeOperation = 'destination-out'; cx.fillStyle = grain; cx.fillRect(-20, -20, size + 40, size + 40);
    cx.globalCompositeOperation = 'source-over';

    // 子彈和玩家畫在顆粒之後，保持清楚
    if (g.showPreview) for (const b of g.bullets) stamp(sprites.ghost, ...LA.mul(g.A, b.qx, b.qy));
    pen(cx, 1.3); cx.beginPath();                                          // 還沒成形，碰到不會受傷
    g.bullets.forEach((b, i) => { if (b.arm > 0) ring(cx, X(b.x), Y(b.y), sprites.r * (1 + b.arm), i * 5); }); cx.stroke();
    g.bullets.forEach((b, i) => { if (b.arm <= 0) stamp(sprites.live[i % 4], b.x, b.y); });
    if (g.collapse) { const s = 1 - g.collapse.t; g.collapse.points.forEach(([x, y], i) => stamp(sprites.live[i % 4], x * s, y * s)); }

    pen(cx, 1.6); cx.beginPath();
    for (const p of sparks) { cx.moveTo(X(p.x), Y(p.y)); cx.lineTo(X(p.x - p.vx * 0.05 * p.life), Y(p.y - p.vy * 0.05 * p.life)); }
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
      if (e.type === 'pick') showPick();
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
    else if (b.id === 'resume') resume();
    else if (b.dataset.i) pick(+b.dataset.i);
  });

  function start() {
    const first = !store.get('played'); store.set('played', '1');
    g = new Game((Math.random() * 2 ** 32) >>> 0, { firstRun: first });
    paused = false; sparks = []; shake = 0; say(''); hide(); hud();
  }
  function pause() {
    if (!playing()) return;
    paused = true;
    card(`<h2>暫停</h2><p>方向鍵或 WASD 移動，Shift 慢走，空白鍵用零矩陣。<br>觸控：在畫面任何地方拖曳。</p>
      <div class="row"><button id="resume" class="go">繼續</button><button id="start">重開一局</button>${soundBtn()}</div>`, '#resume');
  }
  function resume() { paused = false; hide(); }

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
    const [p, q] = g.eig, s = Math.round(g.time), best = +store.get('best') || 0;
    if (win && (!best || s < best)) store.set('best', s);
    const why = { beam: '最後一擊：站在主特徵向量的線上', bullet: '最後一擊：子彈', boss: '最後一擊：撞到 BOSS' }[g.lastHit];
    const flip = p.value < 0 ? '<p>λ₁ 是負的，所以每乘一次，子彈就換到原點的另一邊。</p>'
      : q.value < 0 ? '<p>λ₂ 是負的，所以每乘一次，子彈就翻到線的另一側。</p>' : '';
    card(`<h2>${win ? '打贏了' : `倒在第 ${g.phase + 1} 階段`}</h2>${win ? '' : `<p>${why}</p>`}
      <dl class="facts"><dt>矩陣</dt><dd class="m">${g.A.map(v => `<span>${num(v, 1)}</span>`).join('')}</dd>
      <dt>λ₁，v₁</dt><dd>${num(p.value)}，${vec(p.vector)}</dd><dt>λ₂，v₂</dt><dd>${num(q.value)}，${vec(q.vector)}</dd>
      <dt>時間</dt><dd>${s} 秒${win && best ? `（最快 ${Math.min(best, s)} 秒）` : ''}</dd><dt>中彈</dt><dd>${g.hits} 次</dd></dl>
      <p>乘一次 A，v₁ 方向的分量變成 ${num(Math.abs(p.value))} 倍長，v₂ 方向剩 ${num(Math.abs(q.value))} 倍。乘幾次之後只剩 v₁ 方向，所以子彈擠成一條線。</p>${flip}
      <div class="row"><button id="start" class="go">換一個矩陣，再來</button>${soundBtn()}</div>`, '#start');
  }

  function title() {
    card(`<canvas id="demo" aria-label="一圈子彈反覆乘上矩陣，變成一條線"></canvas><h1>線性傷害</h1>
      <p>子彈的位置是向量。BOSS 拿一個矩陣，乘畫面上每一顆子彈。<br>乘幾次，子彈就擠到一條線上。看出是哪條線，離開它。</p>
      <p class="small">鍵盤：方向鍵或 WASD 移動，Shift 慢走，空白鍵用零矩陣。<br>觸控：在畫面任何地方拖曳。攻擊是自動的。</p>
      <div class="row"><button id="start" class="go">開始</button>${soundBtn()}</div>`, '#start');
    // 標題畫面：一圈點反覆乘 A
    const c = $('demo'), q = c.getContext('2d'), n = 440, A = [1, 0.4, 0.3, 0.7];
    c.width = c.height = n;
    let on = true; demoStop = () => { on = false; };
    const tick = now => {
      if (!on) return;
      const t = calm.matches ? 2 : (now / 1100) % 6, i = Math.min(4, Math.floor(t)), f = i < 4 ? Math.max(0, (t - i) * 2 - 1) : 0;
      let P = LA.I;
      const times = (B, M) => { const a = LA.mul(B, M[0], M[2]), b = LA.mul(B, M[1], M[3]); return [a[0], b[0], a[1], b[1]]; };
      for (let j = 0; j < i; j++) P = times(A, P);
      P = times(LA.lerp(LA.I, A, f * f * (3 - 2 * f)), P);
      q.clearRect(0, 0, n, n); q.globalAlpha = 1;
      pen(q, 2.5, 0.5); q.beginPath();
      for (const e of [0, 9]) { sk(q, 4, n / 2, n - 4, n / 2, e, 3); sk(q, n / 2, 4, n / 2, n - 4, e + 40, 3); }
      q.stroke();
      const b = calm.matches ? 0 : Math.floor(now / 170) % 4;
      for (let j = 0; j < 32; j++) {
        const [x, y] = LA.mul(P, Math.cos(j * Math.PI / 16) * 0.5, Math.sin(j * Math.PI / 16) * 0.5), px = n / 2 * (1 + x), py = n / 2 * (1 - y);
        q.fillStyle = C.paper; q.globalAlpha = 1; q.beginPath(); q.arc(px, py, 11, 0, 7); q.fill();
        pen(q, 2.6); q.beginPath(); ring(q, px, py, 8, j * 5 + b); hatch(q, px, py, 7, 4, 0.8, j + b); q.stroke();
      }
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
