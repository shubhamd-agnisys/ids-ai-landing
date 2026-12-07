/*
 * IDS-MCP hero v2 — travelling light along stable, physically rendered strands.
 *
 * The gateway AND the strands are one Cycles render (the "plate"): same lights, reflections,
 * depth of field and occlusion. The strand geometry never moves. WebGL draws only the soft,
 * elongated highlights that travel along each strand, on the exact 3D strand paths, with the
 * exact render camera, gateway occlusion and depth-of-field-aware width.
 * Each strand has its own speed (whole cycles per loop), phase and intensity -> seamless, staggered.
 *
 *   <div class="mcp-hero__art" data-mcp-light data-scene="scene_v1.json" data-plate="plate_v1.jpg" data-style="v1">
 *     <img src="poster_v1.jpg" alt="" role="presentation"></div>
 * Requires THREE (three.min.js r160).
 */
(function () {
  'use strict';
  const LOOP = 12.0;
  const STYLE = {
    //        core width x, halo width x, core gain, halo gain, colour core, colour halo, length x
    // on an ivory page light cannot be 'added' (it is already near white): the travelling light is a
    // luminous, slightly saturated streak laid over the strand (core) with a faint tinted halo.
    v1: { cw: 1.7, hw: 5.0, cg: 1.7, hg: 0.42, cc: [0.98, 0.58, 0.42], hc: [0.86, 0.66, 0.94], len: 1.0 },
    v2: { cw: 2.0, hw: 4.0, cg: 1.4, hg: 0.30, cc: [0.66, 0.50, 0.92], hc: [0.86, 0.78, 1.00], len: 1.5 },
    v3: { cw: 1.6, hw: 3.5, cg: 1.7, hg: 0.32, cc: [0.86, 0.38, 0.14], hc: [0.98, 0.70, 0.50], len: 0.75 },
  };

  const VERT = `
  precision highp float;
  attribute vec3 aP; attribute vec3 aN; attribute float aSide; attribute float aU;
  attribute vec4 aS;                 // r, cyc, phase, amp
  attribute vec2 aS2;                // sigma, copper
  uniform vec2 uRes; uniform float uWidthX, uFocus, uCocK;
  varying float vU; varying float vSide; varying vec4 vS; varying vec2 vS2; varying float vCoc; varying float vX;
  void main(){
    vec4 w0 = modelMatrix * vec4(aP, 1.0), w1 = modelMatrix * vec4(aN, 1.0);
    vec4 c0 = projectionMatrix * viewMatrix * w0, c1 = projectionMatrix * viewMatrix * w1;
    vec2 s0 = c0.xy / c0.w * uRes * 0.5, s1 = c1.xy / c1.w * uRes * 0.5;
    vec2 dir = normalize(s1 - s0 + 1e-6); vec2 nrm = vec2(-dir.y, dir.x);
    float depth = -(viewMatrix * w0).z;
    float rpx = aS.x * projectionMatrix[1][1] * uRes.y * 0.5 / depth;            // strand radius in pixels
    float coc = uCocK * abs(depth - uFocus) / depth;                              // depth-of-field blur radius (px)
    float half_w = (max(rpx, 0.6) * uWidthX + coc);
    vec2 off = nrm * aSide * half_w / (uRes * 0.5) * c0.w;
    gl_Position = vec4(c0.xy + off, c0.z, c0.w);
    vU = aU; vSide = aSide; vS = aS; vS2 = aS2; vCoc = coc / max(half_w, 1e-3) + coc * 0.0;
    vX = (c0.x / c0.w) * 0.5 + 0.5;
  }`;

  const FRAG = `
  precision highp float;
  uniform float uT, uGain, uLen, uX0, uX1, uFloor, uUmax;
  uniform vec3 uColA, uColB;
  varying float vU; varying float vSide; varying vec4 vS; varying vec2 vS2; varying float vCoc; varying float vX;
  const float LOOPT = ${LOOP.toFixed(1)};
  void main(){
    if (vS.w <= 0.0) discard;
    // head position along the strand: whole cycles per loop (seamless), gentle non-uniform pace
    float s = fract(vS.y * uT / LOOPT + vS.z);
    s = s + 0.035 * sin(6.28318 * s);
    float head = s * (uUmax + 0.25) - 0.1;
    float d = vU - head;
    float sig = vS2.x * uLen;
    // elongated: long soft tail behind the head, short soft front
    float along = d < 0.0 ? exp(-0.5 * d*d / (sig*sig*2.6)) : exp(-0.5 * d*d / (sig*sig*0.35));
    float across = exp(-3.2 * vSide * vSide);
    float vis = mix(uFloor, 1.0, smoothstep(uX0, uX1, vX));                       // calm text area
    float fade = smoothstep(0.0, 0.08, vU) * smoothstep(uUmax + 0.02, uUmax - 0.06, vU);
    float dof = 1.0 / (1.0 + 2.5 * vCoc);                                          // blurred strands glow less
    float a = along * across * vis * fade * vS.w * uGain * dof;
    vec3 col = mix(uColA, vec3(1.0, 0.70, 0.46), vS2.y * 0.7);
    col = mix(uColB, col, across);
    a = clamp(a, 0.0, 1.0);
    gl_FragColor = vec4(col * a, a);                                               // premultiplied over
  }`;

  function mount(host) {
    if (host.__mcp) return host.__mcp;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mobile = matchMedia('(max-width: 760px)').matches;
    const poster = host.querySelector('img');
    if (reduce || !window.THREE || !hasGL()) { host.dataset.motion = 'static'; return null; }
    const api = { playing: true, fps: 0 }; host.__mcp = api;
    const sceneSrc = host.dataset.scene;
    (window.__MCP_SCENES && window.__MCP_SCENES[sceneSrc] ? Promise.resolve(window.__MCP_SCENES[sceneSrc]) : fetch(sceneSrc).then(r => r.json()))
      .then(S => start(S)).catch(e => { console.error(e); host.dataset.motion = 'static'; });

    function start(S) {
      const T3 = window.THREE, B2T = v => new T3.Vector3(v[0], v[2], -v[1]);
      const W = mobile ? 1280 : 1920, H = Math.round(W * 9 / 16);
      const renderer = new T3.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: !!host.dataset.capture });
      renderer.setPixelRatio(mobile ? 1 : Math.min(devicePixelRatio || 1, 1.5)); renderer.setSize(W, H, false); renderer.setClearColor(0, 0);
      const cv = renderer.domElement; cv.className = 'mcp-hero__canvas'; cv.setAttribute('aria-hidden', 'true'); host.appendChild(cv);
      const aspect = 16 / 9, tanH = 18 / S.cam.lens;
      const cam = new T3.PerspectiveCamera(2 * Math.atan(tanH / aspect) * 180 / Math.PI, aspect, 0.05, 200);
      cam.position.copy(B2T(S.cam.loc)); cam.up.set(0, 1, 0); cam.lookAt(B2T(S.cam.target)); cam.updateMatrixWorld();
      cam.updateProjectionMatrix(); cam.projectionMatrix.elements[9] = 2 * (S.cam.shift_y || 0) * aspect;
      const scene = new T3.Scene(), G = S.gate, phi = G.rot * Math.PI / 180;
      const gateM = new T3.Matrix4().multiplyMatrices(new T3.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1),
        new T3.Matrix4().makeRotationZ(phi).setPosition(G.loc[0], G.loc[1], G.loc[2]));
      // depth-only gateway: highlights pass through the opening and disappear behind the posts
      const dm = new T3.MeshBasicMaterial({ colorWrite: false });
      const box = (x0, x1, y0, y1, z0, z1) => { const g = new T3.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        const m = new T3.Mesh(g, dm); m.matrixAutoUpdate = false; m.matrix.copy(gateM); scene.add(m); };
      const { W: GW, H: GH, D: GD, T: GT, HS } = G;
      box(-GW / 2, -GW / 2 + GT, -GD / 2, GD / 2, 0, GH); box(GW / 2 - GT, GW / 2, -GD / 2, GD / 2, 0, GH);
      box(-GW / 2 + GT, GW / 2 - GT, -GD / 2, GD / 2, GH - GT, GH); box(-GW / 2 + GT, GW / 2 - GT, -GD / 2, GD / 2, 0, HS);
      // one strip per strand, all in one geometry (single draw call)
      const P = [], Nn = [], Sd = [], U = [], SA = [], SB = [], idx = [];
      let base = 0, umaxAll = 0;
      for (const s of S.strands) {
        const pts = s.p, n = pts.length; let L = [0];
        for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
        const tot = L[n - 1];
        for (let i = 0; i < n; i++) {
          const nx = pts[Math.min(i + 1, n - 1)], pv = pts[Math.max(i - 1, 0)];
          const nxt = i < n - 1 ? nx : [2 * pts[i][0] - pv[0], 2 * pts[i][1] - pv[1], 2 * pts[i][2] - pv[2]];
          for (const side of [-1, 1]) { P.push(...pts[i]); Nn.push(...nxt); Sd.push(side); U.push(L[i] / tot); SA.push(s.r, s.cyc, s.ph, s.amp); SB.push(s.sig, s.cu || 0); }
        }
        for (let i = 0; i < n - 1; i++) { const a = base + 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        base += 2 * n;
      }
      const geo = new T3.BufferGeometry();
      geo.setAttribute('aP', new T3.Float32BufferAttribute(P, 3)); geo.setAttribute('aN', new T3.Float32BufferAttribute(Nn, 3));
      geo.setAttribute('aSide', new T3.Float32BufferAttribute(Sd, 1)); geo.setAttribute('aU', new T3.Float32BufferAttribute(U, 1));
      geo.setAttribute('aS', new T3.Float32BufferAttribute(SA, 4)); geo.setAttribute('aS2', new T3.Float32BufferAttribute(SB, 2));
      geo.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); geo.setIndex(idx); geo.boundingSphere = new T3.Sphere(new T3.Vector3(), 1e4);
      const st = STYLE[host.dataset.style] || STYLE.v1;
      // DOF: blur radius in px for an object at depth d = K*|d-focus|/d, with K from lens, f-stop and sensor
      const f = S.cam.lens / 1000, N = S.dof ? S.dof.fstop : 8, focus = S.dof ? S.dof.focus : 7;
      const cocK = (f * f / (N * (focus - f))) * focus / 0.036 * W * 0.5;
      const mk = (wx, gain, colA, colB) => new T3.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: T3.DoubleSide,
        blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor,
        uniforms: { uT: { value: 0 }, uRes: { value: new T3.Vector2(W, H) }, uWidthX: { value: wx }, uFocus: { value: focus }, uCocK: { value: cocK },
          uGain: { value: gain }, uLen: { value: st.len }, uX0: { value: S.fade.x0 + 0.10 }, uX1: { value: S.fade.x1 + 0.08 }, uFloor: { value: S.fade.floor * 0.6 },
          uUmax: { value: 1.0 }, uColA: { value: new T3.Vector3(...colA) }, uColB: { value: new T3.Vector3(...colB) } } });
      const mats = [mk(st.hw, st.hg, st.hc, st.hc), mk(st.cw, st.cg, st.cc, st.hc)];      // soft halo + core
      mats.forEach((m, i) => { const me = new T3.Mesh(geo, m); me.matrixAutoUpdate = false; me.matrix.copy(gateM); me.frustumCulled = false; me.renderOrder = 1 + i; scene.add(me); });

      let t0 = performance.now(), tP = 0, visible = true, first = true, frames = 0, fT = performance.now();
      api.pause = () => { if (api.playing) { tP = performance.now(); api.playing = false; } };
      api.play = () => { if (!api.playing) { t0 += performance.now() - tP; api.playing = true; tick(); } };
      api.renderAt = s => { mats.forEach(m => m.uniforms.uT.value = s); renderer.render(scene, cam); };
      api.canvas = cv; api.LOOP = LOOP; api.dbg = { cam, gateM, S, geo, scene };
      function tick() {
        if (!api.playing || !visible) return;
        const t = ((performance.now() - t0) / 1000) % LOOP;
        mats.forEach(m => m.uniforms.uT.value = t); renderer.render(scene, cam);
        if (first) { first = false; host.dataset.motion = 'live'; }
        frames++; const now = performance.now(); if (now - fT > 1000) { api.fps = frames * 1000 / (now - fT); frames = 0; fT = now; }
        requestAnimationFrame(tick);
      }
      new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) tick(); }, { threshold: 0.01 }).observe(host);
      document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) tick(); });
      if (host.dataset.plate && poster) { const im = new Image(); im.onload = () => { poster.src = host.dataset.plate; tick(); }; im.src = host.dataset.plate; } else tick();
    }
    return api;
  }
  function hasGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
  window.MCPHeroLight = { mount, LOOP };
  document.addEventListener('DOMContentLoaded', () => document.querySelectorAll('[data-mcp-light]').forEach(mount));
})();