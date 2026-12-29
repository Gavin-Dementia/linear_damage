// 矩陣對決的規則，不碰畫面。
// 雙方各有一個 3×3 矩陣，把單位球變成橢球。橢球在 x、y、z 方向伸出多遠，剛好是第一、二、三列的長度。
// 打一個方向：傷害 = 10 × (自己那一列的長度 − 對方那一列的長度)，至少 1。
// 贏的方法有三種：扣光血；把 B 的秩壓到 0（消滅）；找齊三個特徵向量再拆開（收服）。
(function (root) {
  'use strict';
  const LA = typeof module !== 'undefined' ? require('./linalg.js') : root.LA, SK = typeof module !== 'undefined' ? require('./duel-skill.js') : root.SK;
  const CAP = 4, POWER = 10, PLAYS = 2, HAND = 4, HP = 60;
  // 投影：自己的長度要有對手的 PRESS 倍才壓得動，一次最多壓 SIDES 個方向。收服：BOSS 的血要剩 TAME 以下。看錯扣 MISS
  const PRESS = 2.5, SIDES = 2, TAME = 0.5, MISS = 8, HEAL = { hit: 15, erase: 20, tame: 15 };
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
  const back = k => ({ on: 'add', k, say: `把自己加上 ${{ .5: '(1/2)', .75: '(3/4)', 1: '', 1.25: '(5/4)' }[k]}I，壓掉的方向會長回來` }), own = (C, say) => ({ on: 'b', C, say });
  const BOSSES = [
    { name: '對角 BOSS', hp: 45, B: diag(1.5, 1, .5), ops: [grow(1.25, 1, 1), back(.5), grow(1, 1.25, 1)] },
    { name: '旋轉 BOSS', hp: 70, B: diag(2.25, 1, 1), ops: [own(CARDS.rz.C, '把自己繞 z 轉 90 度，x、y 互換'), back(.5), own(CARDS.rx.C, '把自己繞 x 轉 90 度，y、z 互換')] },
    { name: '壓縮 BOSS', hp: 95, B: [1.75, .5, 0, .5, 1.75, 0, 0, 0, 1.75], ops: [hurt(.75, 1, 1), hurt(1, .75, 1), back(.5), hurt(1, 1, .75)] },
    { name: '剪切 BOSS', hp: 125, B: [2, .5, 0, 0, 2, .5, 0, 0, 1.75], ops: [own([1, .5, 0, 0, 1, 0, 0, 0, 1], '把自己的第一列加上 1/2 × 第二列'), back(.5), own([1, 0, 0, 0, 1, .5, 0, 0, 1], '把自己的第二列加上 1/2 × 第三列'), hurt(.75, .75, .75)] },
    { name: '特徵向量 BOSS', hp: 200, B: [2.375, .375, 0, .375, 2.375, 0, 0, 0, 2], ops: [own([1.25, .25, 0, .25, 1.25, 0, 0, 0, 1], '乘一個矩陣，往特徵向量 (1, 1, 0) 拉長 3/2'), hurt(.75, 1, .75), back(.5)] },
  ];

  // 一列太長就縮回上限，方向不變
  function cap(M) { return M.map((x, k) => { const L = len(M, Math.floor(k / 3)); return L > CAP ? x * CAP / L : x; }); }
  const flat = (B, is) => B.map((x, k) => is.includes(Math.floor(k / 3)) ? 0 : x);
  const left = (C, M) => cap(LA.times(C || M, M));
  const opApply = (op, s) => op.on === 'add' ? { ...s, B: cap(s.B.map((x, i) => x + op.k * I[i])) } : op.on === 'b' ? { ...s, B: left(op.C, s.B) } : { ...s, M: left(op.C, s.M) };
  const hit = (P, Q, i) => Math.max(1, Math.round(POWER * (len(P, i) - len(Q, i))));

  class Duel {
    constructor(seed, opt = {}) {
      this.seed = seed; this.rnd = LA.rng(seed); this.deck = (opt.deck || START).slice(); this.bosses = opt.bosses || BOSSES; this.hp = this.maxHp = HP; this.stage = -1;
      this.allies = []; this.wins = []; this.next();
    }
    shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    next() {
      this.stage++; this.boss = this.bosses[this.stage]; this.M = I.slice(); this.B = this.boss.B.slice(); this.foe = this.boss.hp; this.turn = 0;
      this.found = []; this.miss = []; this.last = null; this.hid = -9; this.how = ''; this.allies = this.allies.map(a => ({ ...a, used: false }));
      this.draw = this.shuffle(this.deck.slice()); this.used = []; this.hand = []; this.state = 'play'; this.deal();
    }
    deal() {
      this.used.push(...this.hand.filter(c => c)); this.hand = [];
      while (this.hand.length < HAND) { if (!this.draw.length) { if (!this.used.length) break; this.draw = this.shuffle(this.used); this.used = []; } this.hand.push(this.draw.pop()); }
      this.plays = PLAYS; this.turn++; this.undo = []; this.safe = false; this.turned = false;
      this.op = this.boss.ops[(this.turn - 1) % this.boss.ops.length];
      // BOSS 挑現在差距最大的方向，先講出來。之後玩家改了矩陣，它也不改方向
      const gap = [0, 1, 2].map(i => len(this.B, i) - len(this.M, i)); this.aim = gap.indexOf(Math.max(...gap));
    }
    result(k, on) { return left(CARDS[this.hand[k]].C, this[on]); }

    /* ----- 出手前：每回合兩次，牌、零空間、反矩陣、隊友共用 ----- */
    spend(change) {
      this.undo.push(Object.fromEntries(['M', 'B', 'hand', 'used', 'plays', 'safe', 'turned', 'hid', 'allies'].map(k => [k, this[k]])));
      Object.assign(this, change); this.plays--; if (!SK.rank(this.B)) this.win('erase'); return true;
    }
    play(k, on) {
      const c = this.hand[k]; if (this.state !== 'play' || !c || !this.plays) return false;
      return this.spend({ [on]: this.result(k, on), hand: this.hand.map((x, i) => i === k ? null : x), used: CARDS[c].once ? this.used : [...this.used, c] });
    }
    back() { const u = this.undo.pop(); if (!u || this.state !== 'play') return false; Object.assign(this, u); return true; }
    get rank() { return SK.rank(this.B); }
    // 不能用的時候說原因，能用回傳空字串
    whyNot(what, i) {
      if (this.state !== 'play') return '這場結束了';
      if (what === 'press') {
        const a = len(this.M, i), b = len(this.B, i);
        return b < 1e-9 ? '已經壓掉了' : a + 1e-9 < PRESS * b ? `你的長度要有它的 ${PRESS} 倍` : '';
      }
      if (what === 'look') { const n = this.known.filter(f => f.ok).length + this.more; return n < 3 ? `看不穿。它現在只有 ${n} 個不相依的特徵向量，要 3 個才拆得開。${this.cure.say}` : ''; }
      if (what === 'tame') { const n = this.ready; return n < 3 ? `還差 ${3 - n} 個特徵向量` : this.foe > this.boss.hp * TAME ? `它的血要先降到 ${Math.floor(this.boss.hp * TAME)} 以下` : ''; }
      if (!this.plays) return '這回合的兩次用完了';
      if (what === 'hide') return this.safe ? '已經站進去了' : this.rank === 3 ? '它的秩是 3，沒有壓掉任何方向，零空間只有原點，站不進去' : this.hid === this.turn - 1 ? '上回合用過，要隔一回合' : '';
      if (what === 'turn') return !this.last ? '它還沒做過操作' : this.turned ? '已經抵消了' : this.last.on === 'add' ? '它上次做的是加法，不是乘法，反矩陣抵消不了' : !SK.inverse(this.last.C) ? '它乘的矩陣會壓掉方向，沒有反矩陣' : '';
      return this.allies[i]?.used === false ? '' : '這場用過了';
    }
    // 看不穿的時候，算算看有沒有辦法讓它看得穿：先試反矩陣，再試手上的牌
    get cure() {
      const clear = X => SK.eigen(X).length === 3;
      if (this.last?.on === 'b' && !this.whyNot('turn') && clear(this.turned_()[1])) return { ok: true, say: '用反矩陣抵消它上次的操作，就看得穿' };
      const cs = this.plays ? [...new Set(this.hand.filter(c => c && clear(left(CARDS[c].C, this.B))))] : [];
      return cs.length ? { ok: true, cards: cs, say: `把${cs.map(c => `「${CARDS[c].name}」`).join('或')}乘到它身上，就看得穿` } : { ok: false, say: this.plays ? '手上沒有能讓它看得穿的牌，下回合換了牌再看' : '下回合再看' };
    }
    // 零空間：站在 Bx = 0 的地方，它這回合打不到你
    hide() { return !this.whyNot('hide') && this.spend({ safe: true, hid: this.turn }); }
    // 反矩陣：它剛乘了 C，就乘 C⁻¹
    turned_() { const t = this.last.on === 'b' ? 'B' : 'M'; return [t, left(SK.inverse(this.last.C), this[t])]; }
    turnBack() { if (this.whyNot('turn')) return false; const [t, X] = this.turned_(); return this.spend({ [t]: X, turned: true }); }
    // 隊友：把收服時的矩陣乘到自己身上
    call(i) { return !this.whyNot('call', i) && this.spend({ M: left(this.allies[i].A, this.M), allies: this.allies.map((a, k) => k === i ? { ...a, used: true } : a) }); }

    /* ----- 特徵向量：找到的記下來，B 變了就重新檢查 ----- */
    get known() { return this.found.map(v => { const l = SK.eigenAt(this.B, v); return { v, l, ok: l !== null }; }); }
    get ready() { return SK.pick(this.known.filter(f => f.ok).map(f => f.v)).length; }
    get more() { return SK.eigen(this.B, this.known.filter(f => f.ok).map(f => f.v)).length; }
    get cands() {
      const have = this.known.filter(f => f.ok).map(f => f.v), key = this.B.map(x => x.toFixed(6)).join() + '|' + have.join('/');
      if (this.memo?.key !== key) { let s = this.seed; for (const c of key) s = Math.imul(s ^ c.charCodeAt(0), 16777619); this.memo = { key, list: SK.guess(this.B, have, LA.rng(s >>> 0)) }; }
      return this.memo.list.map(v => ({ v, out: this.miss.some(u => u.join() === v.join() && SK.eigenAt(this.B, u) === null) }));
    }

    /* ----- 出手：打、投影、看方向，三選一，做完換 BOSS ----- */
    damage(i) { return hit(this.M, this.B, i); }
    threat() { return this.safe ? 0 : hit(this.B, this.M, this.aim); }
    attack(i) { if (this.state !== 'play') return null; const dealt = this.damage(i); this.foe = Math.max(0, this.foe - dealt); return this.reply({ act: 'hit', i, dealt }, this.foe ? '' : 'hit'); }
    // is：要壓掉的方向，像 [0, 2]
    press(is) {
      if (!is.length || is.length > SIDES || new Set(is).size < is.length || is.some(i => this.whyNot('press', i))) return null;
      this.B = flat(this.B, is); return this.reply({ act: 'press', is, rank: this.rank }, this.rank ? '' : 'erase');
    }
    look(k) {
      const c = this.cands[k]; if (this.whyNot('look') || !c || c.out) return null;
      const l = SK.eigenAt(this.B, c.v), ok = l !== null;
      if (ok) this.found = [...this.found.filter(u => u.join() !== c.v.join()), c.v]; else { this.miss.push(c.v); this.hp = Math.max(0, this.hp - MISS); }
      return this.reply({ act: 'look', v: c.v, l, ok, w: LA.mul(this.B, ...c.v) }, '');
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
      if (how === 'tame') this.allies = [...this.allies, { name: this.boss.name, A: this.B.slice(), used: false, ls: this.known.filter(f => f.ok).map(f => f.l) }];
      this.state = this.stage === this.bosses.length - 1 ? 'win' : 'pick'; this.choices = this.state === 'pick' && how !== 'tame' ? this.offer() : [];
    }
    offer() { return this.shuffle(REWARDS.slice()).slice(0, 3); }
    // 收服的獎勵是隊友，沒有牌可以選，k 不用給
    pick(k) { if (this.state !== 'pick' || (this.choices.length && !this.choices[k])) return false; if (this.choices.length) this.deck.push(this.choices[k]); this.next(); return true; }
  }

  /* ---------- 教學：固定的 BOSS 和手牌，一步一步做 ---------- */
  const same = { on: 'b', C: CARDS.rz.C, say: '把自己繞 z 轉 90 度' };
  const PRACTICE = [
    { name: '扣血', hp: 36, B: diag(1.5, .5, 2), ops: [grow(1, 1, 1.25), back(.5)] },
    { name: '消滅', hp: 60, B: diag(.4, .8, .4), ops: [grow(1, 1.25, 1), grow(1.25, 1, 1)] },
    { name: '收服', hp: 6, B: [1.5, .5, 0, .5, 1.5, 0, 0, 0, 1.25], ops: [back(.5), same, back(.5)] },
  ];
  // want：這一步要做的事。[牌, 對象] 或 [動作, 第幾個]。沒有 want 就按「知道了」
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
    { say: '扣 20 變成扣 1。現在打 z，把血扣光。', want: ['打', 2] },
    // 消滅
    { say: '第二種贏法是消滅，不用扣光血。把它的 x、y、z 三個方向都壓扁，它就消失。你的長度要有它的 2.5 倍才壓得動。' },
    { say: '你的 x、z 都是 1，它是 0.4，剛好 2.5 倍。點「投影」，選 x 和 z，按「壓下去」。一次最多壓兩個方向，會用掉這回合的出手。', want: ['press', [0, 2]] },
    { say: '橢球被壓成一條線。但它剛剛把自己的 y 乘 5/4，變長了。點「反矩陣」，乘 C⁻¹ 就抵消。', want: ['turn', 0] },
    { say: 'y 回到 0.8，還是太長，這回合壓不動。先防守：被壓掉的方向叫零空間。點「零空間」站進去，它這回合打不到你。', want: ['hide', 0] },
    { say: '會扣的血變成 0。出手還沒用，按「打 x」。', want: ['打', 0] },
    { say: '它又想拉長 x，可是 x 已經是 0，乘多少都是 0。點「壓縮 y」乘對手，把 y 變成 0.4。', want: ['cy', 'B'] },
    { say: '點「投影」，壓掉最後的 y，秩變成 0。', want: ['press', [1]] },
    // 收服
    { say: '第三種贏法是收服。它的矩陣會把大部分的箭頭轉歪，只有幾個方向乘完還在原來的線上，那就是特徵向量。找齊三個，就能把它拆開。' },
    { say: '它的血也要剩一半以下。先點「拉長 z」乘自己。', want: ['sz', 'M'] },
    { say: '打 z，扣 3，剛好剩一半。', want: ['打', 2] },
    { say: '點「特徵向量」。圖上虛線是你選的方向，粗箭頭是乘完的結果。選粗箭頭還在虛線上的那個：(1, 1, 0)。', want: ['look', [1, 1, 0]] },
    { say: '找到第一個。可是它把自己轉了 90 度，線的方向改了，這個暫時不算。點「反矩陣」把它轉回來。', want: ['turn', 0] },
    { say: '轉回來就又算了。再找一個：(1, −1, 0)。', want: ['look', [1, -1, 0]] },
    { say: '它加了 (1/2)I，每個方向都多伸長 1/2，線沒有歪，所以找到的還算。找最後一個：(0, 0, 1)。', want: ['look', [0, 0, 1]] },
    { say: '三個都找到了，血也夠低。按「拆開收服」。', want: ['tame', 0] },
  ];
  const HANDS = [[['sx', 'cx', 'rz', 'hx'], ['rz', 'sy', 'hz', 'up'], ['pz', 'sz', 'cy', 'hx']], [['sx', 'cx', 'hz', 'sy'], ['sy', 'sx', 'rz', 'hx'], ['cy', 'hz', 'cx', 'rx']], [['sz', 'cx', 'hx', 'rz'], ['sy', 'cy', 'hz', 'rx'], ['sx', 'cz', 'hx', 'rz'], ['sy', 'cx', 'hz', 'rx'], ['sx', 'cy', 'hx', 'rz']]];
  const FROM = [0, 10, 17];
  class Lesson extends Duel {
    constructor(part = 0) { super(1, { bosses: PRACTICE }); while (this.stage < part) this.next(); this.step = FROM[part]; }
    deal() { super.deal(); this.hand = HANDS[this.stage][this.turn - 1].slice(); }
    get tip() { return STEPS[this.step]; }
    ok() { if (this.tip && !this.tip.want) this.step++; }
    allow(a, b) { const w = this.state === 'play' && this.tip?.want; return !!w && w[0] === a && String(w[1]) === String(b); }
    did(r) { if (r) { this.undo = []; this.step++; } return r; }
    play(k, on) { return this.allow(this.hand[k], on) && this.did(super.play(k, on)); }
    attack(i) { return this.allow('打', i) ? this.did(super.attack(i)) : null; }
    press(is) { return this.allow('press', is) ? this.did(super.press(is)) : null; }
    look(k) { return this.allow('look', this.cands[k]?.v) ? this.did(super.look(k)) : null; }
    hide() { return this.allow('hide', 0) && this.did(super.hide()); }
    turnBack() { return this.allow('turn', 0) && this.did(super.turnBack()); }
    tame() { return this.allow('tame', 0) && this.did(super.tame()); }
  }

  const DL = { flat, SIDES, PRESS, TAME, MISS, HEAL, Lesson, STEPS, FROM, PRACTICE, Duel, CARDS, BOSSES, START, REWARDS, AXIS, CAP, POWER, PLAYS, HAND, HP, I, len, lens, left, opApply, hit };
  if (typeof module !== 'undefined') module.exports = DL; else root.DL = DL;
})(this);
