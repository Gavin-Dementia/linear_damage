// 矩陣對決的規則，不碰畫面。
// 雙方各有一個 3×3 矩陣，把單位球變成橢球。橢球在 x、y、z 方向伸出多遠，剛好是第一、二、三列的長度。
// 打一個方向：傷害 = 10 × (自己那一列的長度 − 對方那一列的長度)，至少 1。
(function (root) {
  'use strict';
  const LA = typeof module !== 'undefined' ? require('./linalg.js') : root.LA;
  const CAP = 4, POWER = 10, PLAYS = 2, HAND = 4, HP = 60;
  const I = [1, 0, 0, 0, 1, 0, 0, 0, 1], AXIS = ['x', 'y', 'z'];
  const diag = (a, b, c) => [a, 0, 0, 0, b, 0, 0, 0, c];
  const len = (M, i) => Math.hypot(M[i * 3], M[i * 3 + 1], M[i * 3 + 2]), lens = M => [0, 1, 2].map(i => len(M, i));

  // 牌。乘在左邊，所以是對「列」動手
  const CARDS = {
    sx: { name: '拉長 x', C: diag(1.5, 1, 1), tip: '第一列乘 3/2' }, sy: { name: '拉長 y', C: diag(1, 1.5, 1), tip: '第二列乘 3/2' }, sz: { name: '拉長 z', C: diag(1, 1, 1.5), tip: '第三列乘 3/2' },
    cx: { name: '壓縮 x', C: diag(.5, 1, 1), tip: '第一列乘 1/2' }, cy: { name: '壓縮 y', C: diag(1, .5, 1), tip: '第二列乘 1/2' }, cz: { name: '壓縮 z', C: diag(1, 1, .5), tip: '第三列乘 1/2' },
    rz: { name: '繞 z 轉', C: [0, -1, 0, 1, 0, 0, 0, 0, 1], tip: '轉 90 度，x、y 兩列互換' }, rx: { name: '繞 x 轉', C: [1, 0, 0, 0, 0, -1, 0, 1, 0], tip: '轉 90 度，y、z 兩列互換' },
    hx: { name: '剪切 x', C: [1, 1, 0, 0, 1, 0, 0, 0, 1], tip: '第一列加上第二列' }, hy: { name: '剪切 y', C: [1, 0, 0, 0, 1, 1, 0, 0, 1], tip: '第二列加上第三列' }, hz: { name: '剪切 z', C: [1, 0, 0, 0, 1, 0, 1, 0, 1], tip: '第三列加上第一列' },
    up: { name: '放大', C: diag(1.25, 1.25, 1.25), tip: '三列都乘 5/4' }, down: { name: '縮小', C: diag(.75, .75, .75), tip: '三列都乘 3/4' },
    long: { name: '拉 x 壓 z', C: diag(2, 1, .5), tip: '第一列乘 2，第三列乘 1/2，體積不變' },
    px: { name: '投影掉 x', C: diag(0, 1, 1), once: true, tip: '第一列變成 0。每場只能用一次' }, py: { name: '投影掉 y', C: diag(1, 0, 1), once: true, tip: '第二列變成 0。每場只能用一次' }, pz: { name: '投影掉 z', C: diag(1, 1, 0), once: true, tip: '第三列變成 0。每場只能用一次' },
    sq: { name: '平方', C: null, once: true, tip: '乘上自己。每場只能用一次' },
  };
  const START = ['sx', 'sy', 'sz', 'cx', 'cy', 'cz', 'rz', 'rx', 'hx', 'hz'];
  const REWARDS = ['sx', 'sy', 'sz', 'cx', 'cy', 'cz', 'up', 'down', 'long', 'hy', 'px', 'py', 'pz', 'sq'];

  // BOSS 每回合打完之後做一個矩陣操作，照順序輪。on：b 乘自己，m 乘玩家，add 加上 k·I
  const by = (a, b, c) => [a, b, c].map((v, i) => v === 1 ? '' : `${AXIS[i]} 乘 ${{ 1.25: '5/4', .75: '3/4' }[v]}`).filter(Boolean).join('、');
  const grow = (a, b, c) => ({ on: 'b', C: diag(a, b, c), say: `把自己的 ${by(a, b, c)}` }), hurt = (a, b, c) => ({ on: 'm', C: diag(a, b, c), say: `把你的 ${by(a, b, c)}` });
  const back = k => ({ on: 'add', k, say: '把自己加上 (1/2)I，壓掉的方向會長回來' }), own = (C, say) => ({ on: 'b', C, say });
  const BOSSES = [
    { name: '對角 BOSS', hp: 45, B: diag(1.5, 1, .5), ops: [grow(1.25, 1, 1), back(.5), grow(1, 1.25, 1)] },
    { name: '旋轉 BOSS', hp: 65, B: diag(2.25, 1, 1), ops: [own(CARDS.rz.C, '把自己繞 z 轉 90 度，x、y 互換'), back(.5), own(CARDS.rx.C, '把自己繞 x 轉 90 度，y、z 互換')] },
    { name: '壓縮 BOSS', hp: 85, B: diag(1.75, 1.75, 1.75), ops: [hurt(.75, 1, 1), hurt(1, .75, 1), back(.5), hurt(1, 1, .75)] },
    { name: '剪切 BOSS', hp: 105, B: [2, .5, 0, 0, 2, .5, .5, 0, 2], ops: [own([1, .5, 0, 0, 1, 0, 0, 0, 1], '把自己的第一列加上 1/2 × 第二列'), back(.5), own([1, 0, 0, 0, 1, .5, 0, 0, 1], '把自己的第二列加上 1/2 × 第三列'), hurt(.75, .75, .75)] },
    { name: '特徵向量 BOSS', hp: 145, B: diag(2.75, 2, 2), ops: [own([1.25, .25, 0, .25, 1.25, 0, 0, 0, 1], '乘一個矩陣，往特徵向量 (1, 1, 0) 拉長 3/2'), hurt(.75, 1, .75), back(.5)] },
  ];

  // 一列太長就縮回上限，方向不變
  function cap(M) { return M.map((x, k) => { const L = len(M, Math.floor(k / 3)); return L > CAP ? x * CAP / L : x; }); }
  const left = (C, M) => cap(LA.times(C || M, M));
  const opApply = (op, s) => op.on === 'add' ? { ...s, B: cap(s.B.map((x, i) => x + op.k * I[i])) } : op.on === 'b' ? { ...s, B: left(op.C, s.B) } : { ...s, M: left(op.C, s.M) };
  const hit = (P, Q, i) => Math.max(1, Math.round(POWER * (len(P, i) - len(Q, i))));

  class Duel {
    constructor(seed, opt = {}) {
      this.rnd = LA.rng(seed); this.deck = (opt.deck || START).slice(); this.bosses = opt.bosses || BOSSES; this.hp = this.maxHp = HP; this.stage = -1; this.log = []; this.next();
    }
    shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    next() {
      this.stage++; this.boss = this.bosses[this.stage]; this.M = I.slice(); this.B = this.boss.B.slice(); this.foe = this.boss.hp; this.turn = 0;
      this.draw = this.shuffle(this.deck.slice()); this.used = []; this.hand = []; this.state = 'play'; this.deal();
    }
    deal() {
      this.used.push(...this.hand.filter(c => c)); this.hand = [];
      while (this.hand.length < HAND) { if (!this.draw.length) { if (!this.used.length) break; this.draw = this.shuffle(this.used); this.used = []; } this.hand.push(this.draw.pop()); }
      this.plays = PLAYS; this.turn++; this.undo = [];
      this.op = this.boss.ops[(this.turn - 1) % this.boss.ops.length];
      // BOSS 挑現在差距最大的方向，先講出來。之後玩家改了矩陣，它也不改方向
      const gap = [0, 1, 2].map(i => len(this.B, i) - len(this.M, i)); this.aim = gap.indexOf(Math.max(...gap));
    }
    result(k, on) { const T = this[on]; return left(CARDS[this.hand[k]].C, T); }
    play(k, on) {
      const c = this.hand[k]; if (this.state !== 'play' || !c || !this.plays) return false;
      this.undo.push({ M: this.M, B: this.B, hand: this.hand.slice(), used: this.used.slice() });
      this[on] = this.result(k, on); this.hand[k] = null; this.plays--;
      if (!CARDS[c].once) this.used.push(c);
      return true;
    }
    back() { const u = this.undo.pop(); if (!u || this.state !== 'play') return false; Object.assign(this, u); this.plays++; return true; }
    damage(i) { return hit(this.M, this.B, i); }
    threat() { return hit(this.B, this.M, this.aim); }
    // 打一個方向，然後換 BOSS 打，最後 BOSS 做矩陣操作
    attack(i) {
      if (this.state !== 'play') return null;
      const out = { i, dealt: this.damage(i), aim: this.aim, taken: 0, op: null };
      this.foe = Math.max(0, this.foe - out.dealt);
      if (!this.foe) { this.state = this.stage === this.bosses.length - 1 ? 'win' : 'pick'; if (this.state === 'pick') { this.hp = Math.min(this.maxHp, this.hp + 15); this.choices = this.offer(); } return out; }
      out.taken = this.threat(); this.hp = Math.max(0, this.hp - out.taken);
      if (!this.hp) { this.state = 'lose'; return out; }
      out.op = this.op; Object.assign(this, opApply(this.op, { M: this.M, B: this.B })); this.deal();
      return out;
    }
    offer() { return this.shuffle(REWARDS.slice()).slice(0, 3); }
    pick(k) { if (this.state !== 'pick') return false; this.deck.push(this.choices[k]); this.next(); return true; }
  }

  /* ---------- 教學：固定的 BOSS 和手牌，一步一步做 ---------- */
  const PRACTICE = [{ name: '練習', hp: 36, B: diag(1.5, .5, 2), ops: [grow(1, 1, 1.25), back(.5)] }];
  // want：這一步要做的事。[牌, 對象] 或 ['打', 方向]。沒有 want 就按「知道了」
  const STEPS = [
    { say: '左邊是你的矩陣 M，右邊是 BOSS 的 B。它們把圓球變成橢球。橢球在 x、y、z 方向伸出多遠，就是第一、二、三列的長度。拖曳圖可以轉視角。' },
    { say: '打一個方向，傷害是 10 ×（你的長度 − 它的長度）。現在你處處都不比它長多少。先加強自己：點「拉長 x」，再按「乘自己」。', want: ['sx', 'M'] },
    { say: '第一列變成 3/2。再削弱對手：點「壓縮 x」，按「乘對手」。', want: ['cx', 'B'] },
    { say: '現在 x 方向你是 1.5，它是 0.75，差 0.75，傷害 8。按「打 x」。', want: ['打', 0] },
    { say: 'BOSS 也打了你：它挑差距最大的 z。每回合開始時，上面會先寫它要打哪裡、打完做什麼操作，你可以先防。' },
    { say: '你最長的是 x，它最短的是 y。點「繞 z 轉」乘自己，把長的方向轉到 y。', want: ['rz', 'M'] },
    { say: 'x、y 兩列換過來了。接著用「拉長 y」乘自己。順序不能反：先拉長 y 再轉，拉長的那份會跑到 x。', want: ['sy', 'M'] },
    { say: '按「打 y」。', want: ['打', 1] },
    { say: 'BOSS 這回合打 z，會扣 20。點「投影掉 z」乘對手，它的第三列會變成 0，打不動你，也擋不住你。', want: ['pz', 'B'] },
    { say: '扣 20 變成扣 1。現在打 z，結束練習。', want: ['打', 2] },
  ];
  const HANDS = [['sx', 'cx', 'rz', 'hx'], ['rz', 'sy', 'hz', 'up'], ['pz', 'sz', 'cy', 'hx']];
  class Lesson extends Duel {
    constructor() { super(1, { bosses: PRACTICE }); this.step = 0; }
    deal() { super.deal(); this.hand = HANDS[this.turn - 1].slice(); }
    get tip() { return STEPS[this.step]; }
    ok() { if (this.tip && !this.tip.want) this.step++; }
    allow(a, b) { const w = this.tip?.want; return !!w && w[0] === a && w[1] === b; }
    play(k, on) { if (!this.allow(this.hand[k], on) || !super.play(k, on)) return false; this.undo = []; this.step++; return true; }
    attack(i) { if (!this.allow('打', i)) return null; const r = super.attack(i); this.step++; return r; }
  }

  const DL = { Lesson, STEPS,  Duel, CARDS, BOSSES, START, REWARDS, AXIS, CAP, POWER, PLAYS, HAND, HP, I, len, lens, left, opApply, hit };
  if (typeof module !== 'undefined') module.exports = DL; else root.DL = DL;
})(this);
