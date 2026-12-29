// 畫面、操作、聲音。規則都在 engine.js。
"use strict";
{
  const { Game, PHASES, UPGRADES, BULLET_R, PLAYER_R, BOSS_R } = Engine;
  const $ = id => document.getElementById(id);
  const cv = $('cv'), cx = cv.getContext('2d'), VIEW = 1.06;
  const C = { chalk: '#f4f1e4', pink: '#ff9d9d', yellow: '#ffd95e', board: '#17443b', deep: '#0f322b' };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const store = {
    get: k => { try { return localStorage.getItem('ld-' + k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem('ld-' + k, v); } catch { /* 無痕模式 */ } },
  };

  let g = null, paused = false, size = 0, unit = 0;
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

  /* ---------- 繪圖 ---------- */
  const resize = () => {
    const w = cv.clientWidth, d = Math.min(devicePixelRatio || 1, 2);
    size = w; unit = w / 2 / VIEW;
    cv.width = cv.height = Math.round(w * d);
    cx.setTransform(d, 0, 0, d, 0, 0);
  };
  const sizeWatch = new ResizeObserver(resize);
  sizeWatch.observe(cv);

  const X = x => size / 2 + x * unit, Y = y => size / 2 - y * unit;
  const seg = (a, b, c, d) => { cx.moveTo(X(a), Y(b)); cx.lineTo(X(c), Y(d)); };
  const dot = (x, y, r) => { cx.moveTo(X(x) + r, Y(y)); cx.arc(X(x), Y(y), r, 0, 7); };

  // 格線跟著矩陣變形：看得到整個平面被 A 帶走
  function drawGrid(M) {
    const line = (a, b, c, d) => { const p = LA.mul(M, a, b), q = LA.mul(M, c, d); seg(...p, ...q); };
    cx.lineWidth = 1; cx.strokeStyle = '#f4f1e424'; cx.beginPath();
    for (let i = -12; i <= 12; i++) if (i) { line(i / 4, -3, i / 4, 3); line(-3, i / 4, 3, i / 4); }
    cx.stroke();
    cx.lineWidth = 1.5; cx.strokeStyle = '#f4f1e459'; cx.beginPath();
    line(0, -3, 0, 3); line(-3, 0, 3, 0); cx.stroke();
  }

  function drawLine(u, half, style, dash) {
    cx.strokeStyle = style; cx.lineWidth = half * 2 * unit;
    cx.setLineDash(dash || []); cx.beginPath(); seg(-2 * u[0], -2 * u[1], 2 * u[0], 2 * u[1]); cx.stroke(); cx.setLineDash([]);
  }

  // BOSS：一對矩陣括號夾著一顆眼睛
  function drawBoss(look, squeeze, mad, wob) {
    const r = BOSS_R * unit, x = X(0), y = Y(0) + wob, w = r * (1.25 - squeeze * 0.4), h = r * 1.15;
    cx.fillStyle = C.deep; cx.beginPath(); cx.ellipse(x, y, r * 0.95, r * 0.95, 0, 0, 7); cx.fill();
    cx.lineJoin = cx.lineCap = 'round'; cx.lineWidth = Math.max(3, r * 0.16); cx.strokeStyle = C.pink;
    cx.beginPath();
    for (const s of [-1, 1]) { cx.moveTo(x + s * w * 0.6, y - h); cx.lineTo(x + s * w, y - h); cx.lineTo(x + s * w, y + h); cx.lineTo(x + s * w * 0.6, y + h); }
    cx.stroke();
    const open = mad ? 0.72 : 0.56;
    cx.fillStyle = C.chalk; cx.beginPath(); cx.ellipse(x, y, r * 0.72, r * open, 0, 0, 7); cx.fill();
    cx.fillStyle = mad ? '#c43c3c' : C.deep;
    cx.font = `700 ${r * 0.95}px "LXGW WenKai TC", serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText('λ', x + look[0] * r * 0.28, y - look[1] * r * 0.2 + r * 0.04);
    cx.strokeStyle = C.pink; cx.lineWidth = Math.max(2, r * 0.12); cx.beginPath();  // 眉毛
    for (const s of [-1, 1]) { cx.moveTo(x + s * r * 0.12, y - r * (mad ? 0.62 : 0.74)); cx.lineTo(x + s * r * 0.62, y - r * 0.92); }
    cx.stroke();
  }

  // 玩家：從原點指過來的向量，箭頭是船頭
  function drawPlayer(p, now) {
    if (g.inv > 0 && g.state === 'play' && Math.floor(now / 90) % 2) return;
    const a = Math.atan2(p.y, p.x), x = X(p.x), y = Y(p.y), r = Math.max(9, 0.042 * unit);
    cx.save(); cx.translate(x, y); cx.rotate(-a + Math.PI);          // 箭頭朝向原點
    cx.fillStyle = C.yellow; cx.beginPath();
    cx.moveTo(r * 1.3, 0); cx.lineTo(-r, r * 0.85); cx.lineTo(-r * 0.5, 0); cx.lineTo(-r, -r * 0.85); cx.closePath(); cx.fill();
    cx.restore();
    if (g.shield > 0) { cx.strokeStyle = C.chalk; cx.lineWidth = 2; cx.strokeRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3); }
    cx.fillStyle = '#c43c3c'; cx.beginPath(); dot(p.x, p.y, Math.max(2, PLAYER_R * g.mods.size * unit)); cx.fill();
  }

  function draw(now) {
    if (!g || !size) return;
    cx.clearRect(0, 0, size, size);
    cx.save();
    if (shake > 0 && !calm.matches) cx.translate((Math.random() - 0.5) * shake * 14, (Math.random() - 0.5) * shake * 14);
    drawGrid(g.M);

    const k = Math.min(1, g.t / g.dur), u = g.line, st = g.step_;
    if (st === 'aim' && (g.mods.preview || (g.phase === 0 && g.cycle === 0 && k > 0.35))) drawLine(u, 0.004, C.pink, [10, 8]);
    if (st === 'beam') { drawLine(u, g.cfg.beam, C.pink); drawLine(u, g.cfg.beam * 0.55 * (1 - k * 0.5), C.chalk); }
    if (st === 'rest') drawLine(u, 0.004, C.pink + 'aa');
    if (st === 'aim') {                                                 // 蓄力圈往內收，不透露方向
      cx.strokeStyle = C.pink; cx.lineWidth = 3; cx.beginPath(); dot(0, 0, (BOSS_R + (1 - k) * 0.5) * unit); cx.stroke();
    }

    if (g.showPreview) {
      cx.strokeStyle = '#f4f1e4b0'; cx.lineWidth = 1.5; cx.setLineDash([3, 3]);
      for (const b of g.bullets) { const [x, y] = LA.mul(g.A, b.qx, b.qy); cx.beginPath(); dot(x, y, BULLET_R * unit * 1.1); cx.stroke(); }
      cx.setLineDash([]);
    }

    cx.fillStyle = '#ffd95ea0'; cx.beginPath();
    for (const s of g.shots) dot(s.x, s.y, Math.max(1.5, 0.008 * unit));
    cx.fill();

    drawBoss(eye, st === 'charge' ? k : st === 'cast' ? 1 - k : 0, st === 'aim' || st === 'beam' || st === 'cast', calm.matches ? 0 : Math.sin(now / 500) * 2);

    const br = BULLET_R * unit;
    if (st === 'cast') {                                                // 從出發點拉一條線
      cx.strokeStyle = '#ff9d9d66'; cx.lineWidth = br * 0.7; cx.beginPath();
      for (const b of g.bullets) seg(b.qx, b.qy, b.x, b.y);
      cx.stroke();
    }
    cx.lineWidth = Math.max(1.5, br * 0.35);
    cx.strokeStyle = C.pink; cx.beginPath();                            // 還沒成形，碰到不會受傷
    for (const b of g.bullets) if (b.arm > 0) dot(b.x, b.y, br * (1 + b.arm));
    cx.stroke();
    cx.fillStyle = C.pink; cx.beginPath();
    for (const b of g.bullets) if (b.arm <= 0) dot(b.x, b.y, br * 1.15);
    cx.fill();
    cx.fillStyle = C.chalk; cx.beginPath();
    for (const b of g.bullets) if (b.arm <= 0) dot(b.x, b.y, br * 0.55);
    cx.fill();
    if (g.collapse) {
      const s = 1 - g.collapse.t; cx.fillStyle = C.chalk; cx.beginPath();
      for (const [x, y] of g.collapse.points) dot(x * s, y * s, br);
      cx.fill();
    }

    cx.fillStyle = C.yellow; cx.beginPath();
    for (const p of sparks) dot(p.x, p.y, 2.5 * p.life);
    cx.fill();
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
  const soundBtn = () => `<button id="snd">聲音：${sound ? '開' : '關'}</button>`;
  $('card').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    wakeAudio();
    if (b.id === 'snd') { sound = !sound; store.set('mute', sound ? '0' : '1'); b.textContent = `聲音：${sound ? '開' : '關'}`; }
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
      q.clearRect(0, 0, n, n); q.strokeStyle = '#f4f1e440'; q.lineWidth = 2; q.beginPath();
      q.moveTo(0, n / 2); q.lineTo(n, n / 2); q.moveTo(n / 2, 0); q.lineTo(n / 2, n); q.stroke();
      for (let j = 0; j < 32; j++) {
        const [x, y] = LA.mul(P, Math.cos(j * Math.PI / 16) * 0.5, Math.sin(j * Math.PI / 16) * 0.5);
        q.fillStyle = C.pink; q.beginPath(); q.arc(n / 2 * (1 + x), n / 2 * (1 - y), 9, 0, 7); q.fill();
        q.fillStyle = C.chalk; q.beginPath(); q.arc(n / 2 * (1 + x), n / 2 * (1 - y), 4, 0, 7); q.fill();
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // 標題後面也有場地可看
  g = new Game(3); g.state = 'idle'; g.bullets = [];
  hud(); title();
  requestAnimationFrame(frame);
}
