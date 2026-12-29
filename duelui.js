// 矩陣對決的畫面和操作。規則在 duel.js
(function (root) {
  'use strict';
  const { Duel, Lesson, CARDS, AXIS, CAP, POWER, PRESS, SIDES, TAME, MISS, HEAL, PRACTICE, len, lens } = DL, { C, sk, ring, hatch, pen } = Pencil, { dec } = LM;
  const $ = id => document.getElementById(id), cv = $('d-cv'), cx = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let host = null, g = null, pick = -1, note = '', w = 0, h = 0, boil = 0, dirty = true, R = 2.4, busy = 0;
  let show = { M: DL.I, B: DL.I }, pops = [];
  // open：打開哪個技能。aimed：選中的候選方向。sides：要壓掉的方向。film：排隊播的短動畫，播完 B 才變成最新的樣子
  let open = '', aimed = -1, sides = [], film = [];
  const cam = { yaw: 0.6, tilt: 0.4 }; let V = LA.view(cam.yaw, cam.tilt);
  const mat = M => [0, 1, 2].map(i => M.slice(i * 3, i * 3 + 3)), n2 = v => v && Math.abs(v) < 0.005 ? '≈0' : dec(v, 2);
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
  const vec = v => `(${v.map(n2).join(',\u00a0')})`;
  // 從中心畫一條虛線 v，再畫箭頭 u
  function eye(ox, oy, k, v, u, wide = 5) {
    const at = p => [ox + (V[0] * p[0] + V[1] * p[1] + V[2] * p[2]) * k, oy - (V[3] * p[0] + V[4] * p[1] + V[5] * p[2]) * k];
    if (v) { const e = SK.unit(v).map(x => x * R), p = at(e), q = at(e.map(x => -x)); stroke(4.5, 1, () => { cx.strokeStyle = C.paper; cx.moveTo(p[0], p[1]); cx.lineTo(q[0], q[1]); }); stroke(2.2, 1, () => { cx.moveTo(p[0], p[1]); cx.lineTo(q[0], q[1]); }, [7, 6]); }
    if (!u) return;
    const p = at(u), a = Math.atan2(p[1] - oy, p[0] - ox), long = Math.hypot(p[0] - ox, p[1] - oy), body = () => { cx.moveTo(ox, oy); cx.lineTo(p[0], p[1]); if (long > 6) for (const s of [-0.5, 0.5]) { cx.moveTo(p[0], p[1]); cx.lineTo(p[0] - 14 * Math.cos(a + s), p[1] - 14 * Math.sin(a + s)); } };
    stroke(wide + 5, 1, () => { cx.strokeStyle = C.paper; body(); }); stroke(wide, 1, body);
  }
  const bend = (v, w, t) => v.map((x, i) => x + (w[i] - x) * t);
  function skills(ox, oy, k, lx) {
    const f = film[0], t = f && Math.min(1, f.t * 1.5);
    if (f?.kind === 'look') return eye(ox, oy, k, f.v, bend(SK.unit(f.v), LA.mul(f.B, ...SK.unit(f.v)), t));
    if (f?.kind === 'tame') return f.vs.forEach((v, i) => eye(ox + (lx - ox) * t, oy, k, null, SK.unit(v).map(x => x * f.ls[i])));
    if (f?.kind === 'hide') return eye(ox, oy, k, f.v, SK.unit(f.v).map(x => x * R * 0.8 * (1 - t)));
    if (f || g.state !== 'play') return;
    if (open === 'look') { g.known.filter(x => x.ok).forEach(x => eye(ox, oy, k, x.v)); const c = g.cands[aimed]; if (c && !g.whyNot('look')) eye(ox, oy, k, c.v, LA.mul(g.B, ...SK.unit(c.v))); }
    if (open === 'press' && sides.length) egg(DL.flat(g.B, sides), ox, oy, k, true);
    if (open === 'hide') SK.nul(g.B).slice(0, 2).forEach(v => eye(ox, oy, k, v));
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
    skills(w * 0.75, h * 0.52, k, w * 0.25);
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
    if (film.length) { dirty = true; film[0].t += calm.matches ? 9 : dt / film[0].long; if (film[0].t >= 1) film.shift(); }
    for (const on of ['M', 'B']) { const t = on === 'B' && film[0]?.B || g[on]; if (show[on].some((x, i) => Math.abs(x - t[i]) > 1e-3)) { show[on] = show[on].map((x, i) => x + (t[i] - x) * f); dirty = true; } }
    const want = Math.max(2, ...lens(g.M), ...lens(g.B), ...(pick >= 0 && g.hand[pick] && g.plays ? [...lens(g.result(pick, 'M')), ...lens(g.result(pick, 'B'))] : [])) * 1.08;
    if (Math.abs(want - R) > 0.005) { R += (want - R) * f; dirty = true; }
    if (pops.length) { pops.forEach(p => p.t += dt / 1.1); pops = pops.filter(p => p.t < 1); dirty = true; }
    if (dirty) { dirty = false; draw(); }
  }

  /* ---------- 文字和按鈕 ---------- */
  function sync() {
    if (!g) return;
    const lesson = g instanceof Lesson, tip = lesson && g.tip, on = g.state === 'play', a = lens(g.M), b = lens(g.B), sel = pick >= 0 && g.hand[pick] && g.plays > 0;
    $('d-stage').textContent = lesson ? `教學：${g.boss.name}` : `第 ${g.stage + 1} / ${g.bosses.length} 場：${g.boss.name}`;
    $('d-hp').textContent = `你 ${g.hp} / ${g.maxHp}`; $('d-foe').textContent = `BOSS ${g.foe} / ${g.boss.hp}`;
    $('d-hpbar').firstChild.style.transform = `scaleX(${g.hp / g.maxHp})`; $('d-foebar').firstChild.style.transform = `scaleX(${g.foe / g.boss.hp})`;
    $('d-say').innerHTML = !on && g.how ? { hit: `${note}血扣光了。`, erase: '三個方向都壓掉了，秩是 0，它消失了。', tame: '沿著三個特徵向量拆開，它過來你這邊。' }[g.how] : !on ? note : tip ? tip.say.replace(/, /g, ',\u00a0') : (note ? note + '<br>' : '') + `<b>${g.safe ? '你站在零空間裡，它這回合打不到你' : `BOSS 要打你的 ${AXIS[g.aim]}，會扣 ${g.threat()}`}</b>。打完它${g.op.say}。`;
    $('d-ok').hidden = !(tip && !tip.want);
    const want = tip?.want, row = i => {
      const aim = i === g.aim ? ' aim' : '';
      return [0, 1, 2].map(j => `<span class="${(j ? '' : 'l') + aim}">${n2(g.M[i * 3 + j])}</span>`).join('') + `<span class="r L${aim}">${n2(a[i])}</span>`
        + `<button data-hit="${i}" class="${want && want[0] === '打' && want[1] === i ? 'want' : ''}" ${on && (!tip || want && want[0] === '打' && want[1] === i) ? '' : 'disabled'}><span>打 ${AXIS[i]}</span> <b>${g.damage(i)}</b></button>`
        + `<span class="l L">${n2(b[i])}</span>` + [0, 1, 2].map(j => `<span class="${j === 2 ? 'r' : ''}">${n2(g.B[i * 3 + j])}</span>`).join('');
    };
    $('d-rows').innerHTML = `<span class="h" style="grid-column:span 3">你的 M</span><span class="h">長度</span><span class="h">傷害</span><span class="h">長度</span><span class="h" style="grid-column:span 3">BOSS 的 B</span>` + [0, 1, 2].map(row).join('');
    $('d-cards').innerHTML = g.hand.map((c, k) => c ? `<button data-k="${k}" aria-pressed="${k === pick}" title="${CARDS[c].tip}" class="${want && want[0] === c && k !== pick ? 'want' : ''}" ${on && g.plays && (!tip || want && want[0] === c) ? '' : 'disabled'}>${CARDS[c].name}${CARDS[c].C ? mini(CARDS[c].C) : '<span>X → X²</span>'}</button>` : '<div class="none"></div>').join('');
    const keep = X => g.known.filter(f => f.ok && SK.eigenAt(X, f.v) === null).length;
    const change = t => { const p = lens(g[t]), q = lens(g.result(pick, t)); return p.map((v, i) => Math.abs(v - q[i]) > 1e-9 ? `${AXIS[i]} ${n2(v)}→${n2(q[i])}` : '').filter(Boolean).join('，') || '長度不變'; };
    const warn = () => { const n = keep(g.result(pick, 'B')); const X = g.result(pick, 'B'); return n ? `，會丟掉 ${n} 個特徵向量` : SK.eigen(g.B).length < 3 && SK.eigen(X).length === 3 ? '，就看得穿了' : ''; };
    for (const [t, s] of [['M', '乘自己'], ['B', '乘對手']]) { const e = $('d-' + t), no = !sel || (tip && !(want && want[0] === g.hand[pick] && want[1] === t)); e.innerHTML = s + `<small>${sel ? change(t) + (t === 'B' ? warn() : '') : g.plays && on ? '先選一張牌' : '牌出完了'}</small>`; e.disabled = no; e.className = !no && tip ? 'want' : ''; }
    skillBar(tip, want);
    $('d-undo').disabled = !g.undo.length || !on;
    $('d-math').innerHTML = math(sel).map(e => typeof e === 'string' ? `<p>${e}</p>` : FM.render(e)).join('');
    dirty = true;
  }
  /* ---------- 技能 ---------- */
  const btn = (data, label, small, off, hot) => `<button ${data} class="${hot && !off ? 'want' : ''}" ${off ? 'disabled' : ''}>${label}${small ? `<small>${small}</small>` : ''}</button>`;
  const NAME = { press: '投影', look: '特徵向量', hide: '零空間', turn: '反矩陣', call: '隊友' }, LAB = { press: 'gs', look: 'eigen', hide: 'null', turn: 'lu', call: 'diag' };
  function skillBar(tip, want) {
    const list = ['press', 'look', 'hide', 'turn', ...(g.allies.length ? ['call'] : [])], act = want?.[0] === 'tame' ? 'look' : want?.[0], free = g.allies.filter(a => !a.used).length;
    if (!list.includes(open)) open = '';
    const blind = g.whyNot('look').startsWith('看不穿'), small = { press: `秩 ${g.rank}`, look: blind ? g.cure.ok ? '有辦法' : '看不穿' : `找到 ${g.ready}/3`, hide: g.safe ? '站進去了' : g.whyNot('hide') ? '不能用' : '可以用', turn: g.turned ? '抵消了' : g.whyNot('turn') ? '不能用' : '可以用', call: `${free} 個能叫` };
    $('d-skills').style.gridTemplateColumns = `repeat(${list.length}, minmax(0, 1fr))`;
    $('d-skills').innerHTML = list.map(s => `<button data-s="${s}" aria-pressed="${s === open}" class="${act === s && open !== s ? 'want' : ''}" ${g.state !== 'play' || (tip && act !== s) ? 'disabled' : ''}>${NAME[s]}<small>${small[s]}</small></button>`).join('');
    $('duel').dataset.open = open; $('d-panel').hidden = !open; $('d-cards').hidden = $('d-act').hidden = !!open;
    $('d-panel').innerHTML = open && g.state === 'play' ? panel(tip, want) : '';
  }
  function panel(tip, want) {
    const why = g.whyNot(open), only = (a, b) => !tip || (want?.[0] === a && String(want[1]) === String(b)), hot = !!tip, p = s => `<p>${s}</p>`;
    const foot = `<div class="foot">${tip ? '' : '<button data-a="lab">看實驗</button>'}<button data-a="shut">收起</button></div>`;
    if (open === 'press') return p(`把它的方向壓扁。x、y、z 都壓掉，秩變成 0，它就消失。一次最多壓兩個，會用掉這回合的出手。`) + `<div class="three">${[0, 1, 2].map(i => { const no = g.whyNot('press', i), on = sides.includes(i), ask = want?.[0] === 'press' && want[1].includes(i); return `<button data-a="side" data-i="${i}" aria-pressed="${on}" class="${ask && !on ? 'want' : ''}" ${no || (tip && !ask) || (!on && sides.length >= SIDES) ? 'disabled' : ''}>${AXIS[i]}<small>${no || `你 ${n2(len(g.M, i))}，它 ${n2(len(g.B, i))}`}</small></button>`; }).join('')}</div>`
      + btn('data-a="press"', '壓下去', sides.length ? `秩 ${g.rank} → ${SK.rank(DL.flat(g.B, sides))}` : '先選方向', !sides.length || !only('press', sides), hot) + foot;
    if (open === 'look') {
      const known = g.known.map(f => `<span class="${f.ok ? '' : 'gone'}">${vec(f.v)}${f.ok ? ` 伸縮 ${n2(f.l)} 倍` : ' 現在不算'}</span>`).join(''), c = g.cands[aimed], no = g.whyNot('tame');
      return p('虛線是你選的方向，粗箭頭是它的矩陣乘完的結果。粗箭頭還在虛線上，就是特徵向量。兩條線可能只是剛好疊在一起，轉一下圖再決定。') + (known ? `<div class="known">找到的：${known}</div>` : '')
        + (why ? p(why + '。') : g.ready < 3 ? `<div class="three ${g.cands.some(x => x.v.some(y => y % 1)) ? 'two' : ''}">${g.cands.map((x, i) => `<button data-a="aim" data-i="${i}" aria-pressed="${i === aimed}" class="${hot && only('look', x.v) && i !== aimed ? 'want' : ''}" ${x.out || !only('look', x.v) ? 'disabled' : ''}>${vec(x.v)}</button>`).join('')}</div>` + btn('data-a="look"', '就是它', `用掉這回合的出手，看錯扣 ${MISS}`, !c || c.out || !only('look', c.v), hot) : '')
        + (g.ready < 3 ? p(`找齊 3 個，它的血也剩 ${Math.floor(g.boss.hp * TAME)} 以下，就能拆開收服。`) : btn('data-a="tame"', '拆開收服', no || '它會變成你的隊友', no || !only('tame', 0), hot)) + foot;
    }
    if (open === 'hide') { const v = SK.nul(g.B); return p('零空間是會被它的矩陣壓成 0 的方向。站在上面，它這回合打不到你。用掉一次出牌，不能連兩回合用。') + (v.length ? p(`${g.rank ? `現在被壓成 0 的方向：${v.map(vec).join('、')}。圖上是虛線。` : ''}`) : '') + btn('data-a="hide"', '站進去', why, why || !only('hide', 0), hot) + foot; }
    if (open === 'turn') {
      const L = g.last?.C; return p(g.last ? `它上次${g.last.say}。${L ? '再乘一次反矩陣 C⁻¹，就回到原來。' : ''}` : '它乘了 C，你就乘反矩陣 C⁻¹，回到原來。') + (L ? `<div class="pair">C ${mini(L)} C⁻¹ ${SK.inverse(L) ? mini(SK.inverse(L)) : '沒有'}</div>` : '')
        + (L && !why && g.undo.length ? p('你這回合已經出過牌。乘的順序不同，可能不會剛好抵消。') : '') + btn('data-a="turn"', '抵消', why || '用掉一次出牌', why || !only('turn', 0), hot) + foot;
    }
    return p('把隊友的矩陣乘到自己身上。每個隊友每場叫一次，用掉一次出牌。') + `<div class="three two">${g.allies.map((a, i) => { const no = g.whyNot('call', i); return `<button data-a="call" data-i="${i}" ${no ? 'disabled' : ''}>${a.name}${mini(a.A)}<small>${no || lens(DL.left(a.A, g.M)).map((x, j) => `${AXIS[j]} ${n2(x)}`).join('，')}</small></button>`; }).join('')}</div>` + foot;
  }
  const lines = r => (r.hid ? '你站在零空間裡，它打不到你。' : r.taken ? `它打 ${AXIS[r.aim]}，扣你 ${r.taken}。` : '') + (r.lost.length ? `它的矩陣變了，${r.lost.map(vec).join('、')} 不再是特徵向量。` : '') + (r.back.length ? `${r.back.map(vec).join('、')} 又是特徵向量了。` : '');
  // 出手之後共用的收尾
  function after(r, text, sound) { if (!r) return false; pick = aimed = -1; sides = []; note = text; host.sound(sound); if (r.taken) pops.push({ s: `−${r.taken}`, x: 0.12, t: -0.25 }); sync(); if (g.state !== 'play') { open = ''; busy = setTimeout(() => { busy = 0; over(); }, calm.matches ? 300 : 1500); } return true; }
  function useSkill(a, i) {
    if (busy || g.state !== 'play') return;
    const was = g.B, tidy = () => { note = open = ''; pick = -1; };
    if (a === 'shut') { open = ''; return sync(); }
    if (a === 'lab') return Lab.openAt(LAB[open]);
    if (a === 'aim') { aimed = aimed === i ? -1 : i; host.sound('pick'); return sync(); }
    if (a === 'side') { sides = (sides.includes(i) ? sides.filter(x => x !== i) : [...sides, i]).sort(); host.sound('pick'); return sync(); }
    if (a === 'press') { const r = g.press(sides); if (r) { film.push({ t: 0, long: 0.9, B: DL.flat(was, r.is) }); open = ''; after(r, r.rank ? `壓掉 ${r.is.map(x => AXIS[x]).join('、')}，秩變成 ${r.rank}。` + lines(r) : '', 'beam'); } }
    if (a === 'look') { const r = g.look(aimed); if (r) { film.push({ kind: 'look', t: 0, long: 1.4, B: was, v: r.v }); after(r, (r.ok ? `${vec(r.v)} 是特徵向量，乘完還在同一條線上，伸縮 ${n2(r.l)} 倍。` : `${vec(r.v)} 乘完歪掉了，不是特徵向量，扣你 ${MISS}。`) + lines(r), r.ok ? 'pick' : 'hit'); } }
    if (a === 'tame') { const ok = g.known.filter(f => f.ok); if (g.tame()) { film.push({ kind: 'tame', t: 0, long: 1.4, B: was, vs: ok.map(f => f.v), ls: ok.map(f => f.l) }); after({}, '', 'cast'); } }
    if (a === 'hide') { const v = SK.nul(g.B)[0]; if (g.hide()) { tidy(); film.push({ kind: 'hide', t: 0, long: 1, B: was, v }); host.sound('pick'); sync(); } }
    if (a === 'turn') { const gone = g.known.filter(f => !f.ok).map(f => f.v); if (g.turnBack()) { tidy(); const back = g.known.filter(f => f.ok && gone.includes(f.v)).map(f => f.v); note = '乘上反矩陣，抵消了。' + (back.length ? `${back.map(vec).join('、')} 又是特徵向量了。` : ''); host.sound('cast'); sync(); } }
    if (a === 'call') { const n = g.allies[i]?.name; if (g.call(i)) { tidy(); note = `${n}來幫忙，你的 M 乘上它的矩陣。`; host.sound('cast'); sync(); } }
  }

  function math(sel) {
    const out = [], col = v => v.map(x => [x]);
    if (!sel && open === 'press') return ['投影是把選的那幾列乘 0：', ...(sides.length ? [[mat(DL.flat(DL.I, sides)), mat(g.B), '=', mat(DL.flat(g.B, sides))]] : ['先選方向，這裡會算。']), `現在秩是 ${g.rank}。秩是還剩幾個方向。`];
    if (!sel && open === 'look') {
      const c = g.cands[aimed], of = v => { const u = LA.mul(g.B, ...v), l = SK.eigenAt(g.B, v); return [[mat(g.B), col(v), '=', col(u)], l === null ? '不是這個方向的倍數。' : `剛好是原來的 ${dec(l)} 倍，λ ${Math.abs(l * 1000 - Math.round(l * 1000)) > 1e-9 ? '≈' : '='} ${dec(l)}。`]; };
      return [...(c && !g.whyNot('look') ? of(c.v) : ['選一個方向，這裡會算 Bv。']), ...g.known.filter(f => f.ok).flatMap(f => ['找到的：', ...of(f.v)])];
    }
    if (!sel && open === 'hide') return SK.nul(g.B).length ? SK.nul(g.B).flatMap(v => [[mat(g.B), col(v), '=', col(LA.mul(g.B, ...v).map(x => Math.abs(x) < 1e-9 ? 0 : x))]]) : ['秩是 3，只有 x = 0 會被壓成 0。'];
    if (!sel && open === 'turn' && g.last?.C && SK.inverse(g.last.C)) return ['C⁻¹C = I，做完等於沒做：', [mat(SK.inverse(g.last.C)), mat(g.last.C), '=', mat(DL.I)]];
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
  function toggle(s) { if (g?.state !== 'play') return; if (g instanceof Lesson && (g.tip?.want?.[0] === 'tame' ? 'look' : g.tip?.want?.[0]) !== s) return; open = open === s ? '' : s; sides = []; pick = aimed = -1; host.sound('pick'); sync(); }
  function choose(k) { if (open) { open = ''; sides = []; } if (g?.state !== 'play' || !g.hand[k] || !g.plays) return; if (g instanceof Lesson && g.tip?.want?.[0] !== g.hand[k]) return; pick = pick === k ? -1 : k; host.sound('pick'); sync(); }
  function apply(on) {
    if (busy || pick < 0) return; const was = g.known.filter(f => f.ok).map(f => f.v); if (!g.play(pick, on)) return; pick = -1; aimed = -1;
    if (g.state !== 'play') { film.push({ t: 0, long: 0.9, B: g.B }); return void after({}, '', 'beam'); }
    const gone = g.known.filter(f => !f.ok && was.includes(f.v)).map(f => f.v); note = gone.length ? `它的矩陣變了，${gone.map(vec).join('、')} 不再是特徵向量。` : '';
    host.sound(on === 'M' ? 'pick' : 'cast'); sync(); }
  function hit(i) {
    if (busy) return; const r = g.attack(i); if (!r) return;
    pick = aimed = -1; open = ''; sides = []; pops = [{ s: `−${r.dealt}`, x: 0.62, t: 0 }, ...(r.taken ? [{ s: `−${r.taken}`, x: 0.12, t: -0.25 }] : [])]; host.sound(r.taken > 1 ? 'hit' : 'beam');
    note = `你打 ${AXIS[r.i]}，扣它 ${r.dealt}。` + lines(r);
    sync();
    if (g.state !== 'play') { busy = setTimeout(() => { busy = 0; over(); }, 900); }
  }
  function over() {
    if (!UI.isOpen) return;
    const s = g.state, facts = `<dl class="facts"><dt>你的 M</dt><dd>${mini(g.M)}</dd><dt>BOSS 的 B</dt><dd>${mini(g.B)}</dd></dl>`;
    if (g instanceof Lesson && s === 'pick') return host.card(`<h2>學會${g.boss.name}了</h2><p>下一課是${g.bosses[g.stage + 1].name}。</p><div class="row"><button data-part="${g.stage + 1}" class="go">學${g.bosses[g.stage + 1].name}</button><button id="dstart">直接開打</button></div>`, '.go');
    if (g instanceof Lesson) return host.card(`<h2>教學結束</h2><p>正式開打有 5 場，每場自己選怎麼贏。</p><ul class="ways">${WAYS}</ul><p>M 每場從單位矩陣 I 重新開始，牌和隊友會留著。</p><div class="row"><button id="dstart" class="go">開打</button><button id="dlearn">再學一次</button></div>`, '#dstart');
    const next = `下一場是${g.bosses[g.stage + 1]?.name}。`, heal = `生命加 ${HEAL[g.how]}。`;
    if (s === 'pick' && g.how === 'tame') { const a = g.allies[g.allies.length - 1]; return host.card(`<h2>收服${a.name}</h2><p>它變成你的隊友，${heal}每場可以叫它一次，把這個矩陣乘到自己身上：</p><div class="row">${mini(a.A)}</div><p>${next}</p><div class="row"><button data-d="0" class="go">下一場</button></div>`, '.go'); }
    if (s === 'pick') return host.card(`<h2>${g.how === 'erase' ? '消滅' : '打贏'}${g.boss.name}</h2><p>${g.how === 'erase' ? '它的秩變成 0，什麼都不剩。' : ''}${heal}選一張牌加進牌組。${next}</p><div class="picks">${g.choices.map((c, i) => `<button data-d="${i}">${CARDS[c].C ? mini(CARDS[c].C) : '<i>X²</i>'}<b>${CARDS[c].name}</b><span>${CARDS[c].tip}</span></button>`).join('')}</div>`, '');
    host.card(`<h2>${s === 'win' ? '五場都打贏了' : `倒在第 ${g.stage + 1} 場：${g.boss.name}`}</h2><p>${s === 'win' ? `剩下 ${g.hp} 點生命。${g.wins.map((x, i) => `第 ${i + 1} 場${{ hit: '扣血', erase: '消滅', tame: '收服' }[x]}`).join('，')}。` : '先看它要打哪個方向，再決定牌乘在誰身上。扣血太慢的話，試試消滅或收服。'}</p>${facts}<div class="row"><button id="dstart" class="go">再來一局</button><button id="home">主選單</button></div>`, '#dstart');
  }
  $('d-rows').addEventListener('click', e => { const b = e.target.closest('button'); if (b) hit(+b.dataset.hit); });
  $('d-cards').addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose(+b.dataset.k); });
  $('d-skills').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !busy) toggle(b.dataset.s); });
  $('d-panel').addEventListener('click', e => { const b = e.target.closest('button'); if (b) useSkill(b.dataset.a, +b.dataset.i); });
  $('d-M').addEventListener('click', () => apply('M')); $('d-B').addEventListener('click', () => apply('B'));
  $('d-undo').addEventListener('click', () => { if (g.back()) { pick = aimed = -1; note = ''; sync(); } });
  $('d-ok').addEventListener('click', () => { g.ok(); sync(); });
  $('d-pause').addEventListener('click', pause);
  addEventListener('keydown', e => {
    if (!UI.isOpen || Lab.isOpen || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!$('veil').hidden) { if (e.key === 'Escape' && UI.paused) resume(); else if (g.state === 'pick' && /^[1-3]$/.test(e.key)) take(+e.key - 1); return; }
    const k = e.key.toLowerCase();
    if (/^[1-4]$/.test(k)) choose(+k - 1); else if (/^[5-9]$/.test(k)) $('d-skills').children[+k - 5]?.click(); else if (k === 'm') apply('M'); else if (k === 'b') apply('B'); else if ('xyz'.includes(k) && k.length === 1) { if (!(g instanceof Lesson) || g.allow('打', 'xyz'.indexOf(k))) hit('xyz'.indexOf(k)); }
    else if (k === 'backspace') { e.preventDefault(); $('d-undo').click(); } else if (k === 'escape' || k === 'p') { if ((pick >= 0 || open) && k === 'escape') { pick = -1; open = ''; sync(); } else pause(); }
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
    clearTimeout(busy); busy = 0; g = game; pick = aimed = -1; open = note = ''; sides = []; pops = []; film = []; show = { M: g.M, B: g.B }; UI.paused = false;
    const was = UI.isOpen; UI.isOpen = true; $('duel').hidden = false; $('duel').scrollTop = 0; host.hide(); sync(); if (!was) requestAnimationFrame(frame);
  }
  const WAYS = `<li>扣血：把它的血扣光。生命加 ${HEAL.hit}，選一張新牌。</li><li>消滅：用投影把三個方向都壓掉，秩變成 0。生命加 ${HEAL.erase}，選一張新牌。</li><li>收服：找齊三個特徵向量，血剩 ${TAME * 100}% 以下就能拆開。它變成隊友，生命加 ${HEAL.tame}。</li>`;
  function pause() {
    if (busy) return; UI.paused = true;
    host.card(`<h2>暫停</h2><p>傷害 = 10 ×（自己那一列的長度 − 對方那一列的長度），最少 1。<br>牌乘在左邊，順序會影響結果。每回合兩次，出牌、零空間、反矩陣、隊友共用。</p><ul class="ways">${WAYS}</ul><p class="small">鍵盤：1–4 選牌，5–9 技能，M 乘自己，B 乘對手，X、Y、Z 出手，Backspace 收回。</p>
      <div class="row"><button id="dresume" class="go">繼續</button><button id="lessons">教學</button><button id="lab">實驗</button><button id="home">主選單</button>${host.buttons()}</div>`, '#dresume');
  }
  function lessons() { host.card(`<h2>教學</h2><p>三種贏法各一課。</p><div class="row">${PRACTICE.map((p, i) => `<button data-part="${i}" ${i ? '' : 'class="go"'}>${p.name}</button>`).join('')}<button id="${g && UI.isOpen ? 'dresume' : 'home'}">返回</button></div>`, '.go'); }
  function resume() { UI.paused = false; host.hide(); }
  function take(i) { if (g?.state === 'pick' && g.pick(i)) { open = note = ''; film = []; pick = aimed = -1; show = { M: g.M, B: g.B }; $('duel').scrollTop = 0; host.hide(); sync(); } }
  function close() { clearTimeout(busy); busy = 0; UI.isOpen = UI.paused = false; $('duel').hidden = true; }

  const UI = root.DuelUI = {
    isOpen: false, paused: false, init(h) { host = h; }, start: () => begin(new Duel((Math.random() * 2 ** 32) >>> 0)), learn: (part = 0) => begin(new Lesson(part)), lessons,
    resume, take, close, redraw() { dirty = true; }, get game() { return g; }, begin, math,
  };
})(this);
