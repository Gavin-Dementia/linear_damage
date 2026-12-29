// 遊戲規則。不碰畫面，所以能在 Node 裡測試、讓機器人試打。
// 地面是 z = 0 上的 [-1, 1] × [-1, 1]，原點在中央，z 軸向上。
// 子彈的位置是三維向量；玩家只在地面上走。
(function (root) {
  'use strict';
  const LA = typeof module !== 'undefined' ? require('./linalg.js') : root.LA;

  const BULLET_R = 0.022, PLAYER_R = 0.015, BOSS_R = 0.11, SPEED = 0.95;
  const REACH = 0.1;                      // 子彈低於這個高度才碰得到人

  const PHASES = [
    { hp: 170, casts: 4, dots: 20, aim: 0.95, fan: 1, beam: 0.10 },
    { hp: 260, casts: 4, dots: 28, aim: 0.72, fan: 1, beam: 0.115 },
    { hp: 380, casts: 4, dots: 34, aim: 0.62, fan: 3, beam: 0.13 },
    { hp: 520, casts: 4, dots: 44, aim: 0.50, fan: 3, beam: 0.145 },
    { hp: 700, casts: 5, dots: 50, aim: 0.42, fan: 5, beam: 0.16 },
  ];

  const UPGRADES = [
    { id: 'scale', name: '純量乘法', math: 'k·v', text: '傷害 ×1.3', max: 9, apply: g => { g.mods.damage *= 1.3; } },
    { id: 'add', name: '向量加法', math: 'u + v', text: '左右各多一條彈道。離 BOSS 近才打得中', max: 2, apply: g => { g.mods.side++; } },
    { id: 'preview', name: '線性預視', math: 'x → Ax', text: '乘矩陣之前，先看到每顆子彈會到哪', max: 1, apply: g => { g.mods.preview = true; } },
    { id: 'identity', name: '單位矩陣', math: 'Ix = x', text: '每階段擋一次傷害', max: 2, apply: g => { g.mods.shield++; } },
    { id: 'zero', name: '零矩陣 +2', math: 'Ox = 0', text: '多兩次零矩陣', max: 9, apply: g => { g.bombs += 2; } },
    { id: 'normalize', name: '正規化', math: 'v / |v|', text: '你的判定點縮小三成', max: 2, apply: g => { g.mods.size *= 0.7; } },
    { id: 'shift', name: '平移', math: 'x + b', text: '移動速度 +15%', max: 2, apply: g => { g.mods.speed *= 1.15; } },
    { id: 'rank', name: '升秩', math: 'rank + 1', text: '生命上限 +1，回復 2', max: 3, apply: g => { g.maxHp++; g.hp = Math.min(g.maxHp, g.hp + 2); } },
    { id: 'orthogonal', name: '正交補', math: 'x ⊥ v₁', text: '站得離主特徵方向越垂直，傷害越高，最多 +60%', max: 1, apply: g => { g.mods.orthogonal = true; } },
    { id: 'edge', name: '貼線', math: 'd(x, v₁) < 0.25', text: '靠近主特徵向量那條線時，傷害 ×1.8', max: 1, apply: g => { g.mods.edge = true; } },
  ];

  const ease = t => t * t * (3 - 2 * t);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // 半球面上平均分布的點
  function dome(n, r, turn = 0) {
    return Array.from({ length: n }, (_, i) => {
      const z = (i + 0.5) / n, w = Math.sqrt(1 - z * z), a = turn + i * 2.39996;
      return [r * w * Math.cos(a), r * w * Math.sin(a), Math.max(0.03, r * z)];
    });
  }

  class Game {
    constructor(seed, { firstRun = false } = {}) {
      this.rand = LA.rng(seed);
      const r = this.rand();
      // 第一次玩兩個特徵值都是正的；之後才會抽到負的（子彈會翻到另一側）
      this.signs = firstRun || r < 0.4 ? [1, 1] : r < 0.75 ? [1, -1] : r < 0.9 ? [-1, 1] : [-1, -1];
      this.A = LA.bossMatrix(this.rand, this.signs);
      this.eig = LA.eig(this.A);
      this.line = this.eig[0].vector;
      this.M = LA.I;                      // 目前套在畫面上的矩陣
      this.player = { x: 0, y: -0.7 };
      this.hp = this.maxHp = 4;
      this.bombs = 2;
      this.inv = 1.5;
      this.mods = { damage: 1, side: 0, preview: false, shield: 0, size: 1, speed: 1, orthogonal: false, edge: false };
      this.taken = {};
      this.bullets = []; this.shots = []; this.collapse = null;
      this.events = [];
      this.time = 0; this.hits = 0; this.revealed = false;
      this.state = 'play';
      this.startPhase(0);
    }

    startPhase(n) {
      this.phase = n;
      this.cfg = PHASES[n];
      this.bossHp = this.cfg.hp;
      this.shield = this.mods.shield;
      this.cycle = -1;
      this.shotT = 0; this.aimT = 1.5;
      this.startCycle();
    }

    // 一波：放圖形 → 重複乘 A → 沿主特徵向量放光束
    startCycle() {
      this.cycle++;
      const steps = [['spawn', 1.3]];
      const flip = this.signs[0] < 0 ? 1.15 : this.signs[1] < 0 ? 0.95 : 0.75;
      for (let i = 0; i < this.cfg.casts; i++) {
        steps.push(['charge', 0.75], ['cast', flip], ['gap', 0.45]);
        if (i === 0) steps.push(['spawn', 0.9]); // 早點放，之後至少再乘三次才會擠成線
      }
      steps.push(['aim', 1.25], ['beam', 0.55], ['rest', 0.6]);
      this.steps = steps;
      this.enter();
    }

    enter() {
      const [kind, dur] = this.steps.shift();
      this.step_ = kind; this.dur = dur; this.t = 0;
      if (kind === 'spawn') this.spawnShape();
      if (kind === 'beam') { this.bullets = []; this.revealed = true; }
      this.events.push({ type: kind });
    }

    leave() {
      if (this.step_ === 'cast') {
        for (const b of this.bullets) {
          const [x, y, z] = LA.mul(this.A, b.qx, b.qy, b.qz);
          // 速度也是向量，一起乘；長度維持原樣，否則幾次之後不是飛走就是停住
          const [vx, vy] = LA.mul(this.A, b.vx, b.vy, 0);
          const k = Math.hypot(b.vx, b.vy) / (Math.hypot(vx, vy) || 1);
          b.qx = x; b.qy = y; b.qz = z; b.vx = vx * k; b.vy = vy * k;
        }
        this.M = LA.I;
      }
      if (this.steps.length) this.enter(); else this.startCycle();
    }

    get castNext() { return this.step_ === 'charge'; }
    // 第一階段第一波一定給預視，當作教學
    get showPreview() { return this.castNext && (this.mods.preview || (this.phase === 0 && this.cycle === 0)); }

    addBullet(x, y, z, vx, vy, arm) {
      if (this.bullets.length < 260) this.bullets.push({ qx: x, qy: y, qz: z, x, y, z, vx, vy, arm });
    }

    spawnShape() {
      const n = Math.round((this.cfg.dots + Math.min(12, this.cycle * 3)) * 1.4), R = this.rand;
      const pts = [], turn = R() * Math.PI * 2;
      const kind = this.phase === 0 && this.cycle === 0 ? 0 : Math.floor(R() * 4);
      if (kind === 0) pts.push(...dome(n, 0.8, turn));      // 半球：乘 A 變橢球，再變成一根針
      else if (kind === 1) {                                // 方塊：乘 A 變平行六面體
        const m = Math.max(3, Math.round(Math.sqrt(n / 3))), gap = 1.5 / (m - 1);
        for (let k = 0; k < 3; k++) for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) pts.push([-0.75 + i * gap, -0.75 + j * gap, 0.04 + k * 0.35]);
      } else if (kind === 2) {                              // 圓錐：幾條過原點、往上斜的射線
        const arms = 6;
        for (let i = 0; i < n; i++) {
          const a = turn + (i % arms) / arms * Math.PI * 2, t = 0.25 + Math.floor(i / arms) / Math.ceil(n / arms) * 0.7;
          pts.push([t * Math.cos(a), t * Math.sin(a), t * (i % 2 ? 0.75 : 0.06)]);
        }
      } else {                                              // 螺旋：一邊繞一邊往上
        for (let i = 0; i < n; i++) {
          const a = turn + i * 0.5, t = 0.9 - 0.6 * i / n;
          pts.push([t * Math.cos(a), t * Math.sin(a), 0.03 + 0.9 * i / n]);
        }
      }
      for (const [x, y, z] of pts) {
        const r = Math.hypot(x, y) || 1e-6;
        if (z < 0.2 && (r < 0.15 || Math.hypot(x - this.player.x, y - this.player.y) < 0.13)) continue;
        this.addBullet(x, y, z, x / r * 0.04, y / r * 0.04, 0.9);
      }
    }

    aimed(dt) {
      if (!['spawn', 'charge', 'gap'].includes(this.step_)) return;
      // 剩不到兩次矩陣時停火，不然新子彈來不及擠到線上，玩家會看不出線
      if (this.steps.filter(k => k[0] === 'cast').length < 2) return;
      if ((this.aimT -= dt) > 0) return;
      this.aimT = this.cfg.aim;
      const a = Math.atan2(this.player.y, this.player.x), n = this.cfg.fan;
      for (let i = 0; i < n; i++) {
        const f = (i - (n - 1) / 2) * 0.3, c = Math.cos(a + f), s = Math.sin(a + f);
        this.addBullet(c * 0.13, s * 0.13, 0.03, c * 0.42, s * 0.42, 0);
      }
    }

    // input: { mx, my } 方向（長度 ≤ 1）、{ dx, dy } 拖曳還沒走完的位移、slow、bomb
    // 回傳本步實際移動量，讓畫面端扣掉拖曳位移
    update(dt, input = {}) {
      if (this.state !== 'play') return [0, 0];
      this.time += dt;
      this.inv = Math.max(0, this.inv - dt);
      const moved = this.move(dt, input);
      if (input.bomb) this.zero();

      this.t += dt;
      if (this.t >= this.dur) this.leave();
      if (this.step_ === 'cast') this.M = LA.lerp(LA.I, this.A, ease(clamp(this.t / this.dur, 0, 1)));
      this.aimed(dt);
      this.moveBullets(dt);
      this.fire(dt);
      if (this.collapse && (this.collapse.t += dt / 0.35) >= 1) this.collapse = null;
      if (this.state === 'play') this.collide();
      return moved;
    }

    move(dt, { mx = 0, my = 0, dx = 0, dy = 0, slow = false }) {
      const p = this.player, ox = p.x, oy = p.y;
      let step = SPEED * this.mods.speed * dt;
      const l = Math.hypot(mx, my);
      if (l > 0) {
        if (slow) step *= 0.45;
        const k = step / Math.max(1, l);
        p.x += mx * k; p.y += my * k;
      } else if (dx || dy) {
        const d = Math.hypot(dx, dy), k = Math.min(1, step * 1.5 / d); // 手指移動較難微調，上限放寬
        p.x += dx * k; p.y += dy * k;
      }
      p.x = clamp(p.x, -0.98, 0.98); p.y = clamp(p.y, -0.98, 0.98);
      return [p.x - ox, p.y - oy];
    }

    moveBullets(dt) {
      const casting = this.step_ === 'cast';
      for (const b of this.bullets) {
        if (b.arm > 0) b.arm -= dt;
        if (!casting) { b.qx += b.vx * dt; b.qy += b.vy * dt; }
        [b.x, b.y, b.z] = casting ? LA.mul(this.M, b.qx, b.qy, b.qz) : [b.qx, b.qy, b.qz];
      }
      this.bullets = this.bullets.filter(b => Math.abs(b.x) < 1.3 && Math.abs(b.y) < 1.3);
    }

    get damage() {
      const { x, y } = this.player, r = Math.hypot(x, y) || 1e-6, d = LA.lineDist(x, y, this.line);
      let k = 2 - 1.4 * clamp((r - 0.25) / 0.7, 0, 1);      // 越近越痛：2 倍到 0.6 倍
      if (this.mods.orthogonal) k *= 1 + 0.6 * d / r;
      if (this.mods.edge && d < 0.25) k *= 1.8;
      return k * this.mods.damage;
    }

    fire(dt) {
      if ((this.shotT -= dt) <= 0) {
        this.shotT += 0.125;
        const { x, y } = this.player, a = Math.atan2(-y, -x), dmg = this.damage;
        for (let i = -this.mods.side; i <= this.mods.side; i++) {
          const t = a + i * 0.2;
          this.shots.push({ x, y, vx: Math.cos(t) * 2.6, vy: Math.sin(t) * 2.6, dmg: i ? dmg * 0.35 : dmg });
        }
      }
      this.shots = this.shots.filter(s => {
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (Math.hypot(s.x, s.y) < BOSS_R) { this.hurtBoss(s.dmg, s); return false; }
        return Math.abs(s.x) < 1.1 && Math.abs(s.y) < 1.1;
      });
    }

    hurtBoss(dmg, at) {
      if (this.state !== 'play') return;
      this.bossHp -= dmg;
      if (at) this.events.push({ type: 'spark', x: at.x, y: at.y });
      if (this.bossHp > 0) return;
      this.bossHp = 0;
      this.bullets = []; this.shots = []; this.M = LA.I;
      if (this.phase === PHASES.length - 1) { this.state = 'win'; this.revealed = true; this.events.push({ type: 'win' }); return; }
      this.state = 'pick';
      this.choices = this.draw();
      this.events.push({ type: 'pick' });
    }

    draw() {
      const pool = UPGRADES.filter(u => (this.taken[u.id] || 0) < u.max), out = [];
      while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(this.rand() * pool.length), 1)[0]);
      return out;
    }

    choose(i) {
      const u = this.state === 'pick' && this.choices[i];
      if (!u) return;
      this.taken[u.id] = (this.taken[u.id] || 0) + 1;
      u.apply(this);
      this.state = 'play';
      this.inv = 1.5;
      this.startPhase(this.phase + 1);
    }

    // 零矩陣：所有子彈乘 O，落到原點。BOSS 就站在原點，吃下這些子彈。
    zero() {
      if (this.bombs <= 0 || this.collapse) return;
      this.bombs--;
      this.collapse = { t: 0, points: this.bullets.map(b => [b.x, b.y, b.z]) };
      const n = this.bullets.length;
      this.bullets = [];
      this.inv = Math.max(this.inv, 1);
      this.events.push({ type: 'zero' });
      this.hurtBoss(n * 0.6);
    }

    collide() {
      if (this.inv > 0) return;
      const { x, y } = this.player, pr = PLAYER_R * this.mods.size;
      if (this.step_ === 'beam' && LA.lineDist(x, y, this.line) < this.cfg.beam + pr) return this.hit('beam');
      if (Math.hypot(x, y) < BOSS_R + pr) return this.hit('boss');
      for (const b of this.bullets) {
        if (b.arm <= 0 && b.z < REACH && Math.hypot(b.x - x, b.y - y) < BULLET_R + pr) return this.hit('bullet');
      }
    }

    hit(by) {
      const { x, y } = this.player;
      this.inv = 1.6;
      this.bullets = this.bullets.filter(b => Math.hypot(b.x - x, b.y - y) > 0.22 || b.z > 0.35);
      if (this.shield > 0) { this.shield--; this.events.push({ type: 'block' }); return; }
      this.hits++; this.hp--; this.lastHit = by;
      this.events.push({ type: 'hit', by });
      if (this.hp <= 0) { this.state = 'lose'; this.revealed = true; this.events.push({ type: 'lose' }); }
    }
  }

  const E = { Game, PHASES, UPGRADES, BULLET_R, PLAYER_R, BOSS_R, REACH, dome };
  if (typeof module !== 'undefined') module.exports = E; else root.Engine = E;
})(this);
