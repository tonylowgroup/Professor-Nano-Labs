/* The Quantum Eraser · the page
   One stage, drawn like the video: the set-up (photons in flight, the eraser and its two detectors), the screen alone
   (grey dots), the same dots sorted by the partner's answer (coral and blue), the polarization dial (the two records and
   the eraser's axes, draggable), the two colours added back, and the duality circle. The physics is in model.js (window.QE),
   which dev/check_against_model.py compares with the episode's eraser_model.py. */
(function () {
  'use strict';
  var C = {
    bg: '#17191d', panel: '#1d2025', strip: '#141619', dot: '#c4c8d0', d1: '#f2677a', d2: '#4da3ff', rec: '#a070ff', rec2: '#c3a8ff',
    phot: '#ff3b24', glow: '#ff5a1a', hot: '#ffe6dc', amber: '#ffb547', white: '#f4f4f5', sub: '#d9dbe0', tick: '#8b909a',
    grid: '#2a2e34', frame: '#3a3f47', dim: '#5b616b', glass: '#7fa7c8', glassEdge: '#cfe3f3', wall: '#4a505a', wallEdge: '#7b8290',
    det: '#2c3038', detEdge: '#8b909a', pump: '#d8cdff'
  };
  var PI = Math.PI, TAU = 2 * PI, DEG = PI / 180;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var RATES = [1, 3, 10, 30, 100, 300, 1000];
  var START = { th: 90, phi: 45, d: 0.7, lam: 702.2, rate: 4 };
  var S = { th: START.th, phi: START.phi, d: START.d, lam: START.lam, rate: START.rate, delay: false, firing: false, seed: 1 };
  var XV = 4, NB = 96, MAXN = 40000, FLY = 450, DELAY = 1500;

  function $(id) { return document.getElementById(id); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function rgba(c, a) { var v = hex(c); return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + a + ')'; }
  function fmt(x, n) { var s = x.toFixed(n); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }
  function group(x) { return Math.round(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function pct(x) { return (100 * x).toFixed(x > 0.995 || x < 0.005 ? 0 : 1).replace(/\.0$/, '') + '%'; }
  function degs(a) { return fmt(a, 0) + '°'; }

  /* ---------- canvases ---------- */
  function Cv(id) { this.el = $(id); this.ctx = this.el.getContext('2d'); this.w = 0; this.h = 0; }
  Cv.prototype.fit = function () {
    var r = this.el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    var d = Math.min(2, window.devicePixelRatio || 1), W = Math.round(r.width * d), H = Math.round(r.height * d);
    if (this.el.width !== W || this.el.height !== H) { this.el.width = W; this.el.height = H; }
    this.w = r.width; this.h = r.height; this.ctx.setTransform(d, 0, 0, d, 0, 0);
    this.ctx.clearRect(0, 0, this.w, this.h);
    return true;
  };
  var CV = {};
  ['setup', 'screen', 'sorted', 'dial', 'add', 'circle'].forEach(function (k) { CV[k] = new Cv('cv-' + k); });

  /* ---------- drawing helpers ---------- */
  function font(size, weight) { return (weight || 600) + ' ' + size + 'px Inter, system-ui, sans-serif'; }
  function text(ctx, s, x, y, size, col, weight, align, base) {
    ctx.font = font(size, weight); ctx.fillStyle = col; ctx.textAlign = align || 'left'; ctx.textBaseline = base || 'middle'; ctx.fillText(s, x, y);
  }
  function line(ctx, x0, y0, x1, y1, col, w, dash) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]);
  }
  function disc(ctx, x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  function ring(ctx, x, y, r, col, w) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function arrow(ctx, x0, y0, x1, y1, col, w, head) {
    var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
    if (L < 0.5) return;
    var ux = dx / L, uy = dy / L, h = Math.min(head, L * 0.5), hw = Math.max(h * 0.5, w * 1.1), bx = x1 - ux * h, by = y1 - uy * h;
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(bx + ux * 0.6, by + uy * 0.6); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(bx - uy * hw, by + ux * hw); ctx.lineTo(bx + uy * hw, by - ux * hw); ctx.closePath(); ctx.fill();
  }
  // text with a subscript, left-aligned at (x, y); returns its width
  function subText(ctx, s, sb, x, y, size, col) {
    ctx.font = font(size, 700); ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
    var w1 = ctx.measureText(s).width; ctx.font = font(size * 0.72, 700); ctx.fillText(sb, x + w1 + 0.5, y + size * 0.32);
    return w1 + 0.5 + ctx.measureText(sb).width;
  }
  function photon(ctx, x, y, r, a) {
    ctx.fillStyle = rgba(C.glow, 0.18 * a); ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(C.glow, 0.35 * a); ctx.beginPath(); ctx.arc(x, y, r * 1.6, 0, TAU); ctx.fill();
    disc(ctx, x, y, r, rgba(C.phot, a)); disc(ctx, x, y, r * 0.42, rgba(C.hot, 0.9 * a));
  }

  /* ---------- the model, for the current settings ---------- */
  function params() { return { lam: S.lam, d: S.d, w: 0.1, L: 1 }; }
  var T = null, Tkey = '';
  function table() {
    var k = S.th + '|' + S.d + '|' + S.lam;
    if (k !== Tkey) { T = QE.cdf(params(), S.th * DEG); Tkey = k; }
    return T;
  }

  /* ---------- the dots: each keeps its random numbers (place, height in the strip, sort), so a slider moves the same dots ---------- */
  var D = {
    n: 0, ux: new Float64Array(MAXN), uy: new Float32Array(MAXN), us: new Float64Array(MAXN), x: new Float64Array(MAXN),
    t: new Float64Array(MAXN), meas: new Uint8Array(MAXN), phiAt: new Float64Array(MAXN), col: new Uint8Array(MAXN)
  };
  var R = QE.rng(S.seed), flights = [], pending = [], flash = [0, 0, 0], full = false, seq = 0;
  function place(i) { D.x[i] = QE.invert(table(), D.ux[i]); }
  function colour(i) {                                   // 0 waiting, 1 coral, 2 blue
    if (!D.meas[i]) return 0;
    var phi = isNaN(D.phiAt[i]) ? S.phi : D.phiAt[i];
    return D.us[i] < QE.chance1(D.x[i], params(), S.th * DEG, phi * DEG) ? 1 : 2;
  }
  function replaceAll() { table(); for (var i = 0; i < D.n; i++) place(i); recolourAll(); }
  function recolourAll() { for (var i = 0; i < D.n; i++) D.col[i] = colour(i); dirty = true; }
  function addDot(ux, uy, us, tLand, measured) {
    if (D.n >= MAXN) { full = true; return -1; }
    var i = D.n++;
    D.ux[i] = ux; D.uy[i] = uy; D.us[i] = us; D.t[i] = tLand; place(i);
    D.meas[i] = measured ? 1 : 0; D.phiAt[i] = NaN;
    if (!measured) pending.push(i);
    D.col[i] = colour(i);
    return i;
  }
  function burst(n, measuredNow) {
    var now = performance.now();
    for (var k = 0; k < n && D.n < MAXN; k++) addDot(R(), R(), R(), now, measuredNow || !S.delay);
    if (D.n >= MAXN) full = true;
    dirty = true;
  }
  function clearDots() { D.n = 0; flights = []; pending = []; full = false; R = QE.rng(++S.seed); dirty = true; }

  /* ---------- the loop: fire, fly, land, and (with the delay) ask each partner later ---------- */
  var acc = 0, last = 0, raf = 0, seen = true, dirty = true;
  function busy() { return S.firing || flights.length || pending.length; }
  function kick() { if (!raf) raf = requestAnimationFrame(tick); }
  function tick(now) {
    raf = 0;
    var dt = last ? Math.min(100, now - last) : 16; last = now;
    if (S.firing && seen && !document.hidden) {
      acc += RATES[S.rate] * dt / 1000;
      while (acc >= 1) {
        acc -= 1;
        if (D.n + flights.length >= MAXN) { S.firing = false; full = true; syncFire(); break; }
        flights.push({ t0: now - acc * 1000 / RATES[S.rate], ux: R(), uy: R(), us: R(), i: -1, delay: S.delay, id: seq++ });
      }
    }
    // land: the dot appears where the photon hits; without the delay its partner is asked at the same moment
    for (var f = 0; f < flights.length; f++) {
      var F = flights[f];
      if (F.i < 0 && now >= F.t0 + FLY) { F.i = addDot(F.ux, F.uy, F.us, F.t0 + FLY, !F.delay); dirty = true; if (!F.delay && F.i >= 0) flash[D.col[F.i]] = now; }
    }
    // the delayed partners: each is asked when it reaches the eraser, at the angle set at that moment
    if (pending.length) {
      var keep = [];
      for (var k = 0; k < pending.length; k++) {
        var i = pending[k];
        if (i >= D.n) continue;
        if (now >= D.t[i] + DELAY) { D.meas[i] = 1; D.phiAt[i] = S.phi; D.col[i] = colour(i); flash[D.col[i]] = now; dirty = true; }
        else keep.push(i);
      }
      pending = keep;
    }
    flights = flights.filter(function (F) { return now < F.t0 + FLY + (F.delay ? DELAY : 0) + 250; });
    drawAll(now);
    if (busy() || now - Math.max(flash[1], flash[2]) < 400) kick(); else last = 0;
  }

  /* ---------- 1. the set-up ---------- */
  function setupGeom(w, h) {
    return {
      src: [w * 0.09, h * 0.52], wallX: w * 0.40, yA: h * 0.205, yB: h * 0.335, scrX: w * 0.93, scrT: h * 0.06, scrB: h * 0.48,
      yP: h * 0.80, pbs: [w * 0.66, h * 0.80], det1: [w * 0.92, h * 0.80], det2: [w * 0.66, h * 0.605], s: Math.min(w, h)
    };
  }
  function scrY(G, x) { return (G.scrT + G.scrB) / 2 - x / XV * (G.scrB - G.scrT) / 2; }
  function partnerPath(G) {                              // the partner's route to the eraser, with a coil when delayed
    var pts = [G.src, [G.src[0] + (G.pbs[0] - G.src[0]) * 0.12, G.yP]];
    if (S.delay) {
      var x0 = G.src[0] + (G.pbs[0] - G.src[0]) * 0.18, x1 = G.src[0] + (G.pbs[0] - G.src[0]) * 0.56, loops = 4, r = G.s * 0.05;
      for (var k = 0; k <= 120; k++) { var t = k / 120, a = t * loops * TAU; pts.push([x0 + (x1 - x0) * t + r * 0.55 * Math.sin(a), G.yP - r * (1 - Math.cos(a)) * 0.5]); }
    }
    pts.push(G.pbs);
    return pts;
  }
  function along(pts, t) {
    var L = [0], tot = 0, i;
    for (i = 1; i < pts.length; i++) { tot += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(tot); }
    var s = clamp(t, 0, 1) * tot;
    for (i = 1; i < pts.length; i++) if (L[i] >= s) { var f = (s - L[i - 1]) / Math.max(1e-9, L[i] - L[i - 1]); return [pts[i - 1][0] + f * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + f * (pts[i][1] - pts[i - 1][1])]; }
    return pts[pts.length - 1];
  }
  function polyline(ctx, pts, col, w, dash) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.lineJoin = 'round';
    ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.stroke(); ctx.setLineDash([]);
  }
  function polGlyph(ctx, x, y, r, ang, col, w) {        // a polarization: a double-headed arrow at angle ang (radians, from horizontal)
    var c = Math.cos(ang) * r, s = Math.sin(ang) * r;
    arrow(ctx, x, y, x + c, y - s, col, w, 6); arrow(ctx, x, y, x - c, y + s, col, w, 6);
  }
  function detector(ctx, x, y, size, col, lit, label, below) {
    rr(ctx, x - size / 2, y - size / 2, size, size, 4); ctx.fillStyle = C.det; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = C.detEdge; ctx.stroke();
    disc(ctx, x, y, size * 0.26, lit > 0 ? rgba(col, 0.35 + 0.65 * lit) : '#4b525c');
    if (lit > 0) { ctx.fillStyle = rgba(col, 0.25 * lit); ctx.beginPath(); ctx.arc(x, y, size * 0.75, 0, TAU); ctx.fill(); }
    ring(ctx, x, y, size * 0.26, col, 1.4);
    if (label) text(ctx, label, x, below ? y + size * 0.5 + 9 : y - size * 0.5 - 9, 11, col, 700, 'center');
  }
  function drawSetup(now) {
    var cv = CV.setup; if (!cv.fit()) return;
    var ctx = cv.ctx, w = cv.w, h = cv.h, G = setupGeom(w, h), fs = clamp(G.s * 0.042, 10, 12.5);
    // source
    rr(ctx, G.src[0] - G.s * 0.045, G.src[1] - G.s * 0.06, G.s * 0.09, G.s * 0.12, 3);
    ctx.fillStyle = rgba(C.glass, 0.45); ctx.fill(); ctx.strokeStyle = C.glassEdge; ctx.lineWidth = 1.2; ctx.stroke();
    text(ctx, 'source', G.src[0], G.src[1] + G.s * 0.06 + 10, fs, C.tick, 600, 'center');
    // the photon's route: to the slits, then to the screen
    var mid = [G.wallX, (G.yA + G.yB) / 2];
    polyline(ctx, [G.src, mid], rgba(C.phot, 0.25), 1.4);
    // the wall with two slits
    var gap = G.s * 0.03;
    ctx.fillStyle = C.wall; ctx.strokeStyle = C.wallEdge; ctx.lineWidth = 1;
    [[G.scrT, G.yA - gap], [G.yA + gap, G.yB - gap], [G.yB + gap, G.scrB]].forEach(function (p) { ctx.fillRect(G.wallX - 4, p[0], 8, p[1] - p[0]); ctx.strokeRect(G.wallX - 4, p[0], 8, p[1] - p[0]); });
    text(ctx, 'A', G.wallX - 12, G.yA, fs, C.sub, 700, 'right'); text(ctx, 'B', G.wallX - 12, G.yB, fs, C.sub, 700, 'right');
    // the records at the slits (violet): H at A, theta_m at B
    var pr = G.s * 0.065;
    polGlyph(ctx, G.wallX + G.s * 0.09, G.yA, pr, 0, C.rec, 2);
    polGlyph(ctx, G.wallX + G.s * 0.09, G.yB, pr, S.th * DEG, C.rec, 2);
    text(ctx, 'record', G.wallX + G.s * 0.09, G.scrT - 1 + 6, fs * 0.92, C.rec2, 700, 'center');
    // the screen, with the latest dots
    ctx.fillStyle = C.strip; ctx.fillRect(G.scrX - 8, G.scrT, 16, G.scrB - G.scrT);
    ctx.strokeStyle = C.frame; ctx.lineWidth = 1; ctx.strokeRect(G.scrX - 8, G.scrT, 16, G.scrB - G.scrT);
    var from = Math.max(0, D.n - 400);
    for (var i = from; i < D.n; i++) {
      var y = scrY(G, D.x[i]); if (y < G.scrT || y > G.scrB) continue;
      var age = (now - D.t[i]) / 600;
      ctx.fillStyle = age < 1 ? rgba(C.white, 1 - 0.6 * age) : rgba(C.dot, 0.5);
      ctx.fillRect(G.scrX - 7 + 13 * D.uy[i], y - 1, 2, 2);
    }
    text(ctx, 'screen', G.scrX, G.scrB + 10, fs, C.tick, 600, 'center');
    // the partner's route, the eraser and its detectors
    var pp = partnerPath(G);
    polyline(ctx, pp, rgba(C.phot, 0.25), 1.4);
    if (S.delay) text(ctx, 'delay', (pp[2][0] + pp[pp.length - 2][0]) / 2, G.yP + G.s * 0.055, fs, C.amber, 700, 'center');
    line(ctx, G.pbs[0], G.pbs[1], G.det1[0], G.det1[1], rgba(C.d1, 0.3), 1.4);
    line(ctx, G.pbs[0], G.pbs[1], G.det2[0], G.det2[1], rgba(C.d2, 0.3), 1.4);
    var b = G.s * 0.075;
    ctx.save(); ctx.translate(G.pbs[0], G.pbs[1]);
    ctx.fillStyle = rgba(C.glass, 0.45); ctx.strokeStyle = C.glassEdge; ctx.lineWidth = 1.2; ctx.fillRect(-b, -b, 2 * b, 2 * b); ctx.strokeRect(-b, -b, 2 * b, 2 * b);
    line(ctx, -b, b, b, -b, rgba('#e8f1f8', 0.8), 1.2, [2, 1.5]);
    ctx.restore();
    // the eraser's axes, drawn on a small dial under the beam splitter
    var ex = G.pbs[0] - G.s * 0.22, ey = G.yP, er = G.s * 0.085;
    ring(ctx, ex, ey, er, C.frame, 1);
    var c1 = Math.cos(S.phi * DEG) * er, s1 = Math.sin(S.phi * DEG) * er;
    line(ctx, ex - c1, ey + s1, ex + c1, ey - s1, C.d1, 2.4); line(ctx, ex - s1, ey - c1, ex + s1, ey + c1, C.d2, 2.4);
    text(ctx, 'eraser ' + degs(S.phi), ex, ey + er + 10, fs, C.sub, 700, 'center');
    var lit1 = Math.max(0, 1 - (now - flash[1]) / 350), lit2 = Math.max(0, 1 - (now - flash[2]) / 350);
    detector(ctx, G.det1[0], G.det1[1], G.s * 0.11, C.d1, lit1, 'φ', true);
    detector(ctx, G.det2[0], G.det2[1], G.s * 0.11, C.d2, lit2, 'φ + 90°', false);
    // photons in flight: at high rates only some are drawn, about eight a second, so that each one can be followed
    var stride = Math.max(1, Math.round(RATES[S.rate] / 8));
    flights.forEach(function (F) {
      if (F.id % stride) return;
      var ts = (now - F.t0) / FLY;
      if (ts < 1) {
        var p = ts < 0.55 ? along([G.src, mid], ts / 0.55) : along([mid, [G.scrX, scrY(G, QE.invert(table(), F.ux))]], (ts - 0.55) / 0.45);
        photon(ctx, p[0], p[1], 3, 1);
      }
      var tp = (now - F.t0) / (FLY + (F.delay ? DELAY : 0));
      if (tp < 1) { var q = along(pp, tp); photon(ctx, q[0], q[1], 3, 1); }
    });
  }

  /* ---------- 2 and 3. the screen alone, and sorted ---------- */
  function hist(which) {                                 // counts in NB bins over -XV .. XV; which: 0 all, 1 coral, 2 blue
    var h = new Float64Array(NB), bw = 2 * XV / NB;
    for (var i = 0; i < D.n; i++) {
      if (which && D.col[i] !== which) continue;
      var b = Math.floor((D.x[i] + XV) / bw); if (b >= 0 && b < NB) h[b]++;
    }
    return h;
  }
  function counts() { var c = [0, 0, 0]; for (var i = 0; i < D.n; i++) c[D.col[i]]++; return c; }
  var XS = (function () { var a = []; for (var k = 0; k <= 400; k++) a.push(-XV + 2 * XV * k / 400); return a; })();
  function curves() {
    var p = params(), th = S.th * DEG, ph = S.phi * DEG, P = [], P1 = [], P2 = [];
    XS.forEach(function (x) { P.push(QE.pScreen(x, p, th)); P1.push(QE.pJoint(x, p, th, ph, 0)); P2.push(QE.pJoint(x, p, th, ph, 1)); });
    return { P: P, P1: P1, P2: P2, total: table().total };
  }
  function frameScreen(cv) {
    var m = { l: 40, r: 8, t: 6, b: 28 }, W = cv.w - m.l - m.r, H = cv.h - m.t - m.b;
    return { m: m, W: W, H: H, stripT: m.t, stripH: H * 0.42, histT: m.t + H * 0.47, histH: H * 0.53, X: function (x) { return m.l + (x + XV) / (2 * XV) * W; } };
  }
  function axisX(ctx, F, cv) {
    var y = F.histT + F.histH;
    line(ctx, F.m.l, y + 0.5, F.m.l + F.W, y + 0.5, C.frame, 1);
    [-3, -2, -1, 0, 1, 2, 3].forEach(function (v) { var X = F.X(v); line(ctx, X, y, X, y + 4, C.frame, 1); text(ctx, v === 0 ? '0' : fmt(v, 0), X, y + 12, 11.5, C.tick, 600, 'center'); });
    text(ctx, 'mm', F.m.l + F.W, y + 12, 11.5, C.tick, 600, 'right');
  }
  function drawScreen(cv, sorted, cur) {
    if (!cv.fit()) return;
    var ctx = cv.ctx, F = frameScreen(cv), n = D.n, c = counts(), measured = c[1] + c[2];
    // the strip of dots
    ctx.fillStyle = C.strip; ctx.fillRect(F.m.l, F.stripT, F.W, F.stripH);
    ctx.strokeStyle = C.frame; ctx.lineWidth = 1; ctx.strokeRect(F.m.l + 0.5, F.stripT + 0.5, F.W - 1, F.stripH - 1);
    var sz = n < 600 ? 2.6 : n < 4000 ? 1.8 : n < 15000 ? 1.4 : 1.1, al = n < 4000 ? 0.95 : n < 15000 ? 0.8 : 0.65;
    var cols = sorted ? [rgba(C.dim, 0.9), rgba(C.d1, al), rgba(C.d2, al)] : [rgba(C.dot, al), rgba(C.dot, al), rgba(C.dot, al)];
    for (var pass = 0; pass < 3; pass++) {
      ctx.fillStyle = cols[pass];
      for (var i = 0; i < n; i++) {
        if (D.col[i] !== pass) continue;
        var X = F.X(D.x[i]); if (X < F.m.l || X > F.m.l + F.W) continue;
        // sorted: coral in the upper half of the strip, blue in the lower, partners not yet asked across the whole strip
        var Y = sorted && pass ? F.stripT + 3 + (pass - 1) * (F.stripH - 6) / 2 + D.uy[i] * (F.stripH - 6) / 2 : F.stripT + 3 + D.uy[i] * (F.stripH - 6);
        if (sorted && pass === 0) { ctx.strokeStyle = cols[0]; ctx.lineWidth = 1; ctx.strokeRect(X - sz / 2, Y - sz / 2, sz + 0.5, sz + 0.5); }
        else ctx.fillRect(X - sz / 2, Y - sz / 2, sz, sz);
      }
    }
    // the histogram and the prediction, on one scale for both views (so that coral + blue = grey by eye)
    var bw = 2 * XV / NB, all = hist(0), Pmax = Math.max.apply(null, cur.P);
    var expPeak = n * Pmax / cur.total * bw, hmax = 0;
    for (var b = 0; b < NB; b++) hmax = Math.max(hmax, all[b]);
    var top = n ? Math.max(expPeak * 1.12, hmax * 1.04) : 1, norm = n ? n / cur.total * bw : 1 / (Pmax * 1.12);
    var Yh = function (v) { return F.histT + F.histH - v / top * F.histH; };
    line(ctx, F.m.l, F.histT, F.m.l + F.W, F.histT, C.grid, 1);
    function bars(hh, col) {
      ctx.fillStyle = col;
      for (var b = 0; b < NB; b++) if (hh[b]) { var x0 = F.X(-XV + b * bw), x1 = F.X(-XV + (b + 1) * bw); ctx.fillRect(x0 + 0.25, Yh(hh[b]), Math.max(0.5, x1 - x0 - 0.5), F.histT + F.histH - Yh(hh[b])); }
    }
    function curve(P, scale, col, w, dash) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath();
      P.forEach(function (v, k) { var X = F.X(XS[k]), Y = Yh(v * scale); if (k) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }); ctx.stroke(); ctx.setLineDash([]);
    }
    if (!sorted) {
      bars(all, rgba(C.dot, 0.55));
      curve(cur.P, norm, C.white, 1.6, [5, 4]);
    } else {
      var mscale = n ? measured / cur.total * bw : norm;
      bars(hist(1), rgba(C.d1, 0.55)); bars(hist(2), rgba(C.d2, 0.55));
      curve(cur.P1, mscale, C.d1, 1.8, [5, 4]); curve(cur.P2, mscale, C.d2, 1.8, [5, 4]);
    }
    axisX(ctx, F, cv);
    if (!n) text(ctx, 'press ▶ Fire photons', F.m.l + F.W / 2, F.stripT + F.stripH / 2, 12, C.tick, 600, 'center');
    else if (sorted && !measured) text(ctx, 'waiting for the partners…', F.m.l + F.W / 2, F.stripT + F.stripH / 2, 12, C.amber, 700, 'center');
    text(ctx, 'dots', 2, F.stripT + F.stripH / 2, 11, C.tick, 600, 'left');
    text(ctx, 'count', 2, F.histT + F.histH / 2, 11, C.tick, 600, 'left');
  }

  /* ---------- 4. the polarization dial ---------- */
  var dialG = null, drag = null;
  function drawDial() {
    var cv = CV.dial; if (!cv.fit()) return;
    var ctx = cv.ctx, w = cv.w, h = cv.h, cx = w * 0.5, cy = h * 0.53, R = Math.min(w, h) * 0.36;
    dialG = { cx: cx, cy: cy, R: R };
    ring(ctx, cx, cy, R, C.frame, 1);
    line(ctx, cx - R * 1.12, cy, cx + R * 1.12, cy, C.grid, 1); line(ctx, cx, cy - R * 1.12, cx, cy + R * 1.12, C.grid, 1);
    text(ctx, 'H', cx + R * 1.12 + 4, cy, 11, C.tick, 700, 'left'); text(ctx, 'V', cx, cy + R * 1.12 + 9, 11, C.tick, 700, 'center');
    var ph = S.phi * DEG, th = S.th * DEG;
    // the eraser's axes
    [[ph, C.d1], [ph + PI / 2, C.d2]].forEach(function (q) {
      var c = Math.cos(q[0]) * R * 1.1, s = Math.sin(q[0]) * R * 1.1;
      line(ctx, cx - c, cy + s, cx + c, cy - s, rgba(q[1], 0.9), 2.2);
      disc(ctx, cx + c, cy - s, 5, q[1]); disc(ctx, cx - c, cy + s, 3.5, rgba(q[1], 0.7));
    });
    // the records, and where each lands on the coral and blue axes
    var recs = [[0, 'η', 'A'], [th, 'η', 'B']];
    recs.forEach(function (r) {
      [ph, ph + PI / 2].forEach(function (a, k) {
        var p = Math.cos(r[0] - a) * R, px = cx + Math.cos(a) * p, py = cy - Math.sin(a) * p;
        line(ctx, cx + Math.cos(r[0]) * R, cy - Math.sin(r[0]) * R, px, py, rgba(C.rec2, 0.35), 1, [3, 3]);
        disc(ctx, px, py, 2.6, k ? C.d2 : C.d1);
      });
    });
    if (S.th > 1) {
      ctx.strokeStyle = rgba(C.rec2, 0.7); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, R * 0.32, -th, 0); ctx.stroke();
      subText(ctx, 'θ', 'm', cx + Math.cos(th / 2) * R * 0.32 + 4, cy - Math.sin(th / 2) * R * 0.32 - 6, 11.5, C.rec2);
    }
    recs.forEach(function (r, k) {
      var x1 = cx + Math.cos(r[0]) * R, y1 = cy - Math.sin(r[0]) * R;
      arrow(ctx, cx, cy, x1, y1, C.rec, 3, 10);
      if (k === 1) ring(ctx, x1, y1, 7, rgba(C.rec2, 0.8), 1.4);
      var lx = cx + Math.cos(r[0]) * (R + 16), ly = cy - Math.sin(r[0]) * (R + 16) + (k === 0 ? 12 : 0);
      ctx.font = font(13, 700); ctx.fillStyle = C.rec2; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('η', lx - 3, ly); ctx.font = font(9.5, 700); ctx.fillText(r[2], lx + 5, ly + 4);
    });
    var gx = 8 + subText(ctx, 'γ = cos θ', 'm', 8, 12, 11.5, C.sub); text(ctx, ' = ' + fmt(Math.cos(th), 2), gx, 12, 11.5, C.sub, 700, 'left');
  }
  function dialPick(ev) {
    var r = CV.dial.el.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, G = dialG;
    if (!G) return null;
    var dx = x - G.cx, dy = G.cy - y, ang = Math.atan2(dy, dx), dist = Math.hypot(dx, dy);
    return { ang: ang, dist: dist };
  }
  function wrap90(a) { while (a > 90) a -= 180; while (a <= -90) a += 180; return a; }
  CV.dial.el.addEventListener('pointerdown', function (ev) {
    var p = dialPick(ev); if (!p || p.dist < 8) return;
    var a = p.ang / DEG, G = dialG;
    // nearest handle: the B record's tip, or either end of either eraser axis
    var tb = S.th, dB = Math.abs(wrap90(a - tb)) + Math.abs(p.dist - G.R) / G.R * 30;
    var dP = Math.min(Math.abs(wrap90(a - S.phi)), Math.abs(wrap90(a - S.phi - 90)));
    drag = (dB < dP && a > -20 && a < 110) ? 'th' : (Math.abs(wrap90(a - S.phi)) <= Math.abs(wrap90(a - S.phi - 90)) ? 'phi1' : 'phi2');
    CV.dial.el.setPointerCapture(ev.pointerId);
    dialMove(ev);
  });
  function dialMove(ev) {
    if (!drag) return;
    var p = dialPick(ev); if (!p) return;
    var a = p.ang / DEG;
    if (drag === 'th') S.th = Math.round(clamp(a < -90 ? a + 360 : a, 0, 90));
    else S.phi = Math.round(wrap90(drag === 'phi1' ? a : a - 90));
    changed(drag === 'th' ? 'th' : 'phi');
  }
  CV.dial.el.addEventListener('pointermove', dialMove);
  CV.dial.el.addEventListener('pointerup', function () { drag = null; });
  CV.dial.el.addEventListener('pointercancel', function () { drag = null; });
  CV.dial.el.addEventListener('keydown', function (ev) {
    var k = ev.key, step = ev.shiftKey ? 5 : 1;
    if (k === 'ArrowLeft' || k === 'ArrowRight') { S.phi = clamp(S.phi + (k === 'ArrowRight' ? -step : step), -90, 90); changed('phi'); }
    else if (k === 'ArrowUp' || k === 'ArrowDown') { S.th = clamp(S.th + (k === 'ArrowUp' ? step : -step), 0, 90); changed('th'); }
    else return;
    ev.preventDefault();
  });

  /* ---------- 5. the colours added back ---------- */
  function drawAdd(cur) {
    var cv = CV.add; if (!cv.fit()) return;
    var ctx = cv.ctx, m = { l: 34, r: 8, t: 10, b: 26 }, W = cv.w - m.l - m.r, H = cv.h - m.t - m.b;
    var top = Math.max.apply(null, cur.P) * 1.12;
    var X = function (x) { return m.l + (x + XV) / (2 * XV) * W; }, Y = function (v) { return m.t + H - v / top * H; };
    function band(lo, hi, col) {
      ctx.fillStyle = col; ctx.beginPath();
      XS.forEach(function (x, k) { var y = Y(hi[k]); if (k) ctx.lineTo(X(x), y); else ctx.moveTo(X(x), y); });
      for (var k = XS.length - 1; k >= 0; k--) ctx.lineTo(X(XS[k]), Y(lo[k]));
      ctx.closePath(); ctx.fill();
    }
    var zero = XS.map(function () { return 0; }), sum = cur.P1.map(function (v, k) { return v + cur.P2[k]; });
    band(zero, cur.P1, rgba(C.d1, 0.6)); band(cur.P1, sum, rgba(C.d2, 0.6));
    function curve(P, col, w, dash) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); P.forEach(function (v, k) { if (k) ctx.lineTo(X(XS[k]), Y(v)); else ctx.moveTo(X(XS[k]), Y(v)); }); ctx.stroke(); ctx.setLineDash([]); }
    curve(cur.P1, C.d1, 1.6);
    curve(cur.P, C.dot, 2.6); curve(sum, C.bg, 1.2, [4, 5]);
    line(ctx, m.l, m.t + H + 0.5, m.l + W, m.t + H + 0.5, C.frame, 1);
    [-3, -2, -1, 0, 1, 2, 3].forEach(function (v) { text(ctx, fmt(v, 0), X(v), m.t + H + 12, 11.5, C.tick, 600, 'center'); });
    text(ctx, 'mm', m.l + W, m.t + H + 12, 11.5, C.tick, 600, 'right');
    text(ctx, 'P(x)', 4, m.t + 8, 11.5, C.tick, 600, 'left');
  }

  /* ---------- 6. the duality circle ---------- */
  function drawCircle(nb) {
    var cv = CV.circle; if (!cv.fit()) return;
    var ctx = cv.ctx, m = { l: 40, r: 16, t: 14, b: 32 }, S0 = Math.min(cv.w - m.l - m.r, cv.h - m.t - m.b), ox = m.l + (cv.w - m.l - m.r - S0) / 2, oy = m.t + S0;
    var X = function (v) { return ox + v * S0; }, Y = function (v) { return oy - v * S0; };
    ctx.fillStyle = rgba(C.white, 0.04); ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.arc(X(0), Y(0), S0, -PI / 2, 0); ctx.closePath(); ctx.fill();
    [0.25, 0.5, 0.75, 1].forEach(function (v) { line(ctx, X(v), Y(0), X(v), Y(1), C.grid, 1); line(ctx, X(0), Y(v), X(1), Y(v), C.grid, 1); });
    ctx.strokeStyle = rgba(C.white, 0.55); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(X(0), Y(0), S0, -PI / 2, 0); ctx.stroke();
    line(ctx, X(0), Y(0), X(1.02), Y(0), C.frame, 1); line(ctx, X(0), Y(0), X(0), Y(1.02), C.frame, 1);
    [0, 0.5, 1].forEach(function (v) { text(ctx, fmt(v, 1).replace('.0', ''), X(v), Y(0) + 12, 11.5, C.tick, 600, 'center'); text(ctx, fmt(v, 1).replace('.0', ''), X(0) - 6, Y(v), 11.5, C.tick, 600, 'right'); });
    text(ctx, 'which way: D, K', X(0.5), Y(0) + 24, 11, C.sub, 700, 'center');
    ctx.save(); ctx.translate(12, Y(0.5)); ctx.rotate(-PI / 2); text(ctx, 'fringes: V, E', 0, 0, 11, C.sub, 700, 'center'); ctx.restore();
    // the amber path: K and E for every eraser angle
    ctx.strokeStyle = rgba(C.amber, 0.55); ctx.lineWidth = 1.4; ctx.setLineDash([4, 4]); ctx.beginPath();
    for (var a = -90; a <= 90; a += 1) { var q = QE.numbers(S.th * DEG, a * DEG, params()); if (a > -90) ctx.lineTo(X(q.K), Y(q.E)); else ctx.moveTo(X(q.K), Y(q.E)); }
    ctx.stroke(); ctx.setLineDash([]);
    // the screen alone (on the circle) and the sorted sets
    disc(ctx, X(nb.D), Y(nb.V), 6.5, C.dot); ring(ctx, X(nb.D), Y(nb.V), 6.5, C.bg, 1.5);
    disc(ctx, X(nb.K), Y(nb.E), 6, C.amber); ring(ctx, X(nb.K), Y(nb.E), 6, C.bg, 1.5);
    var lbl = function (s, x, y, col, dx, dy) {
      ctx.font = font(11.5, 700); ctx.textAlign = dx < 0 ? 'right' : 'left'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = C.panel; ctx.strokeText(s, X(x) + dx, Y(y) + dy);
      ctx.fillStyle = col; ctx.fillText(s, X(x) + dx, Y(y) + dy);
    };
    var dd = Math.hypot(nb.D - nb.K, nb.V - nb.E);
    if (dd < 0.03) lbl('screen alone = sorted', nb.D, nb.V, C.sub, nb.D > 0.5 ? -10 : 10, nb.V < 0.1 ? -12 : 0);
    else {
      var near = dd < 0.15;
      lbl('screen alone', nb.D, nb.V, C.dot, nb.D > 0.6 ? -10 : 10, near ? (nb.V >= nb.E ? -9 : 9) : 0);
      lbl('sorted', nb.K, nb.E, C.amber, nb.K > 0.6 ? -10 : 10, near ? (nb.V >= nb.E ? 9 : -9) : nb.E > 0.93 ? 13 : 0);
    }
  }

  /* ---------- the words ---------- */
  function setHTML(id, html) { var el = $(id); if (el.dataset.html === html) return; el.dataset.html = html; el.innerHTML = html; }
  function setWords(set) { return set.share < 0.0005 ? 'no dots at all' : fringeWord(set) + ', V = ' + fmt(set.V, 2); }
  function fringeWord(set) { if (set.share < 0.0005) return 'no dots at all'; return set.V < 0.005 ? 'no fringes' : set.sign > 0 ? (set.V > 0.9995 ? 'full fringes' : 'fringes') : (set.V > 0.9995 ? 'full anti-fringes' : 'anti-fringes'); }
  // with the delay, partners asked at different angles keep their answers: say so
  function mixNote() {
    if (!S.delay) return '';
    var by = {}, k = 0;
    for (var i = 0; i < D.n; i++) if (D.meas[i] && !isNaN(D.phiAt[i])) { var a = D.phiAt[i]; if (!(a in by)) { by[a] = 0; k++; } by[a]++; }
    if (k < 2) return '';
    var top = Object.keys(by).sort(function (p, q) { return by[q] - by[p]; }).slice(0, 3);
    return ' <b>Mixed sort:</b> ' + top.map(function (a) { return group(by[a]) + ' asked at ' + degs(+a); }).join(', ') + (k > 3 ? ', …' : '') + '; the dashed curves are for ' + degs(S.phi) + '.';
  }
  function updateWords(nb) {
    var c = counts(), n = D.n, s1 = nb.sets[0], s2 = nb.sets[1], per = QE.period(params());
    setHTML('o-th', degs(S.th)); setHTML('o-phi', degs(S.phi)); setHTML('o-d', fmt(S.d, 2) + ' mm'); setHTML('o-lam', fmt(S.lam, S.lam % 1 ? 1 : 0) + ' nm');
    setHTML('o-rate', group(RATES[S.rate]) + ' / s');
    ['k-th', 'k-phi', 'k-d', 'k-lam', 'k-rate'].forEach(function (id) { $(id).setAttribute('aria-valuetext', $(id.replace('k-', 'o-')).textContent); });
    document.querySelectorAll('[data-th]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.th === S.th)); });
    document.querySelectorAll('[data-phi]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.phi === S.phi)); });
    setHTML('badge', '<b>' + group(n) + '</b> dot' + (n === 1 ? '' : 's') + ' · <span class="c1">' + group(c[1]) + '</span> · <span class="c2">' + group(c[2]) + '</span>' + (c[0] ? ' · ' + group(c[0]) + ' waiting' : '') + (full ? ' · <b>screen full</b>: clear it to fire more' : ''));
    $('burst').disabled = full; $('fire').disabled = full && !S.firing;
    setHTML('screen-small', 'fringes ' + fmt(per, 2) + ' mm apart');
    // the set-up
    var rec = S.th === 0 ? 'Both slits leave the same record, <span class="rec">H</span>: no record at all.'
      : S.th === 90 ? 'Slit A leaves <span class="rec">H</span>, slit B leaves <span class="rec">V</span>: a perfect record of the path.'
      : 'Slit A leaves <span class="rec">H</span>, slit B a polarization ' + degs(S.th) + ' from it: a partial record.';
    setHTML('setup-note', rec + ' The eraser asks the partner: <span class="c1">' + degs(S.phi) + '</span> or <span class="c2">' + degs(wrap90(S.phi + 90)) + '</span>?' + (S.delay ? ' <b>Delay on:</b> each partner is asked 1.5 s after its photon lands.' : ''));
    setHTML('screen-note', '<b>' + (nb.V < 0.005 ? 'No fringes' : nb.V > 0.995 ? 'Full fringes' : 'Partial fringes') + ',</b> V = |γ| = ' + fmt(nb.V, 2) + '. The eraser never enters this view: whatever it is set to, whenever, these dots land the same way.');
    setHTML('sorted-note', '<span class="c1">Coral</span> (' + pct(s1.share) + ' of the dots): ' + setWords(s1) + '. <span class="c2">Blue</span> (' + pct(s2.share) + '): ' + setWords(s2) + '.' + (c[0] ? ' Grey squares: partners not yet asked.' : '') + mixNote());
    setHTML('dial-note', '<span class="c1">Coral axis</span>: ⟨k<sub>1</sub>|η<sub>A</sub>⟩ = ' + fmt(s1.a, 2) + ', ⟨k<sub>1</sub>|η<sub>B</sub>⟩ = ' + fmt(s1.b, 2) + '. <span class="c2">Blue</span>: ⟨k<sub>2</sub>|η<sub>A</sub>⟩ = ' + fmt(s2.a, 2) + ', ⟨k<sub>2</sub>|η<sub>B</sub>⟩ = ' + fmt(s2.b, 2) + '. ' + (Math.abs(Math.abs(s1.a) - Math.abs(s1.b)) < 0.005 && S.th > 0 ? '<b>Equal sizes: the answer says nothing about the path.</b>' : 'Same signs give fringes, opposite signs anti-fringes.'));
    setHTML('add-note', '<span class="c1">Coral</span> stacked on <span class="c2">blue</span> is exactly the grey screen, P(x, coral) + P(x, blue) = P(x), at every eraser angle.');
    setHTML('circle-note', '<b>Screen alone:</b> D = ' + fmt(nb.D, 2) + ', V = ' + fmt(nb.V, 2) + ', D² + V² = 1. <span class="amb">Sorted:</span> the answer tells the path K = ' + fmt(nb.K, 2) + ', the colours show fringes E = ' + fmt(nb.E, 2) + '. The dashed path: every eraser angle.');
    // the tiles under the stage
    setHTML('st-g', 'γ = ' + fmt(nb.gamma, 2));
    setHTML('st-v', 'V = ' + fmt(nb.V, 2)); setHTML('st-v-sub', 'which way: D = ' + fmt(nb.D, 2) + ', and D² + V² = 1');
    setHTML('st-c1', group(c[1]) + ' <small>' + (c[1] + c[2] ? pct(c[1] / (c[1] + c[2])) : '') + '</small>'); setHTML('st-c1-sub', setWords(s1) + '; model ' + pct(s1.share));
    setHTML('st-c2', group(c[2]) + ' <small>' + (c[1] + c[2] ? pct(c[2] / (c[1] + c[2])) : '') + '</small>'); setHTML('st-c2-sub', setWords(s2) + '; model ' + pct(s2.share));
    // the takeaway
    var t;
    var fr = s1.sign > 0 ? ['coral', 'blue'] : ['blue', 'coral'];                  // which colour has the fringes, which the anti-fringes
    if (S.th === 0) t = '<b>No record, full fringes.</b> Both paths leave the same polarization, so nothing anywhere could tell which slit the photon took, and the grey screen shows full fringes. ' + (Math.min(s1.share, s2.share) < 0.0005 ? 'At this eraser angle every partner gives the same answer, so the sort does nothing.' : 'The partner\'s answer knows nothing about the path, so it splits the dots at random: both colours show the same fringes.');
    else if (nb.K > 0.995) t = '<b>Path known, no fringes.</b> The partner\'s answer tells the slit every time: each colour is one slit\'s own hump, and the grey screen is their sum. Nothing pushed the photons. A record that <i>could</i> tell the path is enough.';
    else if (nb.E > 0.995 && nb.V < 0.005) t = '<b>Erased: the fringes are back, but only in the sorted data.</b> The answer says nothing about the path, so each colour regains full fringes: <span class="k-' + fr[0] + '">' + fr[0] + '</span> fringes, <span class="k-' + fr[1] + '">' + fr[1] + '</span> anti-fringes, half a period apart. Together they fill each other\'s gaps: the grey screen is the same hump as before.';
    else if (nb.K < 0.0005) t = '<b>Erased.</b> On a bisector of the two records, the answer says nothing about the path (K = 0), so both colours show full fringes, while the grey screen keeps its own visibility, ' + fmt(nb.V, 2) + '.';
    else if (nb.K < 0.03) t = '<b>Almost erased.</b> The eraser is close to a bisector of the two records (' + fmt(S.th / 2, S.th % 2 ? 1 : 0) + '° or ' + fmt(S.th / 2 - 90, S.th % 2 ? 1 : 0) + '°), so its answer says almost nothing about the path (K = ' + fmt(nb.K, 2) + ') and both colours show nearly full fringes, while the grey screen keeps its own visibility, ' + fmt(nb.V, 2) + '.';
    else t = '<b>A trade.</b> The more the partner\'s answer tells about the path (K = ' + fmt(nb.K, 2) + '), the weaker the fringes in the sorted sets (E = ' + fmt(nb.E, 2) + '), with K² + E² ≤ 1. The grey screen sits at V = ' + fmt(nb.V, 2) + ' whatever the eraser does.';
    if (S.delay) t += ' <b>With the delay,</b> each partner is asked after its photon has landed, and the grey screen still never changes.';
    setHTML('takeaway', t);
  }

  /* ---------- drawing everything ---------- */
  var lastWords = 0, curKey = '', cur = null, nb = null, still = '';
  function drawAll(now) {
    now = now || performance.now();
    var key = [S.th, S.phi, S.d, S.lam].join('|');
    if (key !== curKey) { curKey = key; cur = curves(); nb = QE.numbers(S.th * DEG, S.phi * DEG, params()); still = ''; }
    drawSetup(now);
    if (dirty) { drawScreen(CV.screen, false, cur); drawScreen(CV.sorted, true, cur); dirty = false; }
    if (still !== key) { drawDial(); drawAdd(cur); drawCircle(nb); still = key; }    // these three change only with the settings
    if (now - lastWords > 120 || !busy()) { updateWords(nb); lastWords = now; }
  }
  function redraw() { dirty = true; still = ''; lastWords = 0; drawAll(); kick(); }

  /* ---------- controls ---------- */
  function syncKnobs() {
    $('k-th').value = S.th; $('k-phi').value = S.phi; $('k-d').value = S.d; $('k-lam').value = S.lam; $('k-rate').value = S.rate;
    document.querySelectorAll('[data-delay]').forEach(function (b) { b.setAttribute('aria-pressed', String((b.dataset.delay === '1') === S.delay)); });
    syncFire();
  }
  function syncFire() { $('fire').textContent = S.firing ? '❚❚ Stop' : '▶ Fire photons'; $('fire').setAttribute('aria-pressed', String(S.firing)); }
  function changed(what) {
    if (what === 'th' || what === 'd' || what === 'lam') replaceAll();
    else if (what === 'phi') recolourAll();
    syncKnobs(); redraw();
  }
  [['k-th', 'th'], ['k-phi', 'phi'], ['k-d', 'd'], ['k-lam', 'lam'], ['k-rate', 'rate']].forEach(function (p) {
    $(p[0]).addEventListener('input', function (e) { S[p[1]] = +e.target.value; changed(p[1]); });
  });
  document.querySelectorAll('[data-th]').forEach(function (b) { b.addEventListener('click', function () { S.th = +b.dataset.th; changed('th'); }); });
  document.querySelectorAll('[data-phi]').forEach(function (b) { b.addEventListener('click', function () { S.phi = +b.dataset.phi; changed('phi'); }); });
  function setDelay(on) {
    if (on === S.delay) return;
    S.delay = on;
    if (on) { for (var i = 0; i < D.n; i++) if (D.meas[i] && isNaN(D.phiAt[i])) D.phiAt[i] = S.phi; }   // already asked: their answers are fixed
    else { for (var j = 0; j < D.n; j++) { D.meas[j] = 1; D.phiAt[j] = NaN; } pending = []; flights.forEach(function (F) { F.delay = false; }); recolourAll(); }
    syncKnobs(); redraw();
  }
  document.querySelectorAll('[data-delay]').forEach(function (b) { b.addEventListener('click', function () { setDelay(b.dataset.delay === '1'); }); });
  $('fire').addEventListener('click', function () { if (full && !S.firing) return; S.firing = !S.firing; last = 0; syncFire(); kick(); });
  $('burst').addEventListener('click', function () { if (!full) burst(1000); redraw(); });
  $('clear').addEventListener('click', function () { clearDots(); redraw(); });
  document.addEventListener('visibilitychange', kick);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; kick(); }).observe($('stage'));
  var rz = 0;
  window.addEventListener('resize', function () { cancelAnimationFrame(rz); rz = requestAnimationFrame(function () { redraw(); }); });

  /* ---------- predict-first loaders, and the address bar ---------- */
  function load(o) {
    S.th = START.th; S.phi = START.phi; S.d = START.d; S.lam = START.lam;
    if ('th' in o) S.th = clamp(+o.th, 0, 90);
    if ('phi' in o) S.phi = clamp(+o.phi, -90, 90);
    if ('d' in o) S.d = clamp(Math.round(+o.d * 20) / 20, 0.4, 1.4);
    if ('lam' in o) S.lam = clamp(+o.lam, 400, 800);
    if ('rate' in o) S.rate = clamp(+o.rate | 0, 0, 6);
    if ('seed' in o) S.seed = (+o.seed | 0) - 1;
    S.delay = !!+o.delay;
    clearDots();
    if (o.N) burst(Math.min(MAXN, +o.N | 0), true);
    S.firing = !!+o.fire;
    Tkey = ''; replaceAll(); syncKnobs(); redraw();
  }
  document.querySelectorAll('.predict__load').forEach(function (b) {
    b.addEventListener('click', function () {
      load(JSON.parse(b.dataset.load));
      $('stage').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    });
  });
  var Q = new URLSearchParams(location.search), o = {};
  ['th', 'phi', 'd', 'lam', 'N', 'delay', 'fire', 'rate', 'seed'].forEach(function (k) { if (Q.has(k) && isFinite(parseFloat(Q.get(k)))) o[k] = parseFloat(Q.get(k)); });
  if (!('fire' in o)) o.fire = reduceMotion || o.N ? 0 : 1;
  if (!('N' in o) && reduceMotion) o.N = 2000;
  load(o);

  window.__qe = { S: S, D: D, load: load, redraw: redraw, burst: burst };
})();
