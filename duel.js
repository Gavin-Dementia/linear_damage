// 矩陣對決的規則，不碰畫面。
// 雙方各有一個 3×3 矩陣，把單位球變成橢球。橢球在方向 u（單位向量）伸出多遠是 |Mᵀu|，u 是 x、y、z 時剛好是第一、二、三列的長度。
// 往 u 打：傷害 = 10 × (|Mᵀu| − |Bᵀu|)，至少 1。
// 牌先排成一串，次序和對象都能改。M 永遠是「這回合開始的 M 乘完整串」，出手就定下來。
// 贏的方法有三種：扣光血；把 B 的秩壓到 0（消滅）；找齊三個特徵向量再拆開（收服）。
(function (root) {
  'use strict';
  const LA = typeof module !== 'undefined' ? require('./linalg.js') : root.LA, SK = typeof module !== 'undefined' ? require('./duel-skill.js') : root.SK;
  const CAP = 4, POWER = 10, PLAYS = 3, HAND = 4, HP = 60;
  // 拖太久：從第 RAGE 回合起，BOSS 做完操作還會整個放大 FURY 倍
  const RAGE = 6, FURY = 2;
  // 投影：自己的長度要有對手的 PRESS 倍才壓得動，一次最多壓 SIDES 個方向。收服：BOSS 的血要剩 TAME 以下，變成隊友後帶著 ALLY 倍的力量。看錯扣 MISS，差 NEAR 度以內算找到，箭頭每回合總共能轉 SWEEP 度
  const PRESS = 3, SIDES = 2, TAME = 0.3, MISS = 8, NEAR = 6, SWEEP = 360, HEAL = { hit: 15, erase: 5, tame: 5 }, ALLY = .75;
  const I = [1, 0, 0, 0, 1, 0, 0, 0, 1], AXIS = ['x', 'y', 'z'];
  const diag = (a, b, c) => [a, 0, 0, 0, b, 0, 0, 0, c];
  const len = (M, i) => Math.hypot(M[i * 3], M[i * 3 + 1], M[i * 3 + 2]), lens = M => [0, 1, 2].map(i => len(M, i));
  // 方向可以給 0、1、2（x、y、z）或一個向量
  const AXES = [0, 1, 2].map(i => [0, 1, 2].map(j => +(i === j))), dir = u => typeof u === 'number' ? AXES[u] : SK.unit(u);
  const far = (M, u) => Math.hypot(M[0] * u[0] + M[3] * u[1] + M[6] * u[2], M[1] * u[0] + M[4] * u[1] + M[7] * u[2], M[2] * u[0] + M[5] * u[1] + M[8] * u[2]), reach = (M, u) => far(M, dir(u));
  // BOSS 只從這十三個方向裡挑，講得出來也畫得清楚。前三個是 x、y、z，一樣好的時候先用
  const DIRS = [...AXES, [1, 1, 0], [1, -1, 0], [0, 1, 1], [0, 1, -1], [1, 0, 1], [1, 0, -1], [1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1]], UNITS = DIRS.map(SK.unit);
  // 半個球面上平均撒的點，用來找 P 比 Q 伸得最遠的方向
  const GRID = [...UNITS, ...Array.from({ length: 80 }, (_, i) => { const z = (i + .5) / 80, r = Math.sqrt(1 - z * z), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a), z]; })];
  function top(P, Q, list) { let u = list[0], n = -1e9; for (const v of list) { const d = far(P, v) - far(Q, v); if (d > n + 1e-9) { n = d; u = v; } } return { u, n }; }
  function best(P, Q) {
    let { u, n } = top(P, Q, GRID);
    for (let s = .2; s > 1e-3; s /= 2) for (let k = 0; k < 6; k++) { const m = top(P, Q, [u, ...AXES.flatMap(a => [s, -s].map(t => SK.unit(u.map((x, i) => x + a[i] * t))))]); if (m.n <= n + 1e-9) break; ({ u, n } = m); }
    return { u, n: Math.max(1, Math.round(POWER * n)) };
  }

  // 牌。乘在左邊，所以是對「列」動手
  const CARDS = {
    sx: { name: '拉長 x', C: diag(1.5, 1, 1), tip: '第一列乘 3/2' }, sy: { name: '拉長 y', C: diag(1, 1.5, 1), tip: '第二列乘 3/2' }, sz: { name: '拉長 z', C: diag(1, 1, 1.5), tip: '第三列乘 3/2' },
    cx: { name: '壓縮 x', C: diag(.5, 1, 1), tip: '第一列乘 1/2' }, cy: { name: '壓縮 y', C: diag(1, .5, 1), tip: '第二列乘 1/2' }, cz: { name: '壓縮 z', C: diag(1, 1, .5), tip: '第三列乘 1/2' },
    rz: { name: '繞 z 轉', C: [0, -1, 0, 1, 0, 0, 0, 0, 1], tip: '最多轉 90 度，x、y 兩列互換' }, rx: { name: '繞 x 轉', C: [1, 0, 0, 0, 0, -1, 0, 1, 0], tip: '最多轉 90 度，y、z 兩列互換' },
    hx: { name: '剪切 x', C: [1, 1, 0, 0, 1, 0, 0, 0, 1], tip: '第一列加上第二列' }, hy: { name: '剪切 y', C: [1, 0, 0, 0, 1, 1, 0, 0, 1], tip: '第二列加上第三列' }, hz: { name: '剪切 z', C: [1, 0, 0, 0, 1, 0, 1, 0, 1], tip: '第三列加上第一列' },
    up: { name: '放大', C: diag(1.25, 1.25, 1.25), tip: '三列都乘 5/4' }, down: { name: '縮小', C: diag(.75, .75, .75), tip: '三列都乘 3/4' },
    long: { name: '拉 x 壓 z', C: diag(2, 1, .5), tip: '第一列乘 2，第三列乘 1/2，體積不變' },
    px: { name: '投影掉 x', C: diag(0, 1, 1), once: true, tip: '第一列變成 0。每場只能用一次' }, py: { name: '投影掉 y', C: diag(1, 0, 1), once: true, tip: '第二列變成 0。每場只能用一次' }, pz: { name: '投影掉 z', C: diag(1, 1, 0), once: true, tip: '第三列變成 0。每場只能用一次' },
    sq: { name: '平方', C: null, once: true, tip: '乘上自己。每場只能用一次' },
  };
  function spin(i, deg) { const t = deg * Math.PI / 180, c = Math.abs(deg) === 90 ? 0 : Math.cos(t), s = Math.sin(t), a = (i + 1) % 3, b = (i + 2) % 3, C = I.slice(); C[a * 4] = C[b * 4] = c; C[a * 3 + b] = -s; C[b * 3 + a] = s; return C; }
  // 每張牌能停在哪幾格，最後一格最強，是牌面寫的矩陣。拖把手的時候會吸在這些格子上
  const mixC = (C, t) => C.map((x, i) => I[i] + (x - I[i]) * t), F = { 1.25: '5/4', 1.5: '3/2', .75: '3/4', .5: '1/2' };
  for (const [c, d] of Object.entries(CARDS)) {
    const i = AXIS.indexOf(c[1]);
    if (/^[sc][xyz]$/.test(c)) d.steps = (c[0] === 's' ? [1.25, 1.5] : [.75, .5]).map(f => ({ C: d.C.map((x, k) => k === i * 4 ? f : x), say: `${AXIS[i]} 乘 ${F[f]}` }));
    else if (/^h/.test(c)) { const row = `第${'一二三'[i]}列`, add = `第${'二三一'[i]}列`; d.steps = [[-1, '減掉'], [-.5, '減掉 1/2 ×'], [.5, '加上 1/2 ×'], [1, '加上']].map(([t, w]) => ({ C: mixC(d.C, t), say: `${row}${w}${add}` })); }
    else if (/^r/.test(c)) d.steps = [[-90, '反過來轉 90 度'], [-45, '反過來轉 45 度'], [45, '轉 45 度'], [90, '轉 90 度']].map(([a, say]) => ({ C: a === 90 ? d.C : spin(c === 'rz' ? 2 : 0, a), say }));
    else d.steps = [{ C: d.C, say: d.tip.replace(/。.*/, '') }];
  }
  const START = ['sx', 'sy', 'sz', 'cx', 'cy', 'cz', 'rz', 'rx', 'rz', 'hx', 'hy', 'hz'];
  const REWARDS = ['sx', 'sy', 'sz', 'cx', 'cy', 'cz', 'up', 'down', 'long', 'hy', 'px', 'py', 'pz', 'sq'];

  // BOSS 每回合打完之後做一個矩陣操作，照順序輪。on：b 乘自己，m 乘玩家，add 加上 k·I
  const by = (a, b, c) => [a, b, c].map((v, i) => v === 1 ? '' : `${AXIS[i]} 乘 ${{ 1.25: '5/4', 1.5: '3/2', .75: '3/4', .8: '4/5', .6: '3/5', .5: '1/2' }[v]}`).filter(Boolean).join('、');
  const grow = (a, b, c) => ({ on: 'b', C: diag(a, b, c), say: `把自己的 ${by(a, b, c)}` }), hurt = (a, b, c) => ({ on: 'm', C: diag(a, b, c), say: `把你的 ${by(a, b, c)}` });
  const back = k => ({ on: 'add', k, say: `把自己加上 ${{ .5: '(1/2)', .75: '(3/4)', 1: '', 1.25: '(5/4)' }[k]}I，壓掉的方向會長回來` }), own = (C, say) => ({ on: 'b', C, say });
  const times = (k, C) => C.map(x => x * k), up = '，再整個放大 5/4 倍';
  // 除了第一場，BOSS 都有斜的方向：最長、最短的地方多半不在 x、y、z 上
  const BOSSES = [
    { name: '對角 BOSS', hp: 60, B: diag(1.5, 1, .5), ops: [grow(1.5, 1, 1), back(.5), grow(1, 1.5, 1)] },
    { name: '旋轉 BOSS', hp: 95, B: diag(2.25, 1, 1), ops: [own(times(1.25, spin(2, 45)), '把自己繞 z 轉 45 度' + up), back(.75), own(times(1.25, spin(0, 45)), '把自己繞 x 轉 45 度' + up)] },
    { name: '壓縮 BOSS', hp: 140, B: [1.5, 1, 0, 1, 1.5, 0, 0, 0, 1.75], ops: [hurt(.5, .75, 1), hurt(1, .5, .75), back(.75), hurt(.75, 1, .5)] },
    { name: '剪切 BOSS', hp: 185, B: [2, 1.5, 0, 0, 2, .5, 0, 0, 1.75], ops: [own([1.25, .625, 0, 0, 1.25, 0, 0, 0, 1.25], '把自己的第一列加上 1/2 × 第二列' + up), back(.75), own([1.25, 0, 0, 0, 1.25, .625, 0, 0, 1.25], '把自己的第二列加上 1/2 × 第三列' + up), hurt(.6, .6, .6)] },
    { name: '特徵向量 BOSS', hp: 280, B: [1.75, 1, 0, 1, 1.75, 0, 0, 0, 2], ops: [own([1.5, .5, 0, .5, 1.5, 0, 0, 0, 1], '乘一個矩陣，往特徵向量 (1, 1, 0) 拉長 2 倍'), hurt(.6, .8, .6), back(.75)] },
  ];

  // 一列太長就縮回上限，方向不變
  function cap(M) { return M.map((x, k) => { const L = len(M, Math.floor(k / 3)); return L > CAP ? x * CAP / L : x; }); }
  const flat = (B, is) => B.map((x, k) => is.includes(Math.floor(k / 3)) ? 0 : x);
  const left = (C, M) => cap(LA.times(C || M, M));
  const opApply = (op, s) => { const r = opOnce(op, s); return op.grow ? { ...r, B: cap(r.B.map(x => x * op.grow)) } : r; };
  const opOnce = (op, s) => op.on === 'add' ? { ...s, B: cap(s.B.map((x, i) => x + op.k * I[i])) } : op.on === 'b' ? { ...s, B: left(op.C, s.B) } : { ...s, M: left(op.C, s.M) };
  const hit = (P, Q, u) => Math.max(1, Math.round(POWER * (reach(P, u) - reach(Q, u))));
  // 牌、反矩陣、隊友在算式裡都是乘一個 C。平方沒有固定的 C，乘的是輪到它時的矩陣
  const chainC = (x, X) => x.C || X;

  class Duel {
    constructor(seed, opt = {}) {
      this.seed = seed; this.rnd = LA.rng(seed); this.deck = (opt.deck || START).slice(); this.bosses = opt.bosses || BOSSES; this.hp = this.maxHp = HP; this.stage = -1;
      this.allies = []; this.wins = []; this.next();
    }
    shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    next() {
      this.stage++; this.boss = this.bosses[this.stage]; this.M = I.slice(); this.B = this.boss.B.slice(); this.foe = this.boss.hp; this.turn = 0;
      this.found = []; this.last = null; this.hid = -9; this.how = ''; this.allies = this.allies.map(a => ({ ...a, used: false }));
      this.draw = this.shuffle(this.deck.slice()); this.used = []; this.hand = []; this.chain = null; this.state = 'play'; this.deal();
    }
    deal() {
      if (this.chain) this.used.push(...this.cards.filter((c, k) => c && !(CARDS[c].once && this.chain.some(x => x.k === k)))); this.hand = [];
      while (this.hand.length < HAND) { if (!this.draw.length) { if (!this.used.length) break; this.draw = this.shuffle(this.used); this.used = []; } this.hand.push(this.draw.pop()); }
      this.plays = PLAYS; this.turn++; this.undo = []; this.safe = false; this.turned = false; this.sweep = SWEEP; this.looked = false;
      this.op = this.boss.ops[(this.turn - 1) % this.boss.ops.length]; if (this.turn >= RAGE) this.op = { ...this.op, grow: FURY, say: `${this.op.say}，再整個放大 ${FURY} 倍` }; this.cards = this.hand.slice(); this.from = { M: this.M, B: this.B, allies: this.allies, hid: this.hid }; this.chain = []; this.raw = { M: this.M, B: this.B };
      // BOSS 挑現在差距最大的方向，先講出來。之後玩家改了矩陣，它也不改方向
      this.aim = DIRS[UNITS.indexOf(top(this.B, this.M, UNITS).u)];
    }
    result(k, on, s) { const { steps } = CARDS[this.hand[k]]; return this.after(on, steps[s ?? steps.length - 1].C); }
    // 再乘一個 C 會變成什麼。整串乘完才檢查長度上限，算式 C₃C₂C₁M 才是真的
    after(on, C) { return cap(LA.times(C || this.raw[on], this.raw[on])); }

    /* ----- 出手前：把要乘的矩陣排成一串，出手才定下來。牌、反矩陣、隊友、零空間共用三次 ----- */
    // chain 照乘的先後排，每一項 { on, C, name, say, k 第幾張手牌 | turn | ally 第幾個隊友 }
    set(chain, safe = this.safe) {
      this.undo.push({ chain: this.chain, safe: this.safe }); return this.make(chain, safe);
    }
    make(chain, safe) {
      const raw = { M: this.from.M, B: this.from.B };
      for (const x of chain) raw[x.on] = LA.times(chainC(x, raw[x.on]), raw[x.on]);
      this.chain = chain; this.raw = raw; this.M = cap(raw.M); this.B = cap(raw.B); this.hand = this.cards.map((c, k) => chain.some(x => x.k === k) ? null : c);
      // 換了順序，零空間可能就沒了，那次退回來
      this.safe = safe && this.rank < 3; this.hid = this.safe ? this.turn : this.from.hid; this.turned = chain.some(x => x.turn); this.allies = this.from.allies.map((a, i) => chain.some(x => x.ally === i) ? { ...a, used: true } : a);
      this.plays = PLAYS - chain.length - this.safe; if (!this.rank) this.win('erase'); return true;
    }
    add(x) { return this.set([...this.chain, x]); }
    // s 是停在哪一格，不給就是最強的那格
    play(k, on, s) {
      const c = this.hand[k]; if (this.state !== 'play' || !c || !this.plays || (s != null && !CARDS[c].steps[s])) return false;
      const p = CARDS[c].steps[s ?? CARDS[c].steps.length - 1]; return this.add({ k, on, C: p.C, name: CARDS[c].name, say: p.say });
    }
    // 把第 i 項搬到同一個對象的第 j 個（0 是最先乘）。牌也可以換對象，反矩陣和隊友不行
    lane(on) { return this.chain.filter(x => x.on === on); }
    move(i, j, on = this.chain[i]?.on) {
      const x = this.chain[i]; if (this.state !== 'play' || !x || (on !== x.on && x.k == null)) return false;
      const rest = this.chain.filter(y => y !== x), mine = rest.filter(y => y.on === on), to = mine[j] ? rest.indexOf(mine[j]) : rest.length, next = [...rest.slice(0, to), { ...x, on }, ...rest.slice(to)];
      const key = a => ['M', 'B'].map(o => a.filter(y => y.on === o).map(y => y.k ?? y.name)).join('|'); return key(next) !== key(this.chain) && this.set(next);
    }
    drop(i) { return this.state === 'play' && !!this.chain[i] && this.set(this.chain.filter((_, n) => n !== i)); }
    back() { const u = this.undo.pop(); if (!u || this.state !== 'play') return false; return this.make(u.chain, u.safe); }
    get rank() { return SK.rank(this.B); }
    // 不能用的時候說原因，能用回傳空字串
    whyNot(what, i) {
      if (this.state !== 'play') return '這場結束了';
      if (what === 'press') {
        const a = len(this.M, i), b = len(this.B, i);
        return b < 1e-9 ? '已經壓掉了' : a + 1e-9 < PRESS * b ? `你的長度要有它的 ${PRESS} 倍` : '';
      }
      if (what === 'look') { if (this.looked) return '這回合找過了，下回合再找'; const n = this.known.filter(f => f.ok).length + this.more; return n < 3 ? `看不穿。它現在只有 ${n} 個不相依的特徵向量，要 3 個才拆得開。${this.cure.say}` : ''; }
      if (what === 'tame') { const n = this.ready; return n < 3 ? `還差 ${3 - n} 個特徵向量` : this.foe > this.boss.hp * TAME ? `它的血要先降到 ${Math.floor(this.boss.hp * TAME)} 以下` : ''; }
      if (!this.plays) return `這回合的${'零一兩三'[PLAYS]}次用完了`;
      if (what === 'hide') return this.safe ? '已經站進去了' : this.rank === 3 ? '它的秩是 3，沒有壓掉任何方向，零空間只有原點，站不進去' : this.hid === this.turn - 1 ? '上回合用過，要隔一回合' : '';
      if (what === 'turn') return !this.last ? '它還沒做過操作' : this.turned ? '已經抵消了' : this.last.on === 'add' ? '它上次做的是加法，不是乘法，反矩陣抵消不了' : !SK.inverse(this.last.C) ? '它乘的矩陣會壓掉方向，沒有反矩陣' : '';
      return this.allies[i]?.used === false ? '' : '這場用過了';
    }
    // 看不穿的時候，算算看有沒有辦法讓它看得穿：先試反矩陣，再試手上的牌
    get cure() {
      const clear = X => SK.eigen(X).length === 3;
      if (this.last?.on === 'b' && !this.whyNot('turn') && clear(this.turned_()[1])) return { ok: true, say: '用反矩陣抵消它上次的操作，就看得穿' };
      const cs = this.plays ? [...new Set(this.hand.filter(c => c && clear(this.after('B', CARDS[c].C))))] : [];
      return cs.length ? { ok: true, cards: cs, say: `把${cs.map(c => `「${CARDS[c].name}」`).join('或')}乘到它身上，就看得穿` } : { ok: false, say: this.plays ? '手上沒有能讓它看得穿的牌，下回合換了牌再看' : '下回合再看' };
    }
    // 零空間：站在 Bx = 0 的地方，它這回合打不到你
    hide() { return !this.whyNot('hide') && this.set(this.chain, true); }
    // 反矩陣：它剛乘了 C，就乘 C⁻¹
    turned_() { const t = this.last.on === 'b' ? 'B' : 'M'; return [t, this.after(t, SK.inverse(this.last.C))]; }
    turnBack() { if (this.whyNot('turn')) return false; return this.add({ turn: true, on: this.turned_()[0], C: SK.inverse(this.last.C), name: '倒轉', say: '倒轉它上次的變形' }); }
    // 隊友：把它的矩陣乘到自己身上
    call(i) { return !this.whyNot('call', i) && this.add({ ally: i, on: 'M', C: this.allies[i].A, name: this.allies[i].name.replace(' BOSS', ''), say: `${this.allies[i].name} 來幫忙` }); }

    /* ----- 特徵向量：找到的記下來，B 變了就重新檢查 ----- */
    get known() { return this.found.map(v => { const l = SK.eigenAt(this.B, v); return { v, l, ok: l !== null }; }); }
    get ready() { return SK.pick(this.known.filter(f => f.ok).map(f => f.v)).length; }
    get more() { return SK.eigen(this.B, this.known.filter(f => f.ok).map(f => f.v)).length; }
    // 箭頭從 a 轉到 b。轉的角度算進這回合的額度，用完就停在半路
    aim_(a, b) {
      const p = SK.unit(a), q = SK.unit(b), c = Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])), w = Math.acos(c) * 180 / Math.PI; if (w < 1e-6) return p;
      const t = Math.min(1, this.sweep / w); this.sweep = Math.max(0, this.sweep - w); return t >= 1 ? q : SK.unit(p.map((x, i) => x + (q[i] - x) * t));
    }

    /* ----- 出手：打、投影，做完換 BOSS。看方向找對了不算出手，找錯了也換 BOSS ----- */
    // u 是方向：0、1、2 或一個向量
    damage(u) { return hit(this.M, this.B, u); }
    get best() { return best(this.M, this.B); }
    threat() { return this.safe ? 0 : hit(this.B, this.M, this.aim); }
    attack(u) { if (this.state !== 'play') return null; const dealt = this.damage(u), most = Math.max(dealt, this.best.n); this.foe = Math.max(0, this.foe - dealt); return this.reply({ act: 'hit', u: dir(u), dealt, most }, this.foe ? '' : 'hit'); }
    // is：要壓掉的方向，像 [0, 2]
    press(is) {
      if (!is.length || is.length > SIDES || new Set(is).size < is.length || is.some(i => this.whyNot('press', i))) return null;
      this.B = flat(this.B, is); return this.reply({ act: 'press', is, rank: this.rank }, this.rank ? '' : 'erase');
    }
    // 指一個方向 v。附近有特徵向量就記下準確的那個，沒有就扣血。已經找過的方向不算一次
    near(v) { return SK.near(this.B, v, NEAR, SK.pick(this.known.filter(f => f.ok).map(f => f.v))); }
    seen(v) { return !this.near(v) && !!SK.near(this.B, v, NEAR); }
    look(v) {
      if (this.whyNot('look') || this.seen(v)) return null;
      const u = this.near(v), ok = !!u, l = ok ? SK.eigenAt(this.B, u) : null;
      // 找對了還能出手，一回合找一次。找錯了扣血，換 BOSS
      if (ok) { this.found = [...this.found.filter(x => x.join() !== u.join()), u]; this.looked = true; return { act: 'look', v: u, l, ok, aim: this.aim, taken: 0, op: null, lost: [], back: [] }; }
      this.hp = Math.max(0, this.hp - MISS);
      return this.reply({ act: 'look', v: ok ? u : SK.unit(v), l, ok }, '');
    }
    tame() { if (this.whyNot('tame')) return false; this.win('tame'); return true; }
    // BOSS 打回來，再做它的矩陣操作
    reply(out, won) {
      Object.assign(out, { aim: this.aim, taken: 0, op: null, lost: [], back: [] });
      if (won) { this.win(won); return out; }
      out.hid = this.safe; out.taken = this.hp ? this.threat() : 0; this.hp = Math.max(0, this.hp - out.taken);
      if (!this.hp) { this.state = 'lose'; return out; }
      const was = this.known; out.op = this.last = this.op; Object.assign(this, opApply(this.op, { M: this.M, B: this.B }));
      this.known.forEach((f, i) => { if (was[i].ok && !f.ok) out.lost.push(f.v); if (!was[i].ok && f.ok) out.back.push(f.v); });
      this.deal(); return out;
    }
    win(how) {
      this.how = how; this.wins.push(how); this.undo = []; this.hp = Math.min(this.maxHp, this.hp + HEAL[how]);
      if (how === 'tame') this.allies = [...this.allies, { name: this.boss.name, A: this.B.map(x => x * ALLY), used: false, ls: this.known.filter(f => f.ok).map(f => f.l) }];
      this.state = this.stage === this.bosses.length - 1 ? 'win' : 'pick'; this.choices = this.state === 'pick' && how !== 'tame' ? this.offer() : [];
    }
    offer() { return this.shuffle(REWARDS.slice()).slice(0, 3); }
    // 收服的獎勵是隊友，沒有牌可以選，k 不用給
    pick(k) { if (this.state !== 'pick' || (this.choices.length && !this.choices[k])) return false; if (this.choices.length) this.deck.push(this.choices[k]); this.next(); return true; }
  }

  /* ---------- 教學：固定的 BOSS 和手牌，一步一步做 ---------- */
  const same = { on: 'b', C: CARDS.rz.C, say: '把自己繞 z 轉 90 度' };
  const PRACTICE = [
    { name: '扣血', hp: 30, B: diag(1.5, .5, 2), ops: [grow(1, 1, 1.25), back(.5)] },
    { name: '消滅', hp: 60, B: diag(.3, .6, .3), ops: [grow(1, 1.25, 1), grow(1.25, 1, 1)] },
    { name: '收服', hp: 10, B: [1.5, .5, 0, .5, 1.5, 0, 0, 0, 1.25], ops: [back(.5), same, back(.5)] },
  ];
  // want：這一步要做的事。[牌, 對象, 停在第幾格] 或 [動作, 第幾個]。沒有 want 就按「知道了」
  const STEPS = [
    { say: '標著「你」的是你的矩陣，標著 BOSS 的是對手的。先拖空白的地方，換個角度看。', want: ['view', 0] },
    { say: '抓住你的 x 圓點，往外拖到底。', want: ['sx', 'M'] },
    { say: '抓住 BOSS 的 x 圓點，往中心推到底。', want: ['cx', 'B'] },
    { say: '你的 x 比它長了。從你的中心拖一條線到 BOSS 的 x。差越多，傷害越大。', want: ['打', 0] },
    { say: 'BOSS 也打了你。你身上的虛線是它下一次要打的方向，旁邊是會扣的血。' },
    { say: '這次練習排順序。先抓住你的彎箭頭，往左上轉一格，45 度。', want: ['rz', 'M', 1] },
    { say: '再把你的 x 往外拖到底。', want: ['sx', 'M'] },
    { say: '先轉再拉，不夠長。下面那一排是要乘的牌，靠近 M 的先乘。把「拉長 x」拖到 M 旁邊，改成先拉再轉。', want: ['swap', 0] },
    { say: '變長了，而且是斜的。BOSS 身上的點線是你的外框。從你的中心拖到 BOSS 身上，找點線凸出最多的地方，放手。', want: ['打', 'free'] },
    { say: 'BOSS 要打 z，會扣 20。抓住它的 z，一路推到中心，壓扁。', want: ['pz', 'B'] },
    { say: '現在它打不動你。拖到它的 z，把血扣光。', want: ['打', 2] },
    // 消滅
    { say: `消滅：把 BOSS 的 x、y、z 都壓扁。你要比它長 ${PRESS} 倍才壓得動。` },
    { say: '把它的 x 推到中心，再把 z 也推到中心。', want: ['press', [0, 2]] },
    { say: '它被壓成一條線，但剛把自己的 y 拉長。抓住倒轉的箭頭往左拖，倒回去。', want: ['turn', 0] },
    { say: '虛線上的 0 是被壓掉的方向。從你的中心拖到 0，站在那裡它打不到你。', want: ['hide', 0] },
    { say: '再從你的中心拖到它的 x，打一下。', want: ['打', 0] },
    { say: '把它的 y 往中心推到底。', want: ['cy', 'B'] },
    { say: '夠短了。再推一次，推到中心，它就沒了。', want: ['press', [1]] },
    // 收服
    { say: '收服：有幾個方向，乘完它的矩陣還在原來的線上。找齊三個，血剩三成以下，就能把它拆開。' },
    { say: '先削它的血。把你的 z 往外拖到底。', want: ['sz', 'M'] },
    { say: '拖到它的 z，打一下。', want: ['打', 2] },
    { say: '從 BOSS 的中心拉出箭頭。細的是你選的方向，粗的是乘完的結果。轉到兩支疊在一起，按「就是它」。', want: ['look', 0] },
    { say: '找到一個。找對了還能出手，每回合可以找一個。把你的 z 再拉長。', want: ['sz', 'M'] },
    { say: '再打它的 z，血就剩三成以下。', want: ['打', 2] },
    { say: '它打完把自己轉了 90 度，特徵向量跟著變了。抓住倒轉的箭頭往左拖。', want: ['turn', 0] },
    { say: '倒回來了。再找一個，方向要跟剛才的不同。', want: ['look', 0] },
    { say: '它快沒血了，別打死。打它的 x，只扣 1。', want: ['打', 0] },
    { say: '找最後一個。', want: ['look', 0] },
    { say: '三個都有了。抓住 BOSS 的中心，往你這邊拉。', want: ['tame', 0] },
  ];
  const HANDS = [[['sx', 'cx', 'rz', 'hx'], ['rz', 'sx', 'hz', 'up'], ['pz', 'sz', 'cy', 'hx']], [['sx', 'cx', 'hz', 'sy'], ['sy', 'sx', 'rz', 'hx'], ['cy', 'hz', 'cx', 'rx']], [['sz', 'cx', 'hx', 'rz'], ['sz', 'cy', 'hz', 'rx'], ['sx', 'cz', 'hx', 'rz'], ['sy', 'cx', 'hz', 'rx']]];
  const FROM = [0, 11, 18];
  class Lesson extends Duel {
    constructor(part = 0) { super(1, { bosses: PRACTICE }); while (this.stage < part) this.next(); this.step = FROM[part]; }
    deal() { super.deal(); this.hand = HANDS[this.stage][this.turn - 1].slice(); this.cards = this.hand.slice(); }
    get tip() { return STEPS[this.step]; }
    ok() { if (this.tip && !this.tip.want) this.step++; }
    allow(a, b) { const w = this.state === 'play' && this.tip?.want; return !!w && w[0] === a && String(w[1]) === String(b); }
    did(r) { if (r) { this.undo = []; this.step++; } return r; }
    play(k, on, s) { return this.allow(this.hand[k], on) && (s == null || s === this.stop(this.hand[k])) && this.did(super.play(k, on, this.stop(this.hand[k]))); }
    stop(c) { return this.tip.want[2] ?? CARDS[c].steps.length - 1; }
    // 排順序那一步：只能把後放的那張搬到最先乘
    move(i, j) { return this.allow('swap', 0) && i === 1 && j === 0 && this.did(super.move(i, j)); }
    drop() { return false; }
    view() { return this.allow('view', 0) && this.did(true); }
    // 自己找方向的那一步，要找到最好的八成以上
    fits(u) { const w = this.state === 'play' && this.tip?.want; return !!w && w[0] === '打' && (w[1] === 'free' ? this.damage(u) >= this.best.n * .8 : SK.angle(dir(u), AXES[w[1]]) < 1); }
    attack(u) { return this.fits(u) ? this.did(super.attack(u)) : null; }
    press(is) { return this.allow('press', is) ? this.did(super.press(is)) : null; }
    // 教學裡轉錯不扣血，也不限轉多少
    look(v) { return this.allow('look', 0) && this.near(v) ? this.did(super.look(v)) : null; }
    aim_(a, b) { return SK.unit(b); }
    hide() { return this.allow('hide', 0) && this.did(super.hide()); }
    turnBack() { return this.allow('turn', 0) && this.did(super.turnBack()); }
    tame() { return this.allow('tame', 0) && this.did(super.tame()); }
  }

  const DL = { ALLY, RAGE, FURY, DIRS, UNITS, GRID, AXES, dir, reach, best, top, cap, spin, NEAR, SWEEP, flat, SIDES, PRESS, TAME, MISS, HEAL, Lesson, STEPS, FROM, PRACTICE, Duel, CARDS, BOSSES, START, REWARDS, AXIS, CAP, POWER, PLAYS, HAND, HP, I, len, lens, left, opApply, hit };
  if (typeof module !== 'undefined') module.exports = DL; else root.DL = DL;
})(this);
