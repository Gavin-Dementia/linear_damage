// 圖上的把手：抓哪裡、往哪拖、會停在哪幾格。只算數學，畫在哪裡由 duelui.js 決定。
// 一個把手有幾個停點，d 是要拖多遠（像素，正負是方向），C 是那一格的矩陣，act 是放手之後做的事。
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', DL = node ? require('./duel.js') : root.DL, SK = node ? require('./duel-skill.js') : root.SK, LA = node ? require('./linalg.js') : root.LA;
  const { CARDS, AXIS, I, left, flat } = DL, FULL = 44, FAR = 80;

  // on：'M' 是自己，'B' 是對手。only：只看某一張牌
  function handles(g, on, sides = [], only = -1) {
    if (g.state !== 'play') return [];
    const want = g.tip ? g.tip.want || [] : null, out = [], can = (a, b) => !want || (want[0] === a && String(want[1]) === String(b)), base = on === 'B' ? flat(g.raw.B, sides) : g.raw.M;
    const add = (kind, i, stops) => { const list = []; for (const s of stops) if (!list.some(x => x.d === s.d)) list.push(s); if (list.length) out.push({ id: on + kind + i, on, kind, i, base, stops: list.sort((a, b) => a.d - b.d) }); };
    const card = (name, ds) => {
      const k = g.hand.findIndex((c, k) => c === name && (only < 0 || only === k)); if (k < 0 || !g.plays || sides.length || !can(name, on)) return [];
      const { steps } = CARDS[name]; return steps.map((s, n) => ({ d: ds[n], C: s.C, say: s.say, act: { card: k, on, s: n } })).filter((_, n) => !want || n === (want[2] ?? steps.length - 1));
    };
    AXIS.forEach((a, i) => {
      const stops = [...card('s' + a, [FULL / 2, FULL]), ...card('c' + a, [-FULL / 2, -FULL]), ...(i ? [] : card('long', [FAR]))];
      // 推到中心：先看投影這招能不能用，不行再看有沒有投影牌
      const press = on === 'B' && only < 0 && !sides.includes(i) && sides.length < DL.SIDES && !g.whyNot('press', i) && (!want || (want[0] === 'press' && want[1].includes(i)));
      if (press) stops.push({ d: -FAR, C: flat(I, [i]), say: `壓掉 ${a}`, act: { press: i } }); else stops.push(...card('p' + a, [-FAR]));
      add('tip', i, stops); add('push', i, card('h' + a, [-FULL, -FULL / 2, FULL / 2, FULL]));
    });
    add('turn', 2, card('rz', [-60, -32, 32, 60])); add('turn', 0, card('rx', [-60, -32, 32, 60])); add('size', 0, [...card('up', [FULL]), ...card('down', [-FULL])]);
    if (only < 0 && !sides.length && !g.whyNot('turn') && can('turn', 0)) { const [t] = g.turned_(); if (t === on) add('back', 0, [{ d: 60, C: SK.inverse(g.last.C), say: '倒轉它剛才的變形', act: { back: true } }]); }
    return out;
  }
  // 拖了 d 之後的樣子：矩陣照兩格之間的比例變，靠近停點就吸住。放手做 stop，太短就是 null（取消）
  function pull(h, d) {
    const zero = { d: 0, C: I, say: '', act: null }, all = [...h.stops, zero].sort((a, b) => a.d - b.d); d = Math.max(all[0].d, Math.min(all[all.length - 1].d, d));
    const stop = all.reduce((a, b) => Math.abs(b.d - d) < Math.abs(a.d - d) ? b : a), snap = Math.abs(stop.d - d) < 8 ? stop.d : d;
    let j = all.findIndex(s => s.d >= snap - 1e-9); if (all[j].d === snap || !j) return { X: left(all[j].C, h.base), stop: all[j].act ? all[j] : null, d: all[j].d };
    const a = all[j - 1], b = all[j], t = (snap - a.d) / (b.d - a.d);
    // 停在不動的那一格旁邊時，轉動要真的用轉的
    const C = a === zero ? SK.path(b.C, t) : b === zero ? SK.path(a.C, 1 - t) : h.kind === 'turn' ? LA.times(SK.path(LA.times(b.C, SK.inverse(a.C)), t), a.C) : a.C.map((x, i) => x + (b.C[i] - x) * t);
    return { X: left(C, h.base), stop: stop.act ? stop : null, d: snap };
  }
  const HD = { handles, pull, FULL, FAR };
  if (node) module.exports = HD; else root.HD = HD;
})(this);
