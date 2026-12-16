/* IDS-MCP hero artwork: "Intent → MCP routing → answers + outputs".
   Live Canvas 2D, frame-rate independent, DPR-aware, pauses off-screen / hidden tab,
   static frame for prefers-reduced-motion. No dependencies.
   Usage: <canvas data-mcp-intent data-theme="dark|light" data-agents="A" data-gate="wall"></canvas>
   The canvas covers its section; the artwork is laid out inside the [data-mcp-art] placeholder.
   Defaults below are the approved settings (2026-12-16). Optional override before this script:
   window.MCP_HERO_PARAMS = { ... }; */
(function () {
  const THEMES = {
    dark: { bg: '#181C21', dot: [171, 179, 188], dotWarm: [233, 140, 80], bloom: [255, 222, 190], bloomGlow: [255, 196, 150], bloomOp: 'lighter', bloomA: 0.32, dotA: 0.21, dotLit: [233, 112, 41], soft: [236, 230, 220],
            gate: [171, 179, 188], route: [233, 112, 41], head: [255, 190, 140], outFill: [233, 112, 41],
            outEmpty: [233, 112, 41], ans: [236, 230, 220], label: [171, 179, 188], halo: 'rgba(233,112,41,' },
    light: { bg: '#FCFCFA', dot: [98, 105, 112], dotWarm: [214, 110, 50], bloom: [240, 140, 80], bloomGlow: [250, 170, 110], bloomOp: 'source-over', bloomA: 0.28, dotA: 0.22, dotLit: [185, 71, 16], soft: [62, 68, 75],
             gate: [98, 105, 112], route: [233, 112, 41], head: [185, 71, 16], outFill: [233, 112, 41],
             outEmpty: [185, 71, 16], ans: [23, 27, 32], label: [98, 105, 112], halo: 'rgba(233,112,41,' }
  };
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const clamp01 = u => u < 0 ? 0 : u > 1 ? 1 : u;
  const ease = u => { u = clamp01(u); return u * u * (3 - 2 * u); };
  const eIn = u => { u = clamp01(u); return u * u; };
  const eOut = u => { u = clamp01(u); return 1 - (1 - u) * (1 - u); };

  function Hero(cv) {
    const g = cv.getContext('2d');
    let T = THEMES[cv.dataset.theme] || THEMES.dark, agents = cv.dataset.agents || 'EA';
    let bk = null, W = 0, H = 0, FW = 0, FH = 0, OX = 0, OY = 0, DPR = 1, S = 16, L = {}, dots = [], lit = new Map(), rnd = mulberry(7);
    const P = Object.assign({ grid: 1.6, dot: 0.65, motion: 1.1, bloomSize: 0.7, bloomStrength: 0.5, token: 1.1, laneSpread: 0.98, intent: 0.5, gateH: 1.22, speed: 1.15, interval: 3, trail: 1.15, pulse: 1, out: 1.1, cols: 8, ans: 1.6, label: 1.75 }, window.MCP_HERO_PARAMS || {});
    let userPaused = false, gate = cv.dataset.gate || 'wall', mouse = { x: -1e4, y: -1e4, a: 0, on: false }, fireT = [-9, -9, -9, -9, -9, -9], events = [], pulses = [], ans = 0, outs = 0, fade = 1, nextEv = 0.4, lastK = -1, t = 0, running = false, last = 0, halo, bloomS;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');

    function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; }
    const R = (a, b) => a + rnd() * (b - a);

    function layout() {
      const host = cv.parentElement, art = host.querySelector('[data-mcp-art]') || cv;
      const cr = cv.getBoundingClientRect(), ar = art.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
      FW = cr.width; FH = cr.height; OX = ar.left - cr.left; OY = ar.top - cr.top; W = Math.max(280, ar.width); H = Math.max(200, ar.height); DPR = d;
      cv.width = Math.round(FW * d); cv.height = Math.round(FH * d); g.setTransform(d, 0, 0, d, 0, 0);
      S = Math.max(9, Math.round(W / 42 * P.grid));
      const sx = v => Math.round(v / S) * S + S / 2, sy = v => Math.round(v / S) * S + S / 2;
      L = { sx, sy, gate: sx(W * P.intent), r0: sx(W * (P.intent + 0.06)), r1: sx(W * 0.72), tx: sx(W * 0.765), tw: W * 0.96 - sx(W * 0.765),
            lanes: [0, 1, 2, 3, 4, 5].map(i => sy(H * (0.5 + (i - 2.5) * 0.104 * P.laneSpread))), ansY: [H * 0.12, H * 0.42], outY: [H * 0.54, H * 0.90],
            gy0: H * (0.5 - 0.34 * P.gateH), gy1: H * (0.5 + 0.34 * P.gateH), speed: W * 0.21 * P.speed, unit: W / 640 };
      { const cell = S * 1.25 * P.out, tw = Math.round(P.cols) * cell; L.tx = Math.max(sx(W * 0.6), sx(W * 0.965 - tw)); L.tw = Math.min(tw, W * 0.965 - L.tx); L.r1 = Math.min(sx(W * 0.72), L.tx - S * 2); L.cell = cell; }
      dots = []; const x0 = ((OX + S / 2) % S + S) % S, y0 = ((OY + S / 2) % S + S) % S;
      for (let x = x0; x < FW; x += S) for (let y = y0; y < FH; y += S) { const fx = x / FW, w = fx * fx * (3 - 2 * fx); dots.push([x, y, 0.16 + 0.95 * w, 0.42 * Math.pow(fx, 1.6)]); }
      L.cons = L.lanes.map((y, k) => { const cx = W * (0.075 + 0.07 * (k % 2 ? 1 : 0)) + W * 0.02 * k, rr = W * 0.042; return [...Array(5)].map((_, i) => [cx + Math.cos(i * 1.257 + k) * rr, y + Math.sin(i * 1.257 + k) * rr * 0.8]); });
      L.zl = W * 0.025; L.zr = L.gate - S * 1.1;
      L.tapes = L.lanes.map(() => { const chips = []; let o = 0; const zw = L.zr - L.zl;
        while (o < zw * 1.6) { const w = S * (0.45 + rnd() * 1.4); chips.push({ o, w, b: rnd() < 0.18 ? 1 : 0 }); o += w + S * (0.3 + rnd() * 0.7); }
        return { chips, len: o }; });
      // answers rows and output cells fitted to their regions
      L.ansRows = Math.max(3, Math.floor((L.ansY[1] - L.ansY[0]) / (S * 0.95 * P.ans)));
      L.cols = Math.max(2, Math.floor(L.tw / L.cell + 0.01)); L.rows = Math.max(2, Math.floor((L.outY[1] - L.outY[0]) / L.cell));
      L.ansLines = [...Array(L.ansRows)].map(() => { const ws = []; let w = 0; while (w < L.tw * 0.86) { const s = R(0.06, 0.22) * L.tw; ws.push(s); w += s + 6; } return ws; });
      halo = document.createElement('canvas'); const hs = Math.round(S * 2.2 * d); halo.width = halo.height = hs;
      const hg = halo.getContext('2d'), gr = hg.createRadialGradient(hs / 2, hs / 2, 0, hs / 2, hs / 2, hs / 2);
      gr.addColorStop(0, T.halo + '0.55)'); gr.addColorStop(1, T.halo + '0)'); hg.fillStyle = gr; hg.fillRect(0, 0, hs, hs); halo.css = hs / d;
      bloomS = document.createElement('canvas'); const bs = Math.round(S * 12 * P.bloomSize * d); bloomS.width = bloomS.height = bs;
      const bg2 = bloomS.getContext('2d'), br = bg2.createRadialGradient(bs / 2, bs / 2, 0, bs / 2, bs / 2, bs / 2);
      br.addColorStop(0, rgba(T.bloomGlow, 0.5)); br.addColorStop(0.45, rgba(T.bloomGlow, 0.16)); br.addColorStop(1, rgba(T.bloomGlow, 0)); bg2.fillStyle = br; bg2.fillRect(0, 0, bs, bs); bloomS.css = bs / d;
      pulses = []; events = [];
    }

    function path(k, toAns) {
      const y0 = L.lanes[k], p = [[L.gate + S * 0.5, y0], [L.r0, y0]];
      const x1 = L.sx(R(L.r0 + S * 2, L.r0 + (L.r1 - L.r0) * 0.4)), ym = L.sy(R(H * 0.16, H * 0.86));
      const x2 = L.sx(R(L.r0 + (L.r1 - L.r0) * 0.55, L.r1)), yt = toAns ? L.sy(R(L.ansY[0] + S * 0.4, L.ansY[1] - S * 0.4)) : L.sy(R(L.outY[0] + S * 0.4, L.outY[1] - S * 0.4));
      p.push([x1, y0], [x1, ym], [x2, ym], [x2, yt], [L.tx - S * 0.6, yt]);
      let len = 0; const seg = []; for (let i = 1; i < p.length; i++) { const l = Math.abs(p[i][0] - p[i - 1][0]) + Math.abs(p[i][1] - p[i - 1][1]); seg.push(l); len += l; }
      return { p, seg, len };
    }
    function at(P, s) { s = Math.min(s, P.len); for (let i = 1; i < P.p.length; i++) { const l = P.seg[i - 1]; if (s <= l) { const f = l ? s / l : 0, a = P.p[i - 1], b = P.p[i]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; } s -= l; } return P.p[P.p.length - 1]; }

    const LEAD = 1.7;
    function tapeX(k, c) { const tp = L.tapes[k]; return L.zl + ((c.o + t * W * 0.016) % tp.len) - (tp.len - (L.zr - L.zl)); }
    function newEvent() { let k; do { k = Math.floor(rnd() * L.lanes.length); } while (k === lastK); lastK = k;
      const Z = zr(), zw = Z - L.zl, pick = [];
      L.tapes[k].chips.forEach((c, i) => { const x = tapeX(k, c); if (x > Z - zw * 0.5 && x + c.w < Z - S * 0.4) pick.push({ i, x, w: c.w }); });
      events.push({ k, ta: t + LEAD, fired: false, toks: pick.slice(-5) }); }

    function step(dt) {
      t += dt;
      if (t > nextEv) { newEvent(); nextEv = t + P.interval; }
      for (const e of events) if (!e.fired && t >= e.ta) { e.fired = true; fireT[e.k] = t; const toAns = rnd() < 0.42; pulses.push({ toAns, P: path(e.k, toAns), s: 0, born: t, k: e.k }); }
      events = events.filter(e => !e.fired);
      for (const p of pulses) {
        const prev = p.s; p.s += L.speed * dt;
        for (let s = prev; s < Math.min(p.s, p.P.len); s += S * 0.5) { const [x, y] = at(p.P, s); lit.set(Math.round(x / S) + ',' + Math.round(y / S), 1); }
        if (p.s >= p.P.len && !p.done) { p.done = true; p.doneAt = t; p.toAns ? ans++ : outs++; }
      }
      pulses = pulses.filter(p => !p.done || t - p.doneAt < 0.6);
      mouse.a += ((mouse.on ? 1 : 0) - mouse.a) * Math.min(1, dt * 6);
      for (const [k, v] of lit) { const nv = v - dt * 0.55; nv <= 0 ? lit.delete(k) : lit.set(k, nv); }
      const fullA = ans * 3 >= L.ansRows * 4, fullO = outs * Math.ceil(L.cols * 0.75) >= L.cols * L.rows;
      if (fullA && fullO) { fade -= dt * 0.8; if (fade <= 0) { ans = 0; outs = 0; fade = 1; } }
    }

    function draw() {
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      g.fillStyle = T.bg; g.fillRect(0, 0, FW, FH);
      const ds = Math.max(1, S * 0.1 * P.dot), mx = mouse.x, my = mouse.y, r2 = (S * 6 * P.bloomSize) ** 2;
      const NB = 20, NW = 6, buckets = bk || (bk = []);
      for (let i = 0; i < NB * NW; i++) (buckets[i] || (buckets[i] = [])).length = 0;
      const lits = [], blooms = [];
      for (const D of dots) {
        const x0 = D[0], y0 = D[1], amp = S * 0.09 * P.motion * (0.4 + 0.6 * D[2]);
        const x = x0 + amp * Math.sin(t * 0.55 + y0 * 0.021 + x0 * 0.004), y = y0 + amp * Math.cos(t * 0.47 + x0 * 0.018);
        const lv = lit.size ? (lit.get(Math.round((x0 - OX) / S) + ',' + Math.round((y0 - OY) / S)) || 0) : 0;
        const a = T.dotA * D[2] * (0.7 + 0.3 * Math.sin(t * 0.8 + x0 * 0.016 - y0 * 0.011 - t * 0.3));
        if (lv > 0) { lits.push(x, y, Math.min(0.95, a + lv * 0.75)); continue; }
        if (mouse.a > 0.01) { const dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy; if (d2 < r2) { const bl = mouse.a * (1 - d2 / r2) ** 2; if (bl > 0.02) { blooms.push(x, y, bl, a); continue; } } }
        const ai = Math.min(NB - 1, Math.round(a / 0.3 * (NB - 1))), wi = Math.min(NW - 1, Math.round(D[3] / 0.42 * (NW - 1)));
        buckets[wi * NB + ai].push(x - ds / 2, y - ds / 2);
      }
      for (let wi = 0; wi < NW; wi++) { const w = wi / (NW - 1) * 0.42, c = [T.dot[0] + (T.dotWarm[0] - T.dot[0]) * w, T.dot[1] + (T.dotWarm[1] - T.dot[1]) * w, T.dot[2] + (T.dotWarm[2] - T.dot[2]) * w];
        for (let ai = 1; ai < NB; ai++) { const B = buckets[wi * NB + ai]; if (!B.length) continue; g.fillStyle = rgba(c, ai / (NB - 1) * 0.3); g.beginPath();
          for (let i = 0; i < B.length; i += 2) g.rect(B[i], B[i + 1], ds, ds); g.fill(); } }
      for (let i = 0; i < lits.length; i += 3) { g.fillStyle = rgba(T.dotLit, lits[i + 2]); g.fillRect(lits[i] - ds * 0.8, lits[i + 1] - ds * 0.8, ds * 1.6, ds * 1.6); }
      for (let i = 0; i < blooms.length; i += 4) { const bl = blooms[i + 2], sz = ds * (1 + 1.1 * bl); g.fillStyle = rgba(T.bloom, Math.min(0.95, blooms[i + 3] + bl * 0.75)); g.fillRect(blooms[i] - sz / 2, blooms[i + 1] - sz / 2, sz, sz); }
      if (mouse.a > 0.01) { const hs = bloomS.css; g.globalCompositeOperation = T.bloomOp; g.globalAlpha = Math.min(1, T.bloomA * P.bloomStrength * mouse.a);
        g.drawImage(bloomS, mx - hs / 2, my - hs / 2, hs, hs); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      g.translate(OX, OY);
      drawAgents();
      drawGate();
      // pulses: quantized burst after the gate, then routed trail + head
      for (const p of pulses) {
        const y = p.P.p[0][1], q = clamp01(p.s / (L.r0 - L.gate));
        if (q < 1) { g.strokeStyle = rgba(T.route, 0.85 * (1 - q)); g.lineWidth = 1.3; g.beginPath(); g.moveTo(L.gate + S * 0.5, y);
          for (let x = L.gate + S * 0.5, i = 0; x < L.r0; x += S * 0.5, i++) { const hy = i % 2 ? 0 : -S * 0.38; g.lineTo(x, y + hy); g.lineTo(Math.min(L.r0, x + S * 0.5), y + hy); } g.stroke(); }
        const tail = S * 6 * P.trail, n = 24;
        g.lineCap = 'round';
        for (let j = 0; j < n; j++) { const s1 = p.s - j * tail / n, s0 = s1 - tail / n; if (s1 <= 0) break;
          const a1 = at(p.P, Math.max(0, s0)), b1 = at(p.P, s1); g.strokeStyle = rgba(T.route, 0.95 * (1 - j / n)); g.lineWidth = 2 * P.pulse * (1 - j / n * 0.6);
          g.beginPath(); g.moveTo(a1[0], a1[1]); g.lineTo(b1[0], b1[1]); g.stroke(); }
        if (!p.done) { const [hx, hy] = at(p.P, p.s); g.drawImage(halo, hx - halo.css / 2, hy - halo.css / 2, halo.css, halo.css); g.fillStyle = rgba(T.head, 1); g.beginPath(); g.arc(hx, hy, Math.max(2, S * 0.17 * P.pulse), 0, 7); g.fill(); }
      }
      // outputs
      g.globalAlpha = fade; const lab = Math.max(9, Math.round(11 * L.unit * P.label));
      g.fillStyle = rgba(T.label, 0.85); g.font = `${lab}px ui-monospace,SFMono-Regular,Menlo,monospace`;
      const fit = (a, b) => g.measureText(a).width <= W - L.tx - 6 ? a : b;
      g.fillText(fit('answers · ids-mcp-docs', 'answers · docs'), L.tx, L.ansY[0] - S * 0.55); g.fillText(fit('outputs · ids-mcp-suite', 'outputs · suite'), L.tx, L.outY[0] - S * 0.55);
      let li = 0; const lh = Math.max(2.5, S * 0.22 * P.ans);
      L.ansLines.forEach((ws, r) => { let x = L.tx; const y = L.ansY[0] + r * S * 0.95 * P.ans + S * 0.3;
        ws.forEach(w => { const on = li < ans * 3, ap = on ? 0.82 : 0.08; g.fillStyle = rgba(T.ans, ap); g.fillRect(x, y, w, lh); x += w + 6; li++; }); });
      const cw = L.cell, ch = L.cell, per = Math.ceil(L.cols * 0.75);
      for (let i = 0; i < L.cols * L.rows; i++) { const c = i % L.cols, r = Math.floor(i / L.cols), x = L.tx + c * cw, y = L.outY[0] + r * ch;
        if (i < outs * per) { const v = 0.45 + 0.13 * ((i * 7) % 5); g.fillStyle = rgba(T.outFill, v); g.fillRect(x, y, cw - 3, ch - 3); }
        else { g.strokeStyle = rgba(T.outEmpty, 0.2); g.lineWidth = 0.8; g.strokeRect(x + 0.5, y + 0.5, cw - 4, ch - 4); } }
      g.globalAlpha = 1;
    }

    function drawAgents() {
      const mode = agents;
      if (mode === 'A') { drawTokens(); return; }
      for (let k = 0; k < L.lanes.length; k++) {
        const y = L.lanes[k], e = events.find(q => q.k === k), u = e ? 1 - (e.ta - t) / LEAD : 0;
        if (mode === 'B') {
          const x0 = W * 0.09; g.setLineDash([2, 5]); g.strokeStyle = rgba(T.gate, 0.32); g.lineWidth = 0.8; g.beginPath(); g.moveTo(x0 + S, y); g.lineTo(L.gate - S * 0.8, y); g.stroke(); g.setLineDash([]);
          const br = 0.5 + 0.5 * Math.sin(t * 1.1 + k * 2); g.strokeStyle = rgba(T.soft, 0.35 + 0.25 * br); g.lineWidth = 1.2; g.beginPath(); g.arc(x0, y, S * 0.55, 0, 7); g.stroke();
          g.fillStyle = rgba(T.soft, 0.8); g.beginPath(); g.arc(x0, y, S * 0.16, 0, 7); g.fill();
          if (e && u > 0) { if (u < 0.35) { g.strokeStyle = rgba(T.soft, 0.6 * (1 - u / 0.35)); g.beginPath(); g.arc(x0, y, S * 0.55 + u * S * 3, 0, 7); g.stroke(); }
            if (u > 0.2) { const x = x0 + S + (L.gate - S * 2.2 - x0 - S) * eIn((u - 0.2) / 0.8); g.fillStyle = rgba(T.route, 1); g.fillRect(x, y - S * 0.17, S * 0.9, S * 0.34); } }
          continue;
        }
        const P = L.cons[k], cx = P.reduce((a, p) => a + p[0], 0) / 5, cy = P.reduce((a, p) => a + p[1], 0) / 5, c = e ? ease(u / 0.5) : 1 - ease((t - fireT[k]) / 0.9);
        const Q = P.map(([x, yy], i) => [x + (cx - x) * c + Math.sin(t * 0.7 + i + k) * S * 0.08 * (1 - c), yy + (cy - yy) * c + Math.cos(t * 0.6 + i * 2 + k) * S * 0.08 * (1 - c)]);
        g.strokeStyle = rgba(T.soft, 0.22 + 0.4 * c); g.lineWidth = 0.8; g.beginPath(); Q.forEach((q, i) => { const r = Q[(i + 2) % 5]; g.moveTo(q[0], q[1]); g.lineTo(r[0], r[1]); }); g.stroke();
        Q.forEach(q => { g.fillStyle = rgba(T.soft, 0.6 + 0.35 * c); g.beginPath(); g.arc(q[0], q[1], Math.max(1.6, S * 0.12), 0, 7); g.fill(); });
        if (e && u > 0.5) {
          const f = eIn((u - 0.5) / 0.5), x = cx + (L.gate - S * 1.8 - cx) * f, yy = cy + (y - cy) * f;
          if (mode === 'EA') { const w = S * (1.6 - 0.7 * f); g.fillStyle = rgba(T.route, 1); g.fillRect(x - w / 2, yy - S * 0.17, w, S * 0.34);
            for (let j = 1; j < 4; j++) { g.fillStyle = rgba(T.soft, 0.25 * (1 - j / 4) * (1 - f)); g.fillRect(x - w / 2 - j * S * 0.9, yy - S * 0.12, S * 0.6, S * 0.24); } }
          else { g.fillStyle = rgba(T.route, 1); g.beginPath(); g.arc(x, yy, Math.max(2.2, S * 0.17), 0, 7); g.fill(); }
        }
      }
    }

    function zr() { return L.gate - S * ({ wall: 1.1, crossbar: 1.9, register: 2.9, envelope: 1.7 }[gate] || 1.1); }
    function drawGate() {
      const G = L.gate, born = k => { let b = 9; for (const p of pulses) if (p.k === k) b = Math.min(b, t - p.born); return b; };
      let hot = 0; for (const p of pulses) hot = Math.max(hot, 1 - (t - p.born) / 0.6);
      if (gate === 'wall') {
        g.fillStyle = rgba(T.gate, 0.55); g.fillRect(G - S * 0.32, L.gy0, 1.2, L.gy1 - L.gy0); g.fillRect(G + S * 0.32, L.gy0, 1.2, L.gy1 - L.gy0);
        for (let y = L.gy0 + 4; y < L.gy1; y += S * 0.5) { g.fillStyle = hot > 0 ? rgba(T.route, 0.25 + 0.6 * hot) : rgba(T.gate, 0.35); g.fillRect(G - S * 0.62, y, S * 0.22, 1); }
        for (const p of pulses) { const age = t - p.born; if (age < 0.35) { g.fillStyle = rgba(T.route, 0.9 * (1 - age / 0.35)); g.fillRect(G - S * 0.32, L.lanes[p.k] - S * 0.6, S * 0.64 + 1.2, S * 1.2); } }
      } else if (gate === 'crossbar') {
        const xs = [G - S, G, G + S], ys = L.lanes;
        xs.forEach(x => { g.fillStyle = rgba(T.gate, 0.4); g.fillRect(x - 0.5, L.gy0, 1, L.gy1 - L.gy0); });
        ys.forEach(y => { g.fillStyle = rgba(T.gate, 0.4); g.fillRect(G - S * 1.6, y - 0.5, S * 3.2, 1); });
        ys.forEach((y, k) => xs.forEach((x, c) => { let a = 0; for (const p of pulses) if (p.k === k && (c === 1 || (p.toAns ? c === 0 : c === 2))) a = Math.max(a, 1 - (t - p.born) / 0.7);
          g.strokeStyle = a > 0 ? rgba(T.route, 0.4 + 0.6 * a) : rgba(T.gate, 0.6); g.lineWidth = 1; g.beginPath(); g.arc(x, y, S * 0.22, 0, 7); g.stroke();
          if (a > 0) { g.fillStyle = rgba(T.route, a); g.beginPath(); g.arc(x, y, S * 0.13, 0, 7); g.fill(); } }));
      } else if (gate === 'register') {
        const n = 4, cw = S * 0.62;
        g.fillStyle = rgba(T.gate, 0.35); g.fillRect(G + S * 0.55, L.gy0, 1, L.gy1 - L.gy0);
        for (let y = L.gy0; y < L.gy1; y += S * 0.5) g.fillRect(G + S * 0.55, y, S * 0.18, 1);
        L.lanes.forEach((y, k) => { const age = born(k);
          for (let i = 0; i < n; i++) { const x = G - S * 2.4 + i * (cw + S * 0.12); const on = age < 9 ? clamp01(1 - Math.abs(age * 9 - i) / 1.2) : 0;
            g.strokeStyle = rgba(T.gate, 0.55); g.lineWidth = 1; g.strokeRect(x + 0.5, y - cw / 2 + 0.5, cw - 1, cw - 1);
            if (on > 0) { g.fillStyle = rgba(T.route, 0.9 * on); g.fillRect(x + 2, y - cw / 2 + 2, cw - 4, cw - 4); } } });
      } else if (gate === 'envelope') {
        L.lanes.forEach((y, k) => { const age = born(k), a = age < 0.8 ? 1 - age / 0.8 : 0, sp = S * (1.3 - 0.55 * eOut(clamp01(age / 0.25)) * (age < 0.8 ? 1 : 0)), hh = S * 0.55;
          g.strokeStyle = a > 0 ? rgba(T.route, 0.45 + 0.55 * a) : rgba(T.gate, 0.45); g.lineWidth = 1.2;
          g.beginPath(); g.moveTo(G - sp + S * 0.25, y - hh); g.lineTo(G - sp, y - hh); g.lineTo(G - sp, y + hh); g.lineTo(G - sp + S * 0.25, y + hh);
          g.moveTo(G + sp - S * 0.25, y - hh); g.lineTo(G + sp, y - hh); g.lineTo(G + sp, y + hh); g.lineTo(G + sp - S * 0.25, y + hh); g.stroke();
          if (a > 0) { g.fillStyle = rgba(T.route, a); g.fillRect(G - S * 0.35, y - S * 0.12, S * 0.7, S * 0.24); } });
      }
      g.fillStyle = rgba(T.label, 0.8); g.font = `${Math.max(9, Math.round(11 * L.unit * P.label))}px ui-monospace,SFMono-Regular,Menlo,monospace`;
      const lbl = { wall: 'MCP', crossbar: 'MCP · route', register: 'MCP · latch', envelope: 'MCP · json-rpc' }[gate];
      g.fillText(lbl, G - g.measureText(lbl).width / 2, L.gy0 - S * 0.5);
    }
    function chip(x, y, w, h, c, a) { if (a <= 0.003 || w <= 0.5) return; g.fillStyle = rgba(c, a); g.beginPath(); g.roundRect ? g.roundRect(x, y - h / 2, w, h, h / 2) : g.rect(x, y - h / 2, w, h); g.fill(); }
    function drawTokens() {
      const h = Math.max(2.5, S * 0.36 * P.token), Z = zr(), zw = Z - L.zl;
      for (let k = 0; k < L.lanes.length; k++) {
        const y = L.lanes[k], e = events.find(q => q.k === k), u = e ? 1 - (e.ta - t) / LEAD : 0, since = t - fireT[k];
        const busy = new Set(e ? e.toks.map(o => o.i) : []);
        const back = since < 1.2 ? ease(since / 1.2) : 1;
        L.tapes[k].chips.forEach((c, i) => {
          const x = tapeX(k, c); if (x + c.w < L.zl || x > Z) return;
          const edge = Math.min(1, (x - L.zl) / (zw * 0.22), (Z - x - c.w) / (zw * 0.08));
          let a = (0.16 + 0.14 * c.b) * Math.max(0, edge);
          if (busy.has(i)) return;
          if (!e && since < 1.2 && x > Z - zw * 0.5) a *= back;
          chip(x, y, c.w, h, T.soft, a);
        });
        if (e && u > 0) {
          const f = ease(u / 0.82), end = Z - S * 0.2;
          e.toks.forEach((o, j) => {
            const n = e.toks.length, target = end - S * 1.4 + (j - (n - 1)) * S * 0.06;
            const x = o.x + (target - o.x) * Math.pow(f, 1.4), w = o.w * (1 - 0.72 * f);
            chip(x, y, w, h, T.soft, 0.25 + 0.65 * f);
          });
          if (u > 0.78) { const m = ease((u - 0.78) / 0.22), w = S * 1.35; chip(end - w, y, w, h * (1 + 0.15 * m), T.head, 0.4 + 0.6 * m);
            g.drawImage(halo, end - w / 2 - halo.css / 2, y - halo.css / 2, halo.css, halo.css); }
        }
      }
    }
    let raf = 0, gen = 0;
    function loop(my, now) { if (!running || my !== gen) return; const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; step(dt); draw(); raf = requestAnimationFrame(n => loop(my, n)); }
    function start() { if (running || reduce.matches || userPaused) return; running = true; gen++; last = performance.now(); const my = gen; raf = requestAnimationFrame(n => loop(my, n)); }
    function stop() { running = false; gen++; cancelAnimationFrame(raf); }
    function still() { t = 0; nextEv = 0; for (let i = 0; i < 520; i++) step(1 / 60); draw(); }

    layout();
    const host = cv.parentElement;
    host.addEventListener('pointermove', ev => { if (ev.pointerType === 'touch') return; const r = cv.getBoundingClientRect(); mouse.x = ev.clientX - r.left; mouse.y = ev.clientY - r.top; mouse.on = true; });
    host.addEventListener('pointerleave', () => { mouse.on = false; });
    const ro = new ResizeObserver(() => { layout(); if (!running) still(); }); ro.observe(cv); const artEl = host.querySelector('[data-mcp-art]'); if (artEl) ro.observe(artEl);
    let visible = true;
    new IntersectionObserver(es => { visible = es[0].isIntersecting; visible && !document.hidden ? start() : stop(); }, { threshold: 0.01 }).observe(cv);
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : (visible && start()));
    reduce.addEventListener('change', () => reduce.matches ? (stop(), still()) : start());
    if (reduce.matches) still();
    cv._mcp = { setTheme(n) { T = THEMES[n] || T; layout(); if (!running) still(); }, setAgents(a) { agents = a; }, pause() { userPaused = true; stop(); }, play() { userPaused = false; start(); }, setGate(v) { gate = v; }, params: P, setParam(k, v) { P[k] = v; if (k !== 'speed' && k !== 'interval' && k !== 'bloomStrength' && k !== 'motion' && k !== 'trail' && k !== 'pulse') { layout(); } else if (k === 'speed') { L.speed = W * 0.21 * P.speed; } if (!running) still(); }, clock() { return t; },
                bench(n = 300) { const t0 = performance.now(); for (let i = 0; i < n; i++) { step(1 / 60); draw(); } return (performance.now() - t0) / n; } };
  }
  function wireToggle(c) {
    const sec = c.closest('.mcp-hero'), b = sec && sec.querySelector('.mcp-hero__toggle');
    if (!b || b._mcp) return; b._mcp = 1;
    b.addEventListener('click', () => { const p = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', p); b.textContent = p ? 'Play animation' : 'Pause animation'; p ? c._mcp.pause() : c._mcp.play(); });
  }
  function boot() { document.querySelectorAll('canvas[data-mcp-intent]').forEach(c => { c._mcp || Hero(c); wireToggle(c); }); }
  boot(); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
})();
