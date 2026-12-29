// 標題畫面、選單、聲音、黑白切換。對決的畫面在 duelui.js，實驗在 lab.js
"use strict";
{
  const $ = id => document.getElementById(id), { C, sk, ring, hatch, pen } = Pencil;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const store = {
    get: k => { try { return localStorage.getItem('ld-' + k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem('ld-' + k, v); } catch { /* 無痕模式 */ } },
  };

  let sound = store.get('mute') !== '1';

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
    cast: () => beep(420, 110, 0.5, 0.13), beam: () => beep(900, 60, 0.55, 0.16, 'sawtooth'),
    hit: () => beep(300, 50, 0.35, 0.25, 'square'), pick: () => beep(440, 880, 0.35, 0.12),
  };

  /* ---------- 選單 ---------- */
  let demoStop = null;
  function card(html, focus) {
    demoStop?.(); demoStop = null;
    $('card').innerHTML = html; $('veil').hidden = false; $('veil').scrollTop = 0; $('duel').inert = true;
    if (focus) $('card').querySelector(focus).focus();
  }
  const hide = () => { demoStop?.(); demoStop = null; $('veil').hidden = true; $('duel').inert = false; };
  const root = document.documentElement, night = matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : night.matches;
  const inkName = () => isDark() ? '改成白底黑字' : '改成黑底白字';
  const soundBtn = () => `<button id="snd">聲音：${sound ? '開' : '關'}</button><button id="ink">${inkName()}</button>`;
  $('card').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    wakeAudio();
    if (b.id === 'snd') { sound = !sound; store.set('mute', sound ? '0' : '1'); b.textContent = `聲音：${sound ? '開' : '關'}`; }
    else if (b.id === 'ink') { root.dataset.theme = isDark() ? 'light' : 'dark'; store.set('theme', root.dataset.theme); }
    else if (b.id === 'lab') Lab.open();
    else if (b.id === 'home') { DuelUI.close(); title(); }
    else if (b.id === 'dstart') { store.set('dlearned', '1'); DuelUI.start(); }
    else if (b.id === 'dlearn') DuelUI.learn();
    else if (b.id === 'lessons') DuelUI.lessons();
    else if (b.dataset.lab) Lab.openAt(b.dataset.lab);
    else if (b.dataset.part) DuelUI.learn(+b.dataset.part);
    else if (b.id === 'dresume') DuelUI.resume();
    else if (b.dataset.d) DuelUI.take(+b.dataset.d);
  });

  function title() {
    const learned = store.get('dlearned');
    card(`<canvas id="demo" aria-label="一球點反覆乘上矩陣，變成一條線"></canvas><h1>線性傷害</h1>
      <p>你和 BOSS 各有一個 3×3 矩陣。每張牌是一個矩陣，乘自己來加強，乘對手來削弱，再挑一個方向打。可以扣光它的血，把它壓扁消滅，或收服成隊友。</p>
      <div class="row">${learned ? '<button id="dstart" class="go">開始</button><button id="lessons">教學</button>'
        : '<button id="dlearn" class="go">開始（先教學）</button><button id="dstart">跳過教學</button>'}<button id="lab">實驗</button>${soundBtn()}</div>`, '.go');
    // 標題畫面：一球點反覆乘 A，鏡頭繞著轉
    const c = $('demo'), q = c.getContext('2d'), n = 480, A = [1, 0.4, 0.2, 0.3, 0.7, -0.2, 0, 0, 0.45];
    const ball = Array.from({ length: 70 }, (_, i) => { const z = 1 - 2 * (i + 0.5) / 70, w = Math.sqrt(1 - z * z); return [w * Math.cos(i * 2.4) * 0.55, w * Math.sin(i * 2.4) * 0.55, z * 0.55]; });
    c.width = c.height = n;
    let on = true; demoStop = () => { on = false; };
    const tick = now => {
      if (!on) return;
      if (Lab.isOpen) return void requestAnimationFrame(tick);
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
  const onTheme = () => { Pencil.readTheme(); Lab.redraw(); DuelUI.redraw(); if ($('ink')) $('ink').textContent = inkName(); };
  night.addEventListener('change', onTheme);
  const themeWatch = new MutationObserver(onTheme);
  themeWatch.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  Pencil.readTheme();

  DuelUI.init({ card, hide, buttons: soundBtn, sound: k => SOUND[k]?.() });
  title();
}
