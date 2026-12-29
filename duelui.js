// 矩陣對決的畫面和操作。規則在 duel.js
(function (root) {
  'use strict';
  const { Duel, Lesson, CARDS, AXIS, CAP, POWER, len, lens } = DL, { C, sk, ring, hatch, pen } = Pencil, { dec } = LM;
  const $ = id => document.getElementById(id), cv = $('d-cv'), cx = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let host = null, g = null, pick = -1, note = '', w = 0, h = 0, boil = 0, dirty = true, R = 2.4, busy = 0;
  let show = { M: DL.I, B: DL.I }, pops = [];
  const cam = { yaw: 0.6, tilt: 0.4 }; let V = LA.view(cam.yaw, cam.tilt);
  const mat = M => [0, 1, 2].map(i => M.slice(i * 3, i * 3 + 3)), n2 = v => dec(v, 2);
  const mini = M => `<span class="m mini">${M.map(v => `<span>${n2(v)}</span>`).join('')}</span>`;
  // 「平方」乘的是自己，所以要看對象是誰
  const cardMat = (c, on) => CARDS[c].C || g[on];

  /* ---------- 畫圖 ---------- */
  function text(s, x, y, fs = 16) { cx.font = `700 ${fs}px "LXGW WenKai TC", "Kaiti TC", serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.globalAlpha = 1; cx.lineWidth = 5; cx.lineJoin = 'round'; cx.strokeStyle = C.paper; cx.strokeText(s, x, y); cx.fillStyle = C.ink; cx.fillText(s, x, y); }
  const stroke = (wd, a, fn, dash = []) => { pen(cx, wd, a); cx.setLineDash(dash); cx.beginPath(); fn(); cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1; };
  function egg(M, ox, oy, k, ghost) {
    const P = LA.times(V, M), a = P.slice(0, 3), b = P.slice(3, 6), dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], aa = dot(a, a), ab = dot(a, b), bb = dot(b, b);
    // 橢球的輪廓：每個方向 t 上最遠的點
    const rim = [...Array(61)].map((_, i) => { const t = i * Math.PI / 30, x = Math.cos(t), y = Math.sin(t), X = aa * x + ab * y, Y = ab * x + bb * y, L = Math.sqrt(Math.max(1e-12, X * x + Y * y)); return [ox + X / L * k, oy - Y / L * k]; });
    const path = () => rim.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    if (ghost) return stroke(1.8, 0.9, path, [5, 5]);
    cx.save(); cx.beginPath(); path(); cx.fillStyle = C.paper; cx.fill(); cx.clip(); stroke(1.1, 0.3, () => hatch(cx, ox, oy, Math.min(w, Math.sqrt(aa + bb) * k), 9, -0.8, 1)); cx.restore();
    stroke(1.1, 0.55, () => { for (let j = 0; j < 3; j++) for (let i = 0; i <= 40; i++) { const t = i * Math.PI / 20, p = [0, 0, 0]; p[(j + 1) % 3] = Math.cos(t); p[(j + 2) % 3] = Math.sin(t); cx[i ? 'lineTo' : 'moveTo'](ox + dot(a, p) * k, oy - dot(b, p) * k); } });
    stroke(2.2, 1, () => { path(); rim.forEach((p, i) => i % 6 === 0 && cx.moveTo(p[0], p[1])); });
  }
  function draw() {
    cx.clearRect(0, 0, w, h);
    const k = Math.min(w / 2, h) * 0.44 / R;
    [['M', w * 0.25], ['B', w * 0.75]].forEach(([on, ox]) => {
      const oy = h * 0.52, M = show[on], L = lens(M), at = (i, s) => [ox + V[i] * s * k, oy - V[3 + i] * s * k];
      egg(M, ox, oy, k);
      for (let i = 0; i < 3; i++) {
        const p = at(i, -R), q = at(i, R), e = at(i, L[i]), o = at(i, 0), name = at(i, R * 1.1), aim = on === 'M' && g.state === 'play' && g.aim === i;
        stroke(1.2, 0.45, () => sk(cx, p[0], p[1], q[0], q[1], i * 9 + boil));
        stroke(3.6, 1, () => sk(cx, o[0], o[1], e[0], e[1], i * 7 + boil, 0.7)); cx.fillStyle = C.ink; cx.beginPath(); cx.arc(e[0], e[1], 4, 0, 7); cx.fill();
        text(AXIS[i], name[0], name[1], 15);
        if (aim) stroke(2.2, 1, () => ring(cx, name[0], name[1], 12, 3 + boil));
      }
      if (pick >= 0 && g.hand[pick] && g.plays) egg(g.result(pick, on), ox, oy, k, true);
    });
    for (const p of pops) text(p.s, w * p.x, h * (0.4 - 0.25 * p.t), 30);
  }
  let last = 0;
  function frame(now) {
    if (!UI.isOpen) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (Lab.isOpen || !w || !g) return;
    const b = calm.matches ? 0 : Math.floor(now / 260) % 3; if (b !== boil) { boil = b; dirty = true; }
    // 橢球慢慢變成新的樣子
    const f = calm.matches ? 1 : 1 - Math.exp(-dt * 9);
    for (const on of ['M', 'B']) { const t = g[on]; if (show[on].some((x, i) => Math.abs(x - t[i]) > 1e-3)) { show[on] = show[on].map((x, i) => x + (t[i] - x) * f); dirty = true; } }
    const want = Math.max(2, ...lens(g.M), ...lens(g.B), ...(pick >= 0 && g.hand[pick] && g.plays ? [...lens(g.result(pick, 'M')), ...lens(g.result(pick, 'B'))] : [])) * 1.08;
    if (Math.abs(want - R) > 0.005) { R += (want - R) * f; dirty = true; }
    if (pops.length) { pops.forEach(p => p.t += dt / 1.1); pops = pops.filter(p => p.t < 1); dirty = true; }
    if (dirty) { dirty = false; draw(); }
  }

  /* ---------- 文字和按鈕 ---------- */
  function sync() {
    if (!g) return;
    const lesson = g instanceof Lesson, tip = lesson && g.tip, on = g.state === 'play', a = lens(g.M), b = lens(g.B), sel = pick >= 0 && g.hand[pick] && g.plays > 0;
    $('d-stage').textContent = lesson ? '教學' : `第 ${g.stage + 1} / ${g.bosses.length} 場：${g.boss.name}`;
    $('d-hp').textContent = `你 ${g.hp} / ${g.maxHp}`; $('d-foe').textContent = `BOSS ${g.foe} / ${g.boss.hp}`;
    $('d-hpbar').firstChild.style.transform = `scaleX(${g.hp / g.maxHp})`; $('d-foebar').firstChild.style.transform = `scaleX(${g.foe / g.boss.hp})`;
    $('d-say').innerHTML = tip ? tip.say : (note ? note + '<br>' : '') + `<b>BOSS 要打你的 ${AXIS[g.aim]}，會扣 ${g.threat()}</b>。打完它${g.op.say}。`;
    $('d-ok').hidden = !(tip && !tip.want);
    const want = tip?.want, row = i => {
      const aim = i === g.aim ? ' aim' : '';
      return [0, 1, 2].map(j => `<span class="${(j ? '' : 'l') + aim}">${n2(g.M[i * 3 + j])}</span>`).join('') + `<span class="r L${aim}">${n2(a[i])}</span>`
        + `<button data-hit="${i}" class="${want && want[0] === '打' && want[1] === i ? 'want' : ''}" ${on && (!tip || want && want[0] === '打' && want[1] === i) ? '' : 'disabled'}><span>打 ${AXIS[i]}</span> <b>${g.damage(i)}</b></button>`
        + `<span class="l L">${n2(b[i])}</span>` + [0, 1, 2].map(j => `<span class="${j === 2 ? 'r' : ''}">${n2(g.B[i * 3 + j])}</span>`).join('');
    };
    $('d-rows').innerHTML = `<span class="h" style="grid-column:span 3">你的 M</span><span class="h">長度</span><span class="h">傷害</span><span class="h">長度</span><span class="h" style="grid-column:span 3">BOSS 的 B</span>` + [0, 1, 2].map(row).join('');
    $('d-cards').innerHTML = g.hand.map((c, k) => c ? `<button data-k="${k}" aria-pressed="${k === pick}" title="${CARDS[c].tip}" class="${want && want[0] === c && k !== pick ? 'want' : ''}" ${on && g.plays && (!tip || want && want[0] === c) ? '' : 'disabled'}>${CARDS[c].name}${CARDS[c].C ? mini(CARDS[c].C) : '<span>X → X²</span>'}</button>` : '<div class="none"></div>').join('');
    const change = t => { const p = lens(g[t]), q = lens(g.result(pick, t)); return p.map((v, i) => Math.abs(v - q[i]) > 1e-9 ? `${AXIS[i]} ${n2(v)}→${n2(q[i])}` : '').filter(Boolean).join('，') || '長度不變'; };
    for (const [t, s] of [['M', '乘自己'], ['B', '乘對手']]) { const e = $('d-' + t), no = !sel || (tip && !(want && want[0] === g.hand[pick] && want[1] === t)); e.innerHTML = s + `<small>${sel ? change(t) : g.plays && on ? '先選一張牌' : '牌出完了'}</small>`; e.disabled = no; e.className = !no && tip ? 'want' : ''; }
    $('d-undo').disabled = !g.undo.length || !on;
    $('d-math').innerHTML = math(sel).map(e => typeof e === 'string' ? `<p>${e}</p>` : FM.render(e)).join('');
    dirty = true;
  }
  function math(sel) {
    const out = [];
    if (sel) {
      const c = g.hand[pick]; out.push(`${CARDS[c].name}：${CARDS[c].tip}。`);
      for (const [t, s] of [['M', '乘自己，CM：'], ['B', '乘對手，CB：']]) {
        const raw = LA.times(cardMat(c, t), g[t]); out.push(s, [mat(cardMat(c, t)), mat(g[t]), '=', mat(raw)]);
        const long = lens(raw).map((L, i) => L > CAP + 1e-9 ? AXIS[i] : '').filter(Boolean); if (long.length) out.push(`${long.join('、')} 超過 ${CAP}，縮到 ${CAP}。每一列的長度最多 ${CAP}。`);
      }
      return out;
    }
    for (let i = 0; i < 3; i++) {
      const s = M => mat(M)[i], q = v => v.reduce((t, x) => t + x * x, 0), a = len(g.M, i), b = len(g.B, i), d = POWER * (a - b);
      out.push(`打 ${AXIS[i]}：比第 ${i + 1} 列的長度`, ['M 的', '=', { sq: q(s(g.M)) }, '=', a, '，', 'B 的', '=', { sq: q(s(g.B)) }, '=', b], [POWER, '·', a, '−', POWER, '·', b, '=', d]);
      if (g.damage(i) !== d) out.push(d < 1 ? '最少扣 1。' : `取整數，扣 ${g.damage(i)}。`);
    }
    return [...out, '視角矩陣 V，拖曳圖會改變它，不影響勝負：', [mat(V)]];
  }

  /* ---------- 操作 ---------- */
  function choose(k) { if (g?.state !== 'play' || !g.hand[k] || !g.plays) return; if (g instanceof Lesson && g.tip?.want?.[0] !== g.hand[k]) return; pick = pick === k ? -1 : k; host.sound('pick'); sync(); }
  function apply(on) { if (pick < 0 || !g.play(pick, on)) return; pick = -1; host.sound(on === 'M' ? 'pick' : 'cast'); sync(); }
  function hit(i) {
    if (busy) return; const r = g.attack(i); if (!r) return;
    pick = -1; pops = [{ s: `−${r.dealt}`, x: 0.62, t: 0 }, ...(r.taken ? [{ s: `−${r.taken}`, x: 0.12, t: -0.25 }] : [])]; host.sound(r.taken > 1 ? 'hit' : 'beam');
    note = `你打 ${AXIS[r.i]}，扣它 ${r.dealt}。` + (r.taken ? `它打 ${AXIS[r.aim]}，扣你 ${r.taken}。` : '');
    sync();
    if (g.state !== 'play') { busy = setTimeout(() => { busy = 0; over(); }, 900); }
  }
  function over() {
    if (!UI.isOpen) return;
    const s = g.state, facts = `<dl class="facts"><dt>你的 M</dt><dd>${mini(g.M)}</dd><dt>BOSS 的 B</dt><dd>${mini(g.B)}</dd></dl>`;
    if (g instanceof Lesson) return host.card(`<h2>教學結束</h2><p>正式開打有 5 場。每回合 4 張牌，最多出 2 張，然後打一個方向。</p><p>打贏一場，生命加 15，選一張新的牌。M 每場從單位矩陣 I 重新開始，牌會留著。</p><div class="row"><button id="dstart" class="go">開打</button><button id="dlearn">再學一次</button></div>`, '#dstart');
    if (s === 'pick') return host.card(`<h2>打贏${g.boss.name}</h2><p>選一張牌加進牌組。下一場是${g.bosses[g.stage + 1].name}。</p><div class="picks">${g.choices.map((c, i) => `<button data-d="${i}">${CARDS[c].C ? mini(CARDS[c].C) : '<i>X²</i>'}<b>${CARDS[c].name}</b><span>${CARDS[c].tip}</span></button>`).join('')}</div>`, '');
    host.card(`<h2>${s === 'win' ? '五場都打贏了' : `倒在第 ${g.stage + 1} 場：${g.boss.name}`}</h2><p>${s === 'win' ? `剩下 ${g.hp} 點生命。` : '只加強自己或只削弱對手，打不到最後。先看它要打哪個方向，再決定牌乘在誰身上。'}</p>${facts}<div class="row"><button id="dstart" class="go">再來一局</button><button id="home">主選單</button></div>`, '#dstart');
  }
  $('d-rows').addEventListener('click', e => { const b = e.target.closest('button'); if (b) hit(+b.dataset.hit); });
  $('d-cards').addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose(+b.dataset.k); });
  $('d-M').addEventListener('click', () => apply('M')); $('d-B').addEventListener('click', () => apply('B'));
  $('d-undo').addEventListener('click', () => { if (g.back()) { pick = -1; sync(); } });
  $('d-ok').addEventListener('click', () => { g.ok(); sync(); });
  $('d-pause').addEventListener('click', pause);
  addEventListener('keydown', e => {
    if (!UI.isOpen || Lab.isOpen || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!$('veil').hidden) { if (e.key === 'Escape' && UI.paused) resume(); else if (g.state === 'pick' && /^[1-3]$/.test(e.key)) take(+e.key - 1); return; }
    const k = e.key.toLowerCase();
    if (/^[1-4]$/.test(k)) choose(+k - 1); else if (k === 'm') apply('M'); else if (k === 'b') apply('B'); else if ('xyz'.includes(k) && k.length === 1) { if (!(g instanceof Lesson) || g.allow('打', 'xyz'.indexOf(k))) hit('xyz'.indexOf(k)); }
    else if (k === 'backspace') { e.preventDefault(); $('d-undo').click(); } else if (k === 'escape' || k === 'p') { if (pick >= 0 && k === 'escape') { pick = -1; sync(); } else pause(); }
  });
  let held = null;
  cv.addEventListener('pointerdown', e => { if (held) return; held = { id: e.pointerId, x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    if (held?.id !== e.pointerId) return;
    cam.yaw += (e.clientX - held.x) * 0.01; cam.tilt = Math.max(-0.2, Math.min(Math.PI / 2, cam.tilt + (e.clientY - held.y) * 0.008)); held.x = e.clientX; held.y = e.clientY; V = LA.view(cam.yaw, cam.tilt); dirty = true;
  });
  const drop = e => { if (held?.id === e.pointerId) { held = null; sync(); } };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  new ResizeObserver(() => { if (!cv.clientWidth) return; const d = Math.min(devicePixelRatio || 1, 2); w = cv.clientWidth; h = cv.clientHeight; cv.width = Math.round(w * d); cv.height = Math.round(h * d); cx.setTransform(d, 0, 0, d, 0, 0); dirty = true; }).observe(cv);

  /* ---------- 開始、暫停 ---------- */
  function begin(game) {
    clearTimeout(busy); busy = 0; g = game; pick = -1; note = ''; pops = []; show = { M: g.M, B: g.B }; UI.paused = false;
    const was = UI.isOpen; UI.isOpen = true; $('duel').hidden = false; $('duel').scrollTop = 0; host.hide(); sync(); if (!was) requestAnimationFrame(frame);
  }
  function pause() {
    if (busy) return; UI.paused = true;
    host.card(`<h2>暫停</h2><p>傷害 = 10 ×（自己那一列的長度 − 對方那一列的長度），最少 1。<br>牌乘在左邊，每回合最多出 2 張，順序會影響結果。</p><p class="small">鍵盤：1–4 選牌，M 乘自己，B 乘對手，X、Y、Z 出手，Backspace 收回。</p>
      <div class="row"><button id="dresume" class="go">繼續</button><button id="dlearn">教學</button><button id="lab">實驗</button><button id="home">主選單</button>${host.buttons()}</div>`, '#dresume');
  }
  function resume() { UI.paused = false; host.hide(); }
  function take(i) { if (g?.state === 'pick' && g.pick(i)) { note = ''; pick = -1; show = { M: g.M, B: g.B }; $('duel').scrollTop = 0; host.hide(); sync(); } }
  function close() { clearTimeout(busy); busy = 0; UI.isOpen = UI.paused = false; $('duel').hidden = true; }

  const UI = root.DuelUI = {
    isOpen: false, paused: false, init(h) { host = h; }, start: () => begin(new Duel((Math.random() * 2 ** 32) >>> 0)), learn: () => begin(new Lesson()),
    resume, take, close, redraw() { dirty = true; }, get game() { return g; }, begin, math,
  };
})(this);
