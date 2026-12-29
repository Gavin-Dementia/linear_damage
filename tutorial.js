// 教學。用同一套規則，把出招拆開，一步一步做。做錯就重來，不會扣到死。
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const LA = node ? require('./linalg.js') : root.LA;
  const { Game, dome } = node ? require('./engine.js') : root.Engine;

  const FIRST = [1.1, 0.3, 0.3, 0.3, 0.5, -0.2, 0, 0, 0.5];     // 第三步用，線偏向 x 軸
  const SECOND = [0.5, -0.4, 0.2, -0.3, 1.0, 0.3, 0, 0, 0.4];   // 第四步用，線偏向 y 軸

  const LESSONS = [
    {
      id: 'move',
      text: t => `走到圈裡。${t.touch ? '在畫面任何地方拖曳' : '用方向鍵或 WASD'}（${t.done} / 3）`,
      start(t) { t.done = 0; t.targets = [[0.5, -0.5], [0.5, 0.5], [-0.5, -0.5]]; t.target = t.targets[0]; },
      tick(t) {
        if (!t.near(t.target)) return;
        t.done++; t.target = t.targets[t.done] || null;
        t.events.push({ type: 'pick' });
        if (!t.target) t.next();
      },
    },
    {
      id: 'view',
      text: t => t.turned < 1.2 ? `轉動視角：${t.touch ? '拖曳下面的矩陣 V' : '按 Q、E、R、F，或拖曳矩陣 V'}。畫面上每一點 x 都先乘 V`
        : `V 是旋轉矩陣，只換方向，長度不變。${t.touch ? '點一下 V' : '按 C'} 可以回正`,
      button: t => t.turned < 1.2 ? '' : '下一步',
      start(t) { t.turned = 0; for (const p of dome(30, 0.7)) t.addBullet(...p, 0, 0, 0.4); },
      press(t) { t.next(); },
      safe: true,
    },
    {
      id: 'height',
      text: t => t.retries ? '那顆貼著地面。找子彈浮在空中的缺口，走過去' : '空中的子彈碰不到你，影子是它在地面的位置。從缺口走到圈裡',
      start(t) {
        t.player = { x: -0.5, y: -0.5 }; t.target = [0.8, -0.45]; this.wall(t);
      },
      wall(t) {
        t.bullets = [];
        for (let y = -1; y <= 1.001; y += 0.08) t.addBullet(0.4, y, Math.abs(y + 0.45) < 0.2 ? 0.45 : 0.03, 0, 0, 0.3);
      },
      hit(t) { t.inv = 0; t.player = { x: -0.5, y: -0.5 }; this.wall(t); }, // 不給無敵時間，不然會穿牆
      tick(t) { if (t.near(t.target)) t.next(); },
    },
    {
      id: 'multiply', safe: true, matrix: FIRST, max: 4,
      text: t => t.casts === 0 ? '子彈排成半球，每顆的位置是向量 x。拿矩陣 A 乘它們'
        : t.casts < 4 ? `乘了 ${t.casts} 次。每顆從 x 移到 Ax，往地面落，也往一條線擠`
          : '剩一條線。它的方向是主特徵向量 v₁：Av₁ = λ₁v₁，乘了也不轉向',
      button: t => t.step_ === 'cast' ? '' : t.casts < 4 ? '乘一次 A' : '下一步',
      start(t) { t.casts = 0; t.shape(); },
      press(t) { if (t.casts < 4) { t.casts++; t.steps = [['cast', 1.1], ['idle', Infinity]]; t.enter(); } else t.next(); },
    },
    {
      id: 'line', matrix: SECOND, safe: t => t.step_ !== 'beam',
      text: t => t.step_ === 'beam' || t.step_ === 'rest' ? (t.failed ? '你站在線上。再來一次' : '避開了')
        : t.step_ === 'aim' ? 'BOSS 要沿那條線放光束。離開它'
          : t.retries ? '看子彈擠到哪條線，站到旁邊' : '換 BOSS 來乘。這是另一個矩陣，看出是哪條線',
      start(t) {
        t.failed = false; t.shape();
        t.steps = [['spawned', 1.2]];
        for (let i = 0; i < 4; i++) t.steps.push(['charge', 0.6], ['cast', 0.9], ['gap', 0.35]);
        t.steps.push(['aim', 2.2], ['beam', 0.7], ['rest', 1.3], ['idle', Infinity]);
        t.enter();
      },
      hit(t) { t.failed = true; },
      tick(t) { if (t.step_ === 'idle') { if (t.failed) this.start(t); else t.next(); } },
    },
    {
      id: 'zero', safe: true,
      text: t => t.wait ? '零矩陣把每個向量變成 0，子彈都落到原點'
        : `子彈太多躲不掉時，用零矩陣。${t.touch ? '按「零矩陣」' : '按空白鍵'}`,
      start(t) { t.bombs = 1; t.used = false; t.wait = 0; for (const [x, y, z] of dome(70, 0.9)) t.addBullet(x, y, z * 0.4, 0, 0, 0.6); },
      tick(t, dt) { if (t.bombs === 0) { t.wait += dt; if (t.wait > 2.2) t.next(); } },
    },
    {
      id: 'attack', hp: 70,
      text: () => '攻擊是自動的。靠近 BOSS 傷害較高，但不要撞到。把上面的血條打完',
      start(t) { t.bossHp = this.hp; },
    },
  ];

  class Tutorial extends Game {
    constructor({ touch = false } = {}) {
      super(1, { firstRun: true });
      this.tutorial = true; this.touch = touch; this.inv = 0; this.revealed = false;
      this.go(LESSONS[0].id);
    }

    get total() { return LESSONS.length; }
    get number() { return LESSONS.indexOf(this.lesson) + 1; }
    get text() { return this.lesson.text(this); }
    get button() { return this.lesson.button ? this.lesson.button(this) : ''; }
    get showPreview() { return false; }
    get safe() { const s = this.lesson?.safe; return typeof s === 'function' ? s(this) : !!s; }

    aimed() {}                                   // 教學裡 BOSS 不另外射子彈
    // 沒排招式時停在這裡
    startCycle() { this.cycle = 0; this.steps = [['idle', Infinity]]; this.enter(); }

    go(id) {
      const l = this.lesson = LESSONS.find(k => k.id === id);
      this.retries = 0; this.casts = 0; this.inv = 0; this.target = null; this.bullets = []; this.M = LA.I;
      if (l.matrix) { this.A = l.matrix; this.eig = LA.eig(l.matrix); this.line = this.eig[0].vector; }
      this.cfg = { ...this.cfg, hp: l.hp || 1, beam: 0.12 }; this.bossHp = this.cfg.hp;
      this.startCycle();
      l.start(this);
    }
    next() {
      const l = LESSONS[this.number];
      if (l) this.go(l.id); else this.state = 'done';
      this.events.push({ type: l ? 'pick' : 'done' });
    }
    press() { if (this.state === 'play' && this.button) this.lesson.press(this); }

    shape() { this.bullets = []; for (const p of dome(42, 0.8)) this.addBullet(...p, 0, 0, 0.7); }
    near([x, y]) { return Math.hypot(this.player.x - x, this.player.y - y) < 0.13; }

    update(dt, input) {
      const moved = super.update(dt, input);
      if (this.state === 'play') this.lesson.tick?.(this, dt);
      return moved;
    }
    collide() { if (!this.safe) super.collide(); }
    // 血只在最後一步會扣
    hurtBoss(dmg, at) {
      if (this.lesson?.id !== 'attack') { if (at) this.events.push({ type: 'spark', x: at.x, y: at.y }); return; }
      this.bossHp = Math.max(0, this.bossHp - dmg);
      if (at) this.events.push({ type: 'spark', x: at.x, y: at.y });
      if (this.bossHp === 0) this.next();
    }
    hit(by) {
      this.inv = 1.2; this.retries++;
      this.events.push({ type: 'hit', by });
      this.lesson.hit?.(this);
    }
  }

  const T = { Tutorial, LESSONS };
  if (node) module.exports = T; else root.Tut = T;
})(this);
