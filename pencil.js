// 鉛筆畫的工具：線、圓、排線。顏色跟著 style.css 走：紙和鉛筆，還有 x、y、z 三條軸的紅、土黃、藍
(function (root) {
  'use strict';
  const C = { ink: '#1b1b1b', paper: '#ffffff', ax: ['', '', ''], on: null };
  function readTheme() {
    const s = getComputedStyle(document.documentElement);
    C.ink = s.getPropertyValue('--ink').trim(); C.paper = s.getPropertyValue('--paper').trim();
    C.ax = ['--x', '--y', '--z'].map(k => s.getPropertyValue(k).trim());
  }
  // 固定的亂數：同一個 seed 每次抖得一樣，線才不會閃
  const h = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
  // 手畫的線：兩端和中間各偏一點
  function sk(c, x1, y1, x2, y2, seed, amp = 1.2) {
    const mx = (x1 + x2) / 2 + h(seed) * amp * 1.6, my = (y1 + y2) / 2 + h(seed + 1) * amp * 1.6;
    c.moveTo(x1 + h(seed + 2) * amp, y1 + h(seed + 3) * amp);
    c.quadraticCurveTo(mx, my, x2 + h(seed + 4) * amp, y2 + h(seed + 5) * amp);
  }
  // 手畫的圓：頭尾不接在同一點。squash 把它壓扁
  function ring(c, x, y, r, seed, amp = 0.05, squash = 1) {
    const a0 = h(seed) * 3, n = Math.max(14, Math.round(r * 0.6));
    for (let i = 0; i <= n + 1; i++) {
      const a = a0 + i / n * Math.PI * 2, q = r * (1 + h(seed + i + 1) * amp);
      c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q * squash);
    }
  }
  // 在圓裡塗排線。from 是從哪裡開始塗（-1 整個塗滿，0 只塗一半）
  function hatch(c, x, y, r, gap, ang, seed, from = -1) {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    for (let d = from * r + gap / 2; d < r; d += gap) {
      const l = Math.sqrt(r * r - d * d);
      sk(c, x + ca * -l - sa * d, y + sa * -l + ca * d, x + ca * l - sa * d, y + sa * l + ca * d, seed + d, gap * 0.25);
    }
  }
  const pen = (c, w, a = 1) => { c.strokeStyle = C.on || C.ink; c.lineWidth = w; c.globalAlpha = a; c.lineCap = c.lineJoin = 'round'; };

  // fn 裡面畫的線和字都換成這個顏色
  const tint = (color, fn) => { const was = C.on; C.on = color; try { fn(); } finally { C.on = was; } };

  root.Pencil = { C, readTheme, h, sk, ring, hatch, pen, tint };
})(this);
