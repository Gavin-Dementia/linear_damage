// 算式。一條算式是一個陣列，裡面是數字、矩陣和符號，例如 [A, col(x), '=', col(y)]。
// 畫面照陣列排，測試也照陣列把等號兩邊算出來比對，所以寫出來的式子跟算的是同一份。
//   分數或小數        純量
//   [[..], [..]]      矩陣（元素也可以是文字，像未知數）
//   { M, sup }        右上角有 'T'、'−1' 或次方
//   { det: M }        行列式
//   { sq: x }         根號
//   { over: [上, 下] } 分數線，上下各是一條小算式
//   文字              + − · = ≠ → ，其他文字當成名字
(function (root) {
  'use strict';
  const LM = typeof module !== 'undefined' ? require('./labmath.js') : root.LM;
  const { show, dec, val, parse, same, T, mm } = LM;
  const SEP = ['=', '≠', '→', '，'], OP = ['+', '−', '·'];
  const isQ = x => x !== null && typeof x === 'object' && 'n' in x && 'd' in x;
  const isNum = x => typeof x === 'number' || isQ(x);
  const word = x => typeof x === 'string' ? x : typeof x === 'number' ? dec(x) : show(x);

  // 顯示的數字跟真正的值不一樣，就要寫 ≈
  function rounded(x) {
    if (typeof x === 'string') return false;
    if (typeof x === 'number') { const p = parse(dec(x)); return !p.ok || Math.abs(LM.num(p.value) - x) > 1e-13 * Math.max(1, Math.abs(x)); }
    if (isQ(x)) { const s = show(x); if (s.includes('/')) return false; const p = parse(s); return p.ok ? !same(p.value, x) : !(x.d === 1n && /^−?\d+$/.test(s)); }
    if (Array.isArray(x)) return x.flat().some(rounded);
    if (x.over) return x.over.some(l => l.some(rounded));
    return rounded(x.M ?? x.det ?? x.sq);
  }
  function sides(eq) {
    const out = [{ op: '', items: [] }];
    for (const x of eq) if (SEP.includes(x)) out.push({ op: x, items: [] }); else out[out.length - 1].items.push(x);
    for (let i = 1; i < out.length; i++) if (out[i].op === '=' && [out[i - 1], out[i]].some(s => s.items.some(rounded))) out[i].op = '≈';
    return out;
  }

  /* ---------- 畫面 ---------- */
  // hue：0 不上色，1 只有直的向量按 x、y、z 上色，2 矩陣的每一列也上色
  let hue = 0;
  const grid = (M, bar) => { const n = M[0].length, on = !bar && M.length > 1 && M.length < 4 && (hue > 1 || hue && n === 1); return `<span class="fm${bar ? ' bar' : ''}" style="grid-template-columns:repeat(${n},auto)">${M.flat().map((x, i) => `<span${on ? ` class="ax-${'xyz'[Math.floor(i / n)]}"` : ''}>${word(x)}</span>`).join('')}</span>`; };
  function item(x, first) {
    if (typeof x === 'string') return `<span class="${OP.includes(x) ? 'op' : 'nm'}">${x}</span>`;
    if (isNum(x)) { const s = word(x); return `<span>${s[0] === '−' && !first ? `(${s})` : s}</span>`; }
    if (Array.isArray(x)) return grid(x);
    if (x.det) return grid(x.det, true);
    if ('sq' in x) return `<span>√<span class="sq">${word(x.sq)}</span></span>`;
    if (x.over) return `<span class="over"><span>${run(x.over[0])}</span><span>${run(x.over[1])}</span></span>`;
    const w = isNum(x.M) ? word(x.M) : '';
    return `<span class="sup">${isNum(x.M) ? `<span>${/^\d+$/.test(w) ? w : `(${w})`}</span>` : grid(x.M)}<sup>${x.sup}</sup></span>`;
  }
  const run = items => items.map((x, i) => item(x, i === 0)).join('');
  const render = (eq, h = 0) => { hue = h; return `<div class="eq" role="math" aria-label="${text(eq)}">${sides(eq).map(s => `<span class="side">${s.op ? `<span class="op">${s.op}</span>` : ''}${run(s.items)}</span>`).join('')}</div>`; };

  function say(x) {
    if (typeof x === 'string' || isNum(x)) return word(x);
    if (Array.isArray(x)) return `[${x.map(r => r.map(word).join(' ')).join('; ')}]`;
    if (x.det) return `det${say(x.det)}`;
    if ('sq' in x) return `√${word(x.sq)}`;
    if (x.over) return `(${x.over[0].map(say).join(' ')}) / (${x.over[1].map(say).join(' ')})`;
    return `(${say(x.M)})^${x.sup}`;
  }
  const text = eq => sides(eq).map(s => [s.op, ...s.items.map(say)].filter(Boolean).join(' ')).join(' ');

  /* ---------- 檢查 ---------- */
  const inv = M => { if (M.length !== 2) return null; const [[a, b], [c, d]] = M, D = a * d - b * c; return [[d / D, -b / D], [-c / D, a / D]]; };
  const det = M => M.length === 1 ? M[0][0] : M[0].reduce((s, x, j) => s + (j % 2 ? -1 : 1) * x * det(M.slice(1).map(r => r.filter((_, k) => k !== j))), 0);
  const times = (a, b) => typeof a === 'number' && typeof b === 'number' ? a * b : typeof a === 'number' ? b.map(r => r.map(x => x * a)) : typeof b === 'number' ? times(b, a) : mm(a, b);
  const plus = (a, b, k) => typeof a === 'number' ? a + k * b : a.map((r, i) => r.map((x, j) => x + k * b[i][j]));
  // 一邊的值。有名字、算不出來時回傳 null。mag 為真時全部取絕對值，用來知道誤差該多大
  function value(items, mag) {
    const f = mag ? Math.abs : x => x;
    const one = x => {
      if (isNum(x)) return f(val(x));
      if (typeof x === 'string') return null;
      if (Array.isArray(x)) return x.flat().every(isNum) ? x.map(r => r.map(y => f(val(y)))) : null;
      if ('sq' in x) return Math.sqrt(val(x.sq));
      if (x.det) { const d = det(x.det.map(r => r.map(val))); return mag ? Math.max(Math.abs(d), ...x.det.flat().map(y => Math.abs(val(y))) ) : d; }
      if (x.over) { const [a, b] = [value(x.over[0], mag), value(x.over[1], false)]; return a === null || b === null ? null : times(1 / f(b), a); }
      const M = isNum(x.M) ? val(x.M) : x.M.map(r => r.map(val));
      if (typeof M === 'number') return f(M ** Number(x.sup));
      let r = x.sup === 'T' ? T(M) : x.sup === '−1' ? inv(M) : null;
      if (typeof x.sup === 'number') { r = [[1, 0], [0, 1]]; for (let i = 0; i < x.sup; i++) r = mm(r, M); }
      return r && r.map(w => w.map(f));
    };
    let total = null, term = null, sign = 1;
    const push = () => { if (term !== null) total = total === null ? (sign === 1 ? term : times(-1, term)) : plus(total, term, mag ? 1 : sign); term = null; };
    for (const x of items) {
      if (x === '·') continue;
      if (x === '+' || x === '−') { push(); sign = x === '+' || mag ? 1 : -1; continue; }
      const v = one(x); if (v === null) return null;
      term = term === null ? v : times(term, v);
    }
    push(); return total;
  }
  // 回傳 { n: 比對了幾個等號, bad: 不成立的 }
  function check(eq) {
    const s = sides(eq), bad = []; let n = 0;
    for (let i = 1; i < s.length; i++) {
      if (!['=', '≈', '≠'].includes(s[i].op)) continue;
      const [a, b] = [s[i - 1], s[i]].map(x => value(x.items)); if (a === null || b === null) continue;
      const [p, r] = [a, b].map(x => [x].flat(2)), big = Math.max(...[s[i - 1], s[i]].map(x => value(x.items, true)).flat(3).map(Math.abs));
      const eqv = p.length === r.length && p.every((x, k) => Math.abs(x - r[k]) <= 1e-9 * big);
      n++; if (eqv === (s[i].op === '≠')) bad.push(text(eq));
    }
    return { n, bad };
  }

  const FM = { render, text, check, sides, rounded };
  if (typeof module !== 'undefined') module.exports = FM; else root.FM = FM;
})(this);
