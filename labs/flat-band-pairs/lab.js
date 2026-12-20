/* Pairs in a Flat Band · the page
   Six stages in the lecture's order ("Why geometry gives stiffness"):
     1 the chain, its two flat bands, and the flat band's shape on a sphere;
     2 one electron, which only breathes;
     3 a pair's band and mass, from the overlap of two shapes K apart;
     4 the pair's walk on a ring of 31 cells, computed exactly, beside a lone electron;
     5 many pairs: the stiffness (the lecture's mean-field formula with the exact pair mass);
     6 the dimer chain: the same naive metric, but its pairs stay frozen.
   Colours as in the video: white = one electron and the flat band's shape; teal = the pair; amber = cursors and formulas;
   light orange = the hop t inside a cell; light blue = the hop t' to the next cell; violet = the dimers.
   The physics is in model.js (window.FB). */
(function () {
  'use strict';
  var C = {
    bg: '#17191d', panel: '#1d2025', white: '#f4f4f5', sub: '#d9dbe0', tick: '#8b909a', grid: '#2a2e34', frame: '#3a3f47', dim: '#5b616b',
    amber: '#ffb547', teal: '#3ccfb8', tcol: '#ffd08a', tpcol: '#9dccff', violet: '#c4a7ff', coral: '#f2677a', rim: '#5c6470', sphere: '#1b1e23'
  };
  var PI = Math.PI, TAU = 2 * PI;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SPEEDS1 = [0.25, 0.5, 1, 2], WSPEEDS = [5, 10, 20, 40];
  var NRING = 31, NONE = 41, TMAX = 300;
  var S = { t: 1, tp: 0.67, U: 0.33, K: 0.9, nu: 0.25, ph: 3.1416, dl: 0, sp: 2, wsp: 1 };

  function $(id) { return document.getElementById(id); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function rgba(c, a) { var v = hex(c); return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + a + ')'; }
  function fmt(x, n) { var s = x.toFixed(n); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }
  function ease(f) { f = clamp(f, 0, 1); return f * f * (3 - 2 * f); }
  function P() { return { t: S.t, tp: S.tp, U: S.U, model: 'chain' }; }
  function piFrac(x) { var f = x / PI; return (Math.abs(f) < 0.005 ? '0' : fmt(f, 2) + 'π'); }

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
  ['chain', 'bands', 'sphere', 'one', 'onespread', 'overlap', 'pband', 'mass', 'walk', 'joint', 'spread', 'twist', 'stiff', 'dome', 'dimer', 'slide', 'dspread']
    .forEach(function (k) { CV[k] = new Cv('cv-' + k); });

  /* ---------- drawing helpers ---------- */
  function font(size, weight, italic) { return (italic ? 'italic ' : '') + (weight || 600) + ' ' + size + 'px Inter, system-ui, sans-serif'; }
  function text(ctx, s, x, y, size, col, weight, align, base) {
    ctx.font = font(size, weight); ctx.fillStyle = col; ctx.textAlign = align || 'left'; ctx.textBaseline = base || 'middle'; ctx.fillText(s, x, y);
  }
  function htext(ctx, s, x, y, size, col, weight, align, base) {
    ctx.font = font(size, weight); ctx.textAlign = align || 'left'; ctx.textBaseline = base || 'middle';
    ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = C.panel; ctx.strokeText(s, x, y); ctx.fillStyle = col; ctx.fillText(s, x, y);
  }
  function line(ctx, x0, y0, x1, y1, col, w, dash) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]);
  }
  function disc(ctx, x, y, r, col) { if (!(r > 0)) return; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  function ring(ctx, x, y, r, col, w, dash) { if (!(r > 0)) return; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
  function glowDisc(ctx, x, y, r, col, a) {
    if (!(r > 0.2) || !(a > 0)) return;
    var g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
    g.addColorStop(0, rgba(col, 0.55 * a)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, TAU); ctx.fill();
    disc(ctx, x, y, r, rgba(col, Math.min(1, 0.35 + 0.65 * a)));
  }
  function arrow(ctx, x0, y0, x1, y1, col, w, head) {
    var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
    if (L < 0.5) return;
    var ux = dx / L, uy = dy / L, h = Math.min(head, L * 0.6), hw = Math.max(h * 0.5, w * 1.1), bx = x1 - ux * h, by = y1 - uy * h;
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(bx + ux * 0.6, by + uy * 0.6); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(bx - uy * hw, by + ux * hw); ctx.lineTo(bx + uy * hw, by - ux * hw); ctx.closePath(); ctx.fill();
  }
  function poly(ctx, xs, ys, col, w, dash) {
    if (xs.length < 2) return;
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.setLineDash(dash || []);
    ctx.beginPath(); ctx.moveTo(xs[0], ys[0]); for (var i = 1; i < xs.length; i++) ctx.lineTo(xs[i], ys[i]); ctx.stroke(); ctx.setLineDash([]);
  }
  function Box(cv, l, r, t, b) { this.cv = cv; this.x0 = l; this.x1 = cv.w - r; this.y0 = t; this.y1 = cv.h - b; }
  Box.prototype.X = function (u) { return this.x0 + (this.x1 - this.x0) * u; };
  Box.prototype.Y = function (v) { return this.y1 - (this.y1 - this.y0) * v; };
  Box.prototype.frame = function (xticks, yticks, xlab, ylab) {
    var ctx = this.cv.ctx, self = this;
    ctx.fillStyle = '#191b1f'; ctx.fillRect(this.x0, this.y0, this.x1 - this.x0, this.y1 - this.y0);
    yticks.forEach(function (t) { var y = self.Y(t[0]); line(ctx, self.x0, y, self.x1, y, C.grid, 1); text(ctx, t[1], self.x0 - 5, y, 11, C.tick, 600, 'right'); });
    xticks.forEach(function (t, k) { var x = self.X(t[0]); line(ctx, x, self.y1, x, self.y1 + 4, C.tick, 1); text(ctx, t[1], x, self.y1 + 6, 11, C.tick, 600, 'center', 'top'); });
    line(ctx, this.x0, this.y1, this.x1, this.y1, C.frame, 1.2); line(ctx, this.x0, this.y0, this.x0, this.y1, C.frame, 1.2);
    if (xlab) text(ctx, xlab, (this.x0 + this.x1) / 2, this.cv.h - 3, 11.5, C.sub, 600, 'center', 'bottom');
    if (ylab) { ctx.save(); ctx.translate(11, (this.y0 + this.y1) / 2); ctx.rotate(-PI / 2); text(ctx, ylab, 0, 0, 11.5, C.sub, 600, 'center'); ctx.restore(); }
  };
  function ticksTo(maxv, n, f) { var out = []; for (var i = 0; i <= n; i++) out.push([i / n, f(maxv * i / n)]); return out; }
  function decFor(Ym, n) { return Math.max(0, Math.ceil(-Math.log10(Ym / n) - 1e-9)); }
  function niceMax(v) { var e = Math.pow(10, Math.floor(Math.log10(v))), m = v / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * e; }

  /* ---------- the sphere (the video's 3D style: a shaded floor at the equator, drop lines) ---------- */
  var AZ = -145 * PI / 180, EL = 16 * PI / 180;   // seen from the side where the flat band's ring (at n_x = −t/|d|) is in front
  function Sph(cx, cy, R) { this.cx = cx; this.cy = cy; this.R = R; }
  Sph.prototype.p = function (v) {               // v = [x, y, z] on or in the unit sphere -> [sx, sy, front]
    var x = v[0], y = v[1], z = v[2];
    var sx = -x * Math.sin(AZ) + y * Math.cos(AZ), dep = x * Math.cos(AZ) + y * Math.sin(AZ);
    return [this.cx + this.R * sx, this.cy - this.R * (z * Math.cos(EL) - dep * Math.sin(EL)), dep * Math.cos(EL) + z * Math.sin(EL)];
  };
  Sph.prototype.body = function (ctx) {
    var g = ctx.createRadialGradient(this.cx - this.R * 0.35, this.cy - this.R * 0.4, this.R * 0.1, this.cx, this.cy, this.R);
    g.addColorStop(0, '#2a2f37'); g.addColorStop(1, C.sphere);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(this.cx, this.cy, this.R, 0, TAU); ctx.fill();
    ring(ctx, this.cx, this.cy, this.R, C.rim, 1.4);
    // the equator's plane, faintly shaded
    var pts = [], i;
    for (i = 0; i <= 72; i++) { var a = TAU * i / 72; pts.push(this.p([Math.cos(a), Math.sin(a), 0])); }
    ctx.fillStyle = 'rgba(157,204,255,0.05)'; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.fill();
    this.curve(ctx, function (a) { return [Math.cos(a), Math.sin(a), 0]; }, '#4a515c', 1);
    var top = this.p([0, 0, 1]), bot = this.p([0, 0, -1]);
    line(ctx, top[0], top[1], bot[0], bot[1], '#3a4049', 1, [3, 4]);
    disc(ctx, top[0], top[1], 3, C.tick); disc(ctx, bot[0], bot[1], 3, C.tick);
    text(ctx, 'all on a', top[0], top[1] - 9, 11, C.tick, 600, 'center', 'bottom');
    text(ctx, 'all on b', bot[0], bot[1] + 9, 11, C.tick, 600, 'center', 'top');
  };
  // a curve f(a), a in [0, 2π]: solid in front, dashed behind
  Sph.prototype.curve = function (ctx, f, col, w, n) {
    n = n || 96;
    var prev = null;
    for (var i = 0; i <= n; i++) {
      var q = this.p(f(TAU * i / n));
      if (prev) line(ctx, prev[0], prev[1], q[0], q[1], (prev[2] + q[2]) / 2 >= 0 ? col : rgba(col.length === 7 ? col : '#ffffff', 0.35), w, (prev[2] + q[2]) / 2 >= 0 ? [] : [3, 3]);
      prev = q;
    }
  };
  Sph.prototype.vec = function (ctx, v, col, w) {
    var o = this.p([0, 0, 0]), q = this.p(v), f = this.p([v[0], v[1], 0]);
    line(ctx, o[0], o[1], f[0], f[1], rgba(col, 0.45), 1.2);                       // its shadow on the equator's plane
    line(ctx, q[0], q[1], f[0], f[1], rgba(col, 0.45), 1, [2, 3]);                  // the drop line
    disc(ctx, f[0], f[1], 2, rgba(col, 0.6));
    arrow(ctx, o[0], o[1], q[0], q[1], col, w, 10);
  };
  function ringFn(Pm) {         // the flat band's shape as k runs: n(k) = −d̂
    var D = FB.dlen(Pm);
    return function (k) { var d = FB.dvec(k, Pm); return [-d[0] / D, -d[1] / D, -d[2] / D]; };
  }

  /* ---------- the ladder (cells, orbitals a above and b below, the hops) ---------- */
  function ladderGeom(cv, ncell, top, bottom, padx) {
    padx = padx === undefined ? 22 : padx;
    var cw = (cv.w - 2 * padx) / ncell;
    return { n: ncell, cw: cw, x: function (j) { return padx + cw * (j + 0.5); }, ya: top, yb: bottom };
  }
  function drawHops(ctx, G, model, alpha, wscale) {
    var hm = Math.max(Math.abs(S.t), Math.abs(S.tp), 0.05), a = alpha === undefined ? 1 : alpha, ws = wscale || 1;
    function wOf(v) { return 0.6 + 3.2 * ws * Math.abs(v) / hm; }
    for (var j = 0; j < G.n; j++) {
      var x = G.x(j), xn = G.x(j + 1);
      if (model === 'dimer') {
        if (j < G.n - 1) line(ctx, x, G.ya, xn, G.yb, rgba(C.violet, 0.8 * a), 2.2);
        continue;
      }
      if (Math.abs(S.t) > 1e-6) line(ctx, x, G.ya, x, G.yb, rgba(C.tcol, 0.9 * a), wOf(S.t));
      if (j < G.n - 1 && Math.abs(S.tp) > 1e-6) {
        var w = wOf(S.tp);
        line(ctx, x, G.ya, xn, G.ya, rgba(C.tpcol, 0.85 * a), w, [5, 4]);          // a to a: −t'
        line(ctx, x, G.yb, xn, G.yb, rgba(C.tpcol, 0.85 * a), w);                  // b to b: +t'
        line(ctx, x, G.ya, xn, G.yb, rgba(C.tpcol, 0.55 * a), w * 0.8, [5, 4]);    // a to the next b: −t'
        line(ctx, x, G.yb, xn, G.ya, rgba(C.tpcol, 0.55 * a), w * 0.8);            // b to the next a: +t'
      }
    }
  }
  function drawOrbitals(ctx, G, r, col) {
    for (var j = 0; j < G.n; j++) {
      var x = G.x(j);
      disc(ctx, x, G.ya, r, C.bg); ring(ctx, x, G.ya, r, col || C.rim, 1.3);
      disc(ctx, x, G.yb, r, C.bg); ring(ctx, x, G.yb, r, col || C.rim, 1.3);
    }
  }

  /* ======================================================================
     derived numbers, cached on (t, t', U)
     ====================================================================== */
  var cache = { key: '' };
  function derived() {
    var key = S.t + ',' + S.tp + ',' + S.U;
    if (cache.key === key) return cache;
    var Pm = P(), D = FB.dlen(Pm), g = FB.metric(Pm);
    cache = { key: key, D: D, g: g, gap: 2 * D, band: null, inv: null, massPts: null, slide: null, flat: undefined };
    return cache;
  }
  // The pair problem has two bound branches: the pair that moves, and a second one whose energy is the same at every K
  // (it sits near −Ug). flatE finds that second one, so the moving branch can be followed where the two cross.
  function flatE() {
    var c = derived();
    if (c.flat !== undefined) return c.flat;
    var a = FB.pairEnergies(P(), PI / 3, 96), b = FB.pairEnergies(P(), 2 * PI / 3, 96), f = null;
    a.forEach(function (x) { b.forEach(function (y) { if (Math.abs(x - y) < 1e-7 * Math.max(1, Math.abs(x))) f = x; }); });
    c.flat = f;
    return f;
  }
  function splitRoots(e) {           // -> [moving, flat] (either may be undefined)
    var f = flatE(), mv, fl;
    e.forEach(function (x) { if (f !== null && Math.abs(x - f) < 1e-6 * Math.max(1, Math.abs(f)) && fl === undefined) fl = x; else if (mv === undefined) mv = x; });
    if (mv === undefined && fl !== undefined && e.length === 1 && derived().g < 1e-9) mv = fl;     // no metric: the two branches are one
    return [mv, fl];
  }
  function movingE(K) { return splitRoots(FB.pairEnergies(P(), K, 96))[0]; }
  function pairBandCurve() {
    var c = derived();
    if (c.band) return c.band;
    var Ks = [], E1 = [], E2 = [], Pm = P();
    for (var i = 0; i <= 120; i++) { var K = -PI + TAU * i / 120, e = splitRoots(FB.pairEnergies(Pm, K, 96)); Ks.push(K); E1.push(e[0]); E2.push(e[1]); }
    c.band = { K: Ks, E1: E1, E2: E2 };
    return c.band;
  }
  function invMass() { var c = derived(); if (c.inv === null) c.inv = FB.pairInvMass(P(), 96); return c.inv; }
  function massPoints() {
    var c = derived();
    if (c.massPts) return c.massPts;
    var D = c.D, out = [];
    for (var i = 0; i <= 10; i++) {
      var g = 0.25 * i / 10, Pm = { t: D * Math.sqrt(Math.max(0, 1 - 4 * g)), tp: D * Math.sqrt(g), U: S.U, model: 'chain' };
      out.push([g, FB.pairInvMass(Pm, 96) / S.U]);
    }
    c.massPts = out;
    return out;
  }
  function slideCurves() {
    var c = derived();
    if (c.slide) return c.slide;
    var ch = [], dm = [], Pc = P(), Pd = { t: S.t, tp: S.tp, U: S.U, model: 'dimer' };
    // FB.metricShift(P, s) multiplies u_b by e^{iks}: orbital b placed at −s cells from a (H(k) = Σ_R H_R e^{ikR}). So pass −(b's place).
    for (var i = 0; i <= 40; i++) { var d = -1 + 2 * i / 40; ch.push(FB.metricShift(Pc, -d, 240)); dm.push(FB.metricShift(Pd, -d, 240)); }
    c.slide = { ch: ch, dm: dm };
    return c.slide;
  }

  /* ======================================================================
     1 · the chain
     ====================================================================== */
  var t1 = 0;
  // the route families from orbital a of cell 2 (0-based, 5 cells): [label, sum label, routes: [[cell, orb] x3, product label]]
  function routeFamilies() {
    return [
      { name: 'ending at a, two cells on', sum: '(+t′²) + (−t′²) = 0, they cancel',
        routes: [[[2, 0], [3, 0], [4, 0], '(−t′)(−t′) = +t′²'], [[2, 0], [3, 1], [4, 0], '(−t′)(+t′) = −t′²']] },
      { name: 'ending at a, one cell on', sum: '(+tt′) + (−tt′) = 0, they cancel',
        routes: [[[2, 0], [2, 1], [3, 0], '(t)(+t′) = +tt′'], [[2, 0], [3, 1], [3, 0], '(−t′)(t) = −tt′']] },
      { name: 'ending at b, in its own cell', sum: '−t′² − t′² + t′² + t′² = 0, they cancel',
        routes: [[[2, 0], [3, 0], [2, 1], '(−t′)(+t′)'], [[2, 0], [3, 1], [2, 1], '(−t′)(+t′)'], [[2, 0], [1, 0], [2, 1], '(−t′)(−t′)'], [[2, 0], [1, 1], [2, 1], '(+t′)(+t′)']] },
      { name: 'ending back where they started', sum: 't² + 4t′² = |d|², every time',
        routes: [[[2, 0], [2, 1], [2, 0], '(t)(t) = t²'], [[2, 0], [3, 0], [2, 0], 't′²'], [[2, 0], [3, 1], [2, 0], 't′²'], [[2, 0], [1, 0], [2, 0], 't′²'], [[2, 0], [1, 1], [2, 0], 't′²']] }
    ];
  }
  var FAM_T = 5.2;
  function drawChain() {
    var cv = CV.chain; if (!cv.fit()) return;
    var ctx = cv.ctx, G = ladderGeom(cv, 5, cv.h * 0.30, cv.h * 0.62, 20), fams = routeFamilies();
    drawHops(ctx, G, 'chain', 1);
    drawOrbitals(ctx, G, 8);
    for (var j = 0; j < 5; j++) { text(ctx, 'a', G.x(j), G.ya, 10.5, C.tick, 700, 'center'); text(ctx, 'b', G.x(j), G.yb, 10.5, C.tick, 700, 'center'); }
    text(ctx, 't', G.x(0) - 9, (G.ya + G.yb) / 2, 13, C.tcol, 700, 'right');
    text(ctx, '−t′', (G.x(0) + G.x(1)) / 2, G.ya - 12, 12, C.tpcol, 700, 'center');
    text(ctx, '+t′', (G.x(0) + G.x(1)) / 2, G.yb + 13, 12, C.tpcol, 700, 'center');
    // the route animation
    var tt = reduceMotion ? FAM_T * 0.9 : t1 % (FAM_T * fams.length), fi = Math.floor(tt / FAM_T), fam = fams[fi], u = (tt - fi * FAM_T) / FAM_T;
    var nr = fam.routes.length, per = 0.78 / nr, D = FB.dlen(P());
    text(ctx, fam.name, cv.w / 2, 14, 12, C.sub, 700, 'center');
    var ylab = cv.h * 0.80;
    for (var r = 0; r < nr; r++) {
      var ru = (u - r * per) / per;
      if (ru < 0) break;
      var R = fam.routes[r], pts = R.slice(0, 3).map(function (q) { return [G.x(q[0]), q[1] ? G.yb : G.ya]; });
      var done = clamp(ru, 0, 1), col = rgba(C.amber, r === Math.min(nr - 1, Math.floor(u / per)) ? 0.95 : 0.45);
      // the path so far
      var seg = done * 2, p0 = pts[0], p1 = pts[1], p2 = pts[2];
      var xa = p0[0] + (p1[0] - p0[0]) * clamp(seg, 0, 1), ya = p0[1] + (p1[1] - p0[1]) * clamp(seg, 0, 1);
      ctx.lineCap = 'round';
      if (p0[0] === p1[0] && p0[1] === p1[1]) {} else line(ctx, p0[0], p0[1] - 2 + r * 1.2, xa, ya - 2 + r * 1.2, col, 2.4);
      if (seg > 1) { var xb = p1[0] + (p2[0] - p1[0]) * clamp(seg - 1, 0, 1), yb = p1[1] + (p2[1] - p1[1]) * clamp(seg - 1, 0, 1); line(ctx, p1[0], p1[1] + 2 - r * 1.2, xb, yb + 2 - r * 1.2, col, 2.4); xa = xb; ya = yb; }
      if (ru < 1) glowDisc(ctx, xa, ya, 5, C.amber, 1);
      if (ru >= 0.5) {
        var lx = nr > 2 ? cv.w * (0.1 + 0.8 * r / (nr - 1)) : cv.w * (0.3 + 0.4 * r);
        htext(ctx, R[3], lx, ylab + (nr > 2 ? (r % 2) * 14 : 0), 11.5, C.amber, 700, 'center');
      }
    }
    var s0 = G.x(2);
    ring(ctx, s0, G.ya, 12, rgba(C.white, 0.8), 1.6);
    if (u > 0.82) {
      var a = ease((u - 0.82) / 0.08);
      htext(ctx, 'sum: ' + fam.sum, cv.w / 2, cv.h - 12, 12.5, rgba(fi === 3 ? C.white : C.teal, a), 800, 'center');
    }
    var note = 'Hops drawn as thick as they are strong. Routes of two hops from the ringed orbital, <span class="amb">' + fam.name + '</span>. ';
    note += fi === 3 ? 'The routes back home add up to <b>t² + 4t′² = ' + fmt(D * D, 2) + '</b>, the same from every orbital: h² = |d|².' : 'They meet with opposite signs and cancel: after two hops the electron is never anywhere new (the other destinations cancel the same way).';
    $('chain-note').innerHTML = note;
  }
  function kCursor() { return reduceMotion ? 0.7 : -PI + ((t1 / 7) % 1) * TAU; }
  function drawBands() {
    var cv = CV.bands; if (!cv.fit()) return;
    var ctx = cv.ctx, D = FB.dlen(P()), Ym = Math.max(0.5, niceMax(D * 1.25));
    var B = new Box(cv, 40, 12, 16, 30);
    B.frame([[0, '−π'], [0.5, '0'], [1, 'π']], [[0, fmt(-Ym, 1)], [0.5, '0'], [1, fmt(Ym, 1)]], 'momentum k', 'energy (ε)');
    function Y(E) { return B.Y((E + Ym) / (2 * Ym)); }
    line(ctx, B.x0, Y(D), B.x1, Y(D), C.dim, 2.6); line(ctx, B.x0, Y(-D), B.x1, Y(-D), C.white, 2.6);
    htext(ctx, '+|d|', B.x1 - 4, Y(D) - 9, 11.5, C.tick, 700, 'right'); htext(ctx, '−|d|: the flat band', B.x1 - 4, Y(-D) + 11, 11.5, C.white, 700, 'right');
    var k = kCursor(), x = B.X((k + PI) / TAU);
    line(ctx, x, B.y0, x, B.y1, rgba(C.amber, 0.55), 1.2, [3, 3]);
    glowDisc(ctx, x, Y(-D), 4.5, C.amber, 1);
    var xg = B.X(0.12);
    if (D > 0.05) { arrow(ctx, xg, Y(0), xg, Y(D) + 3, C.sub, 1.3, 7); arrow(ctx, xg, Y(0), xg, Y(-D) - 3, C.sub, 1.3, 7); htext(ctx, 'gap 2|d| = ' + fmt(2 * D, 2), xg + 8, Y(0), 11.5, C.sub, 700); }
    $('bands-note').innerHTML = '<b>|d| = √(t² + 4t′²) = ' + fmt(D, 3) + '</b>, with no k in it: both bands are flat for any hops. Changing a hop moves the bands apart or together, never bends them. Momentum only turns d.';
  }
  function drawSphere(cvid, two) {
    var cv = CV[cvid]; if (!cv.fit()) return null;
    var ctx = cv.ctx, Pm = P(), D = FB.dlen(Pm), g = FB.metric(Pm), f = ringFn(Pm);
    var R = Math.min(cv.w * 0.36, cv.h * 0.36), sp = new Sph(cv.w * (two ? 0.42 : 0.5), cv.h * 0.5, R);
    sp.body(ctx);
    sp.curve(ctx, f, C.white, 1.8);
    return { sp: sp, f: f, ctx: ctx, cv: cv, g: g, D: D, r: 2 * S.tp / D };
  }
  function drawShape() {
    var o = drawSphere('sphere', false); if (!o) return;
    var k = kCursor(), v = o.f(k);
    o.sp.vec(o.ctx, v, C.white, 2.4);
    var q = o.sp.p(v); glowDisc(o.ctx, q[0], q[1], 4, C.amber, 1);
    var great = S.t < 0.005 && S.tp > 0;
    htext(o.ctx, 'g = r²/4 = ' + fmt(o.g, 3), 8, 14, 12.5, C.white, 800);
    htext(o.ctx, 'ring radius r = ' + fmt(o.r, 2), 8, 30, 11.5, C.sub, 600);
    if (great) htext(o.ctx, 'a great circle: winds once round', o.cv.w / 2, o.cv.h - 10, 12, C.amber, 800, 'center');
    else if (S.tp < 0.005) htext(o.ctx, 'no hop to the next cell: the shape never changes', o.cv.w / 2, o.cv.h - 10, 11.5, C.amber, 700, 'center');
    $('sphere-note').innerHTML = great ? 'With no hop inside the cell the ring is a great circle: the arrow winds once all the way round, and <b>g = ¼</b>, the least a shape that winds once round a great circle can have.'
      : 'The arrow points against d. As k runs once through the zone it circles a ring of radius <b>r = 2t′/|d| = ' + fmt(o.r, 2) + '</b>; the metric is <b>g = t′²/(t² + 4t′²) = ' + fmt(o.g, 3) + '</b>, the same at every k.';
  }

  /* ======================================================================
     2 · one electron
     ====================================================================== */
  var one = { tau: 0, run: true, single: null, key: '', hist: [] };
  function oneReset() { one.tau = 0; one.hist = []; one.key = ''; }
  function oneSetup() {
    var key = S.t + ',' + S.tp;
    if (one.key !== key) { one.single = new FB.Single(P(), NONE, 2 * Math.floor(NONE / 2)); one.key = key; one.tau = 0; one.hist = []; }
  }
  function oneSpread(pr) { var j0 = Math.floor(NONE / 2), s = 0; for (var i = 0; i < pr.length; i++) { var x = (i >> 1) - j0; s += pr[i] * x * x; } return Math.sqrt(s); }
  function drawOne() {
    oneSetup();
    var cv = CV.one; if (!cv.fit()) return;
    var ctx = cv.ctx, pr = one.single.prob(one.tau), j0 = Math.floor(NONE / 2), ncell = 11, G = ladderGeom(cv, ncell, cv.h * 0.32, cv.h * 0.68, 14);
    drawHops(ctx, G, 'chain', 0.35, 0.7);
    drawOrbitals(ctx, G, 7);
    var rmax = Math.min(G.cw * 0.42, cv.h * 0.15);
    for (var j = 0; j < ncell; j++) {
      var cj = j0 - 5 + j;
      for (var al = 0; al < 2; al++) { var p = pr[2 * cj + al]; glowDisc(ctx, G.x(j), al ? G.yb : G.ya, rmax * Math.sqrt(p), C.white, Math.sqrt(p)); }
    }
    text(ctx, 'τ = ' + fmt(one.tau, 2) + ' ħ/ε', 8, 12, 11.5, C.sub, 700);
    var sp = oneSpread(pr), D = FB.dlen(P());
    $('one-note').innerHTML = 'Its probability swings between its first orbital and the orbitals one hop away, and comes back every <b>π/|d| = ' + fmt(PI / D, 2) + '</b> time units. Spread now: <b>' + fmt(sp, 2) + ' cells</b>.';
    $('badge2').innerHTML = '<span>largest spread</span> <b>' + fmt(2 * S.tp / D, 2) + ' cells</b> <span>· period</span> <b>' + fmt(PI / D, 2) + '</b>';
  }
  function drawOneSpread() {
    var cv = CV.onespread; if (!cv.fit()) return;
    var ctx = cv.ctx, D = FB.dlen(P()), Tw = Math.max(8, Math.min(40, 2 * Math.ceil(3 * PI / Math.max(D, 0.05)))), Ym = 3;
    var B = new Box(cv, 34, 12, 12, 30);
    B.frame(ticksTo(Tw, 4, function (v) { return fmt(v, v % 1 ? 1 : 0); }), ticksTo(Ym, 3, function (v) { return fmt(v, 0); }), 'time τ (ħ/ε)', 'spread (cells)');
    var tw = one.tau % Tw, xs = [], ys = [], xo = [], yo = [], i;
    // the flat band: exact, from the closed form
    for (i = 0; i <= 240; i++) { var tt = Tw * i / 240; if (tt > tw && !reduceMotion) break; var pr = one.single.prob(tt + (one.tau - tw)); xs.push(B.X(tt / Tw)); ys.push(B.Y(Math.min(1, oneSpread(pr) / Ym))); }
    for (i = 0; i <= 60; i++) { var t2 = Tw * i / 60, s2 = Math.SQRT2 * S.tp * t2; xo.push(B.X(t2 / Tw)); yo.push(B.Y(Math.min(1, s2 / Ym))); if (s2 > Ym) break; }
    poly(ctx, xo, yo, C.dim, 2, [6, 4]);
    htext(ctx, 'an ordinary band, hop t′', B.X(0.55), B.Y(Math.min(0.95, Math.SQRT2 * S.tp * Tw * 0.55 / Ym)) - 10, 11, C.tick, 700, 'center');
    poly(ctx, xs, ys, C.white, 2.4);
    var ymax = B.Y(2 * S.tp / D / Ym); line(ctx, B.x0, ymax, B.x1, ymax, rgba(C.amber, 0.6), 1, [3, 3]);
    htext(ctx, 'never more than ' + fmt(2 * S.tp / D, 2), B.x1 - 4, ymax - 9, 11, C.amber, 700, 'right');
    $('onespread-note').innerHTML = 'In the flat band the spread swings between 0 and <b>2t′/|d| = ' + fmt(2 * S.tp / D, 2) + '</b> cells, forever. An electron in an ordinary band with a hop t′ moves at a speed, and its spread grows as <b>√2·t′τ</b>.';
  }

  /* ======================================================================
     3 · a pair's mass
     ====================================================================== */
  function drawOverlap() {
    var o = drawSphere('overlap', true); if (!o) return;
    var k = reduceMotion ? 0.5 : ((t1 / 6) % 1) * TAU, K = S.K;
    var v1 = o.f(k + K / 2), v2 = o.f(k - K / 2);
    o.sp.vec(o.ctx, v2, C.tpcol, 2);
    o.sp.vec(o.ctx, v1, C.white, 2.4);
    var dot = v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2], ov = (1 + dot) / 2, avg = 1 - 2 * o.g * (1 - Math.cos(K));
    // the overlap meter
    var ctx = o.ctx, mx = o.cv.w - 34, my0 = o.cv.h * 0.18, my1 = o.cv.h * 0.82;
    ctx.fillStyle = '#262a31'; ctx.fillRect(mx - 7, my0, 14, my1 - my0);
    var yv = my1 - (my1 - my0) * clamp(ov, 0, 1);
    ctx.fillStyle = rgba(C.teal, 0.85); ctx.fillRect(mx - 7, yv, 14, my1 - yv);
    ctx.fillStyle = rgba(C.coral, 0.6); ctx.fillRect(mx - 7, my0, 14, yv - my0);
    text(ctx, 'overlap²', mx, my0 - 14, 11, C.sub, 700, 'center'); text(ctx, fmt(ov, 2), mx, my1 + 12, 12, C.white, 800, 'center');
    text(ctx, '1', mx + 11, my0, 10.5, C.tick, 600, 'left'); text(ctx, '0', mx + 11, my1, 10.5, C.tick, 600, 'left');
    htext(ctx, 'K = ' + piFrac(K), 8, 14, 12.5, C.white, 800);
    $('overlap-note').innerHTML = 'The shape at <b>k + K/2</b> (white) and its partner\'s at <b>k − K/2</b> (blue): two points a momentum K apart on the ring. Their squared overlap, |⟨u|u′⟩|², is <b>1 − 2g(1 − cos K) = ' + fmt(avg, 3) + '</b> at every k (the angle between them is fixed); the gap below one (coral) is the binding the pair gives up to move.';
  }
  function drawPband() {
    var cv = CV.pband; if (!cv.fit()) return;
    var ctx = cv.ctx, b = pairBandCurve(), U = S.U, g = FB.metric(P()), i;
    var lo = -0.55, hi = 0.05;
    for (i = 0; i < b.K.length; i++) if (b.E1[i] !== undefined) lo = Math.min(lo, b.E1[i] / U - 0.04);
    lo = Math.floor(lo * 20) / 20;
    var B = new Box(cv, 46, 12, 14, 30);
    var yt = []; for (var v = Math.ceil(lo * 10) / 10; v <= 0.001; v += 0.1) yt.push([(v - lo) / (hi - lo), fmt(v, 1)]);
    B.frame([[0, '−π'], [0.25, '−π/2'], [0.5, '0'], [0.75, 'π/2'], [1, 'π']], yt, "the pair's momentum K", 'energy / U');
    function X(K) { return B.X((K + PI) / TAU); } function Y(E) { return B.Y((E - lo) / (hi - lo)); }
    var xs = [], ys = [];
    for (i = 0; i <= 120; i++) { var K = -PI + TAU * i / 120; xs.push(X(K)); ys.push(Y(-0.5 + g * (1 - Math.cos(K)))); }
    poly(ctx, xs, ys, C.amber, 2, [6, 4]);
    for (i = 0; i < b.K.length; i += 2) {
      if (b.E2[i] !== undefined) disc(ctx, X(b.K[i]), Y(b.E2[i] / U), 2.2, rgba(C.teal, 0.45));
      if (b.E1[i] !== undefined) disc(ctx, X(b.K[i]), Y(b.E1[i] / U), 2.8, C.teal);
    }
    line(ctx, B.x0, Y(0), B.x1, Y(0), rgba(C.white, 0.35), 1, [2, 3]);
    htext(ctx, 'two electrons, unbound', B.x1 - 4, Y(0) - 8, 10.5, C.tick, 600, 'right');
    var xK = X(S.K); line(ctx, xK, B.y0, xK, B.y1, rgba(C.amber, 0.6), 1.2, [3, 3]);
    var eK = movingE(S.K);
    if (eK !== undefined) glowDisc(ctx, xK, Y(eK / U), 5, C.amber, 1);
    var inv = invMass();
    $('pband-note').innerHTML = 'Teal: the bound pair, exact with both bands kept (the paler branch is a second pair that does not move). Amber dashed: −½ + g(1 − cos K). The curvature at K = 0 gives <b>ħ²/m<sub>pair</sub> = ' + fmt(inv, 4) + '</b>; the formula says <b>Ug = ' + fmt(U * g, 4) + '</b>.';
    $('badge3').innerHTML = '<span>g</span> <b>' + fmt(g, 3) + '</b> <span>· U/gap</span> <b>' + fmt(U / (2 * FB.dlen(P())), 2) + '</b> <span>· ħ²/m<sub>pair</sub></span> <b>' + fmt(inv, 4) + '</b> <span>vs Ug</span> <b>' + fmt(U * g, 4) + '</b>';
  }
  function drawMass() {
    var cv = CV.mass; if (!cv.fit()) return;
    var ctx = cv.ctx, pts = massPoints(), g = FB.metric(P()), inv = invMass();
    var B = new Box(cv, 44, 12, 14, 30), Ym = 0.3;
    B.frame([[0, '0'], [0.4, '0.1'], [0.8, '0.2'], [1, '¼']], ticksTo(Ym, 3, function (v) { return fmt(v, 1); }), 'the metric g', 'pair’s ħ²/m ÷ U');
    function X(x) { return B.X(x / 0.25); } function Y(y) { return B.Y(y / Ym); }
    line(ctx, X(0), Y(0), X(0.25), Y(0.25), C.amber, 2, [6, 4]);
    htext(ctx, 'dashed: Ug, the formula', X(0.01), Y(0.27), 11, C.amber, 700, 'left');
    for (var i = 0; i < pts.length; i++) if (isFinite(pts[i][1])) disc(ctx, X(pts[i][0]), Y(pts[i][1]), 3.4, C.teal);
    if (isFinite(inv)) { ring(ctx, X(g), Y(inv / S.U), 7, C.white, 1.6); }
    htext(ctx, 'exact, at this gap and U', X(0.25) - 2, Y(0.03), 11, C.teal, 700, 'right');
    $('mass-note').innerHTML = 'At a fixed gap and U, the pair\'s inverse mass rises in step with the metric: no metric, no motion. The exact points dip below the line as U grows towards the gap, where the electrons borrow from the upper band. Ring: your chain.';
  }

  /* ======================================================================
     4 · the walk
     ====================================================================== */
  function Walk(model) { this.model = model; this.reset(); }
  Walk.prototype.reset = function () {
    var j0 = Math.floor(NRING / 2);
    this.pair = new FB.Pair({ t: S.t, tp: S.tp, U: S.U, model: this.model }, NRING, 2 * j0, 2 * j0);
    this.single = new FB.Single({ t: S.t, tp: S.tp, model: this.model }, NRING, 2 * j0);
    this.obs = this.pair.observe(); this.hist = [[0, 0, 0, 0]]; this.key = S.t + ',' + S.tp + ',' + S.U;
  };
  Walk.prototype.advance = function (dt) {
    if (this.pair.time >= TMAX) return false;
    dt = Math.min(dt, TMAX - this.pair.time);
    // sample at least six times per breath (π/|d|), so the breath-averaged curves don't alias at fast playback
    var T = PI / Math.max(FB.dlen({ t: S.t, tp: S.tp }), 0.05), n = Math.max(1, Math.ceil(dt / (T / 6))), j0 = Math.floor(NRING / 2);
    for (var k = 0; k < n; k++) {
      this.pair.step(dt / n); this.obs = this.pair.observe();
      var pr = this.single.prob(this.pair.time), s = 0;
      for (var i = 0; i < pr.length; i++) { var x = (i >> 1) - j0; s += pr[i] * x * x; }
      this.hist.push([this.pair.time, this.obs.xc, this.obs.dx, Math.sqrt(s)]);
    }
    return true;
  };
  var W4 = null, run4 = false, W6c = null, W6d = null, run6 = false;
  function ensureW4() { var key = S.t + ',' + S.tp + ',' + S.U; if (!W4 || W4.key !== key) { W4 = new Walk('chain'); run4 = false; setRun('run4', false); } }
  function ensureW6() { var key = S.t + ',' + S.tp + ',' + S.U; if (!W6c || W6c.key !== key) { W6c = new Walk('chain'); W6d = new Walk('dimer'); run6 = false; setRun('run6', false); } }
  function setRun(id, on) { var b = $(id); if (!b) return; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.textContent = on ? '❚❚ Pause' : (id === 'run2' ? '▶ Play' : '▶ Let them go'); }
  function drawCells(ctx, x0, x1, y, h, vals, col, label, vmax) {
    var n = vals.length, cw = (x1 - x0) / n;
    for (var j = 0; j < n; j++) {
      var x = x0 + j * cw;
      ctx.strokeStyle = '#3a3f47'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y - h, cw - 1, h);
      var v = clamp(vals[j] / vmax, 0, 1);
      if (v > 0.002) { ctx.fillStyle = rgba(col, 0.25 + 0.75 * Math.sqrt(v)); ctx.fillRect(x + 1.5, y - h * v, cw - 3, h * v); }
    }
    text(ctx, label, x0, y - h - 9, 11.5, col, 700, 'left');
  }
  function perCell(rho) { var n = rho.length / 2, out = new Float64Array(n); for (var j = 0; j < n; j++) out[j] = rho[2 * j] + rho[2 * j + 1]; return out; }
  function drawWalk() {
    ensureW4();
    var cv = CV.walk; if (!cv.fit()) return;
    var ctx = cv.ctx, o = W4.obs, lone = perCell(W4.single.prob(W4.pair.time)), pairc = perCell(o.rho1), h = cv.h * 0.28;
    drawCells(ctx, 10, cv.w - 10, cv.h * 0.40, h, lone, C.white, 'a lone electron', 1);
    drawCells(ctx, 10, cv.w - 10, cv.h * 0.86, h, pairc, C.teal, 'the pair (where each electron is)', Math.max(0.25, Math.max.apply(null, Array.prototype.slice.call(pairc))));
    text(ctx, 'τ = ' + fmt(W4.pair.time, 0), cv.w - 10, 12, 11.5, C.sub, 700, 'right');
    var g = FB.metric(P());
    $('walk-note').innerHTML = g < 1e-6 ? 'No hop to the next cell, so no metric: the pair is bound but stays in its cell, just like the lone electron.'
      : 'The lone electron stays within about a cell. The pair spreads along the ring; the two electrons stay together (right now they are in the same cell with chance <b>' + fmt(100 * o.same, 0) + '%</b>; it breathes).';
    $('badge4').innerHTML = '<span>τ</span> <b>' + fmt(W4.pair.time, 0) + '</b> <span>· the pair\'s centre</span> <b>' + fmt(o.xc, 2) + ' cells</b> <span>· apart</span> <b>' + fmt(o.dx, 2) + '</b>';
  }
  function drawJoint() {
    ensureW4();
    var cv = CV.joint; if (!cv.fit()) return;
    var ctx = cv.ctx, Pc = W4.obs.Pc, N = NRING, size = Math.min(cv.w - 46, cv.h - 36), x0 = (cv.w - size) / 2 + 12, y0 = 8, c = size / N, mx = 0, i, j;
    for (i = 0; i < Pc.length; i++) mx = Math.max(mx, Pc[i]);
    ctx.fillStyle = '#191b1f'; ctx.fillRect(x0, y0, size, size);
    for (i = 0; i < N; i++) for (j = 0; j < N; j++) {
      var v = Pc[i * N + j] / mx;
      if (v > 0.003) { ctx.fillStyle = rgba(C.teal, Math.min(1, 0.15 + Math.sqrt(v))); ctx.fillRect(x0 + j * c, y0 + (N - 1 - i) * c, c + 0.4, c + 0.4); }
    }
    line(ctx, x0, y0 + size, x0 + size, y0, rgba(C.white, 0.18), 1, [3, 3]);
    ctx.strokeStyle = C.frame; ctx.lineWidth = 1; ctx.strokeRect(x0, y0, size, size);
    text(ctx, "spin-down electron's cell", x0 + size / 2, y0 + size + 6, 11, C.sub, 600, 'center', 'top');
    ctx.save(); ctx.translate(x0 - 10, y0 + size / 2); ctx.rotate(-PI / 2); text(ctx, "spin-up electron's cell", 0, 0, 11, C.sub, 600, 'center'); ctx.restore();
    htext(ctx, 'together', x0 + size * 0.8, y0 + size * 0.14, 11, C.tick, 600, 'center');
    $('joint-note').innerHTML = 'Each square is the chance of finding the spin-up electron in one cell and the spin-down electron in another. The pair moves along the diagonal, where the two are together, and stays narrow across it: it moves as one.';
  }
  // the spreads breathe with the period π/|d| of a single electron; plot each averaged (in square) over one breath
  function smooth(h, col) {
    var T = PI / Math.max(FB.dlen(P()), 0.05), out = [], j0 = 0, acc = 0;
    for (var i = 0; i < h.length; i++) {
      acc += h[i][col] * h[i][col];
      while (h[i][0] - h[j0][0] > T) { acc -= h[j0][col] * h[j0][col]; j0++; }
      out.push([h[i][0], Math.sqrt(Math.max(0, acc / (i - j0 + 1)))]);
    }
    return out;
  }
  function spreadPlot(cv, series, Tm, Ym) {
    var B = new Box(cv, 34, 12, 12, 30);
    B.frame(ticksTo(Tm, 4, function (v) { return fmt(v, 0); }), ticksTo(Ym, 5, function (v) { return fmt(v, 0); }), 'time τ (ħ/ε)', 'spread (cells)');
    series.forEach(function (s) {
      var xs = [], ys = [];
      for (var i = 0; i < s.pts.length; i++) { xs.push(B.X(clamp(s.pts[i][0] / Tm, 0, 1))); ys.push(B.Y(clamp(s.pts[i][1] / Ym, 0, 1))); }
      poly(cv.ctx, xs, ys, s.col, s.w || 2.2, s.dash);
    });
    return B;
  }
  function drawSpread() {
    ensureW4();
    var cv = CV.spread; if (!cv.fit()) return;
    var h = W4.hist, J = S.U * FB.metric(P()) / 2, Tm = TMAX, Ym = 10;
    var form = []; for (var i = 0; i <= 60; i++) { var tt = Tm * i / 60, v = Math.SQRT2 * J * tt; form.push([tt, v]); if (v > Ym) break; }
    var B = spreadPlot(cv, [
      { pts: form, col: C.amber, dash: [6, 4], w: 1.8 },
      { pts: smooth(h, 3), col: C.white, w: 2 },
      { pts: smooth(h, 2), col: C.teal, dash: [5, 3], w: 1.8 },
      { pts: smooth(h, 1), col: C.teal, w: 2.6 }
    ], Tm, Ym);
    $('spread-note').innerHTML = 'Solid teal: the spread of the pair\'s centre; dashed: how far apart its two electrons are; white: the lone electron; each averaged over one breath, π/|d|. Amber: a pair that hops with <b>Ug/2 = ' + fmt(J, 4) + '</b>, spread √2·(Ug/2)·τ, until the ring of 31 cells runs out.';
  }

  /* ======================================================================
     5 · many pairs
     ====================================================================== */
  function dsNow() { return FB.stiffness(S.nu, invMass()); }
  function drawTwist() {
    var cv = CV.twist; if (!cv.fit()) return;
    var ctx = cv.ctx, n = 7, L = NRING, x0 = 10, x1 = cv.w - 10, R = Math.min((x1 - x0) / n * 0.44, cv.h * 0.17), y = cv.h * 0.36;
    var th0 = reduceMotion ? 0 : -t1 * 1.2, ds = dsNow();
    text(ctx, 'one end', x0, y - R - 14, 11, C.tick, 600, 'left'); text(ctx, 'the other end', x1, y - R - 14, 11, C.tick, 600, 'right');
    for (var j = 0; j < n; j++) {
      var x = x0 + (x1 - x0) * (j + 0.5) / n, th = th0 + S.ph * j / (n - 1);
      disc(ctx, x, y, R, '#22262c'); ring(ctx, x, y, R, rgba(C.teal, 0.8), 1.6);
      arrow(ctx, x, y, x + R * 0.85 * Math.cos(th), y - R * 0.85 * Math.sin(th), C.teal, 2, 6);
    }
    var cur = ds * S.ph / L, yA = cv.h * 0.66;
    var maxCur = 0.25 * S.U * 0.25 * (4 * PI / L), len = (x1 - x0 - 40) * clamp(cur / maxCur, 0, 1);   // the largest: half filling, g = ¼, twist 4π
    if (len > 2) arrow(ctx, cv.w / 2 - len / 2, yA, cv.w / 2 + len / 2, yA, C.amber, 2 + 4 * clamp(cur / maxCur, 0, 1), 10);
    text(ctx, len > 2 ? 'current ∝ stiffness × twist' : 'no current', cv.w / 2, yA + 18, 11.5, C.amber, 700, 'center');
    var E = 0.5 * ds * (S.ph / L) * (S.ph / L) * L;
    htext(ctx, 'twist energy ½(ħ/2e)²·D·(φ/L)²·L = ' + fmt(E, 5) + ' ε', cv.w / 2, cv.h - 10, 11, C.sub, 700, 'center');
    $('twist-note').innerHTML = 'The pairs\' shared phase, drawn as a clock in every few cells; all turn together in time. A twist of <b>φ = ' + piFrac(S.ph) + '</b> across the chain (L = 31 cells) costs energy <b>½(ħ/2e)²D<sub>s</sub>(φ/L)²L</b>, and a current flows, in proportion to D<sub>s</sub>.';
  }
  function drawStiff() {
    var cv = CV.stiff; if (!cv.fit()) return;
    var ctx = cv.ctx, ds = dsNow(), dsF = S.nu * (1 - S.nu) * S.U * FB.metric(P()), Ym = niceMax(Math.max(0.005, ds, dsF) * 1.25);
    var B = new Box(cv, 52, 12, 14, 30);
    B.frame([], ticksTo(Ym, 4, function (v) { return v.toFixed(decFor(Ym, 4)); }), '', 'stiffness (4e²εa/ħ²)');
    var bw = (B.x1 - B.x0) * 0.24, xa = B.X(0.27), xb = B.X(0.73);
    ctx.fillStyle = rgba(C.white, 0.85); ctx.fillRect(xa - bw / 2, B.Y(0) - 2, bw, 2);
    text(ctx, 'from motion', xa, B.y1 + 8, 11.5, C.sub, 700, 'center', 'top');
    htext(ctx, '0: no speed', xa, B.Y(0) - 14, 11.5, C.white, 700, 'center');
    var yb = B.Y(clamp(ds / Ym, 0, 1));
    ctx.fillStyle = rgba(C.teal, 0.85); ctx.fillRect(xb - bw / 2, yb, bw, B.Y(0) - yb);
    text(ctx, 'from the shape', xb, B.y1 + 8, 11.5, C.sub, 700, 'center', 'top');
    var yf = B.Y(clamp(dsF / Ym, 0, 1)); line(ctx, xb - bw * 0.7, yf, xb + bw * 0.7, yf, C.amber, 2, [5, 3]);
    htext(ctx, fmt(ds, 4), xb, Math.min(yb, yf) - 11, 12, C.teal, 800, 'center');
    htext(ctx, 'ν(1−ν)Ug', xb + bw * 0.72, yf, 11, C.amber, 700, 'left');
    $('stiff-note').innerHTML = 'The textbook\'s <b>e²n/m*</b> is zero: a flat band\'s electrons have infinite mass. The shape gives <b>D<sub>s</sub> = (4e²/ħ²)·ν(1−ν)·ħ²/m<sub>pair</sub> = ' + fmt(ds, 4) + '</b> with the exact pair mass, in units of 4e²εa/ħ² (a = one cell); amber: with ħ²/m<sub>pair</sub> = Ug.';
    $('badge5').innerHTML = '<span>ν</span> <b>' + fmt(S.nu, 2) + '</b> <span>· ħ²/m<sub>pair</sub></span> <b>' + fmt(invMass(), 4) + '</b> <span>· D<sub>s</sub></span> <b>' + fmt(ds, 4) + '</b>';
  }
  function drawDome() {
    var cv = CV.dome; if (!cv.fit()) return;
    var ctx = cv.ctx, inv = invMass(), Ym = niceMax(Math.max(0.002, 0.25 * inv) * 1.3);
    var B = new Box(cv, 52, 12, 14, 30);
    B.frame([[0, '0'], [0.25, '¼'], [0.5, '½'], [0.75, '¾'], [1, '1']], ticksTo(Ym, 4, function (v) { return v.toFixed(decFor(Ym, 4)); }), 'filling ν', 'stiffness');
    var xs = [], ys = [];
    for (var i = 0; i <= 100; i++) { var nu = i / 100; xs.push(B.X(nu)); ys.push(B.Y(clamp(nu * (1 - nu) * inv / Ym, 0, 1))); }
    poly(ctx, xs, ys, C.teal, 2.4);
    var x = B.X(S.nu), y = B.Y(clamp(S.nu * (1 - S.nu) * inv / Ym, 0, 1));
    line(ctx, x, B.y0, x, B.y1, rgba(C.amber, 0.6), 1.2, [3, 3]); glowDisc(ctx, x, y, 5, C.amber, 1);
    $('dome-note').innerHTML = 'ν pairs per cell, and room to move 1 − ν: the stiffness is a dome, largest at half filling. An empty band has no pairs; a full one has nowhere to move.';
  }

  /* ======================================================================
     6 · the dimers
     ====================================================================== */
  function drawDimer() {
    ensureW6();
    var cv = CV.dimer; if (!cv.fit()) return;
    var ctx = cv.ctx, ncell = 13, j0 = Math.floor(NRING / 2);
    var rows = [[W6c, 'chain', C.teal, 0.10], [W6d, 'dimer', C.violet, 0.56]];
    rows.forEach(function (r) {
      var top = cv.h * r[3] + 14, G = ladderGeom(cv, ncell, top, top + cv.h * 0.16, 12);
      drawHops(ctx, G, r[1], 0.6, 0.6);
      drawOrbitals(ctx, G, 5);
      var pc = perCell(r[0].obs.rho1), mx = 0.25;
      for (var j = 0; j < ncell; j++) { var v = pc[j0 - 6 + j]; glowDisc(ctx, G.x(j), G.yb + cv.h * 0.12, 7 * Math.sqrt(clamp(v / mx, 0, 1.5)), r[2], Math.sqrt(clamp(v / mx, 0, 1))); }
      text(ctx, r[1] === 'chain' ? 'the chain' : 'the dimers: a bonded to the next cell’s b', 12, top - 12, 11.5, r[2], 700, 'left');
    });
    $('dimer-note').innerHTML = 'Below each ladder, the pair\'s probability per cell. Both have the same gap and the same metric from the usual formula, <b>' + fmt(FB.metric(P()), 3) + '</b>; only the chain\'s pair moves.';
    $('badge6').innerHTML = '<span>τ</span> <b>' + fmt(W6c.pair.time, 0) + '</b> <span>· centre: chain</span> <b>' + fmt(W6c.obs.xc, 2) + '</b> <span>· dimers</span> <b>' + fmt(W6d.obs.xc, 2) + '</b>';
  }
  function drawSlide() {
    var cv = CV.slide; if (!cv.fit()) return;
    var ctx = cv.ctx, c = slideCurves(), Ym = niceMax(Math.max(0.05, Math.max.apply(null, c.ch.concat(c.dm))) * 1.1);
    var B = new Box(cv, 44, 12, 14, 30);
    B.frame([[0, '−1'], [0.5, '0'], [1, '+1']], ticksTo(Ym, 4, function (v) { return fmt(v, 2); }), 'where b is placed (cells from its a)', 'metric, usual formula');
    function X(d) { return B.X((d + 1) / 2); } function Y(g) { return B.Y(clamp(g / Ym, 0, 1)); }
    var xs = [], y1 = [], y2 = [];
    for (var i = 0; i <= 40; i++) { xs.push(X(-1 + 2 * i / 40)); y1.push(Y(c.ch[i])); y2.push(Y(c.dm[i])); }
    poly(ctx, xs, y2, C.violet, 2.2); poly(ctx, xs, y1, C.teal, 2.4);
    var gc = FB.metricShift(P(), -S.dl, 240), gd = FB.metricShift({ t: S.t, tp: S.tp, model: 'dimer' }, -S.dl, 240), x = X(S.dl);
    line(ctx, x, B.y0, x, B.y1, rgba(C.amber, 0.6), 1.2, [3, 3]);
    glowDisc(ctx, x, Y(gc), 4.5, C.teal, 1); glowDisc(ctx, x, Y(gd), 4.5, C.violet, 1);
    htext(ctx, 'dimers: 0 at −1, b on its a', X(-1) + 6, B.y0 + 10, 11, C.violet, 700, 'left');
    $('slide-note').innerHTML = 'Slide b by <b>' + fmt(S.dl, 2) + '</b> cells: chain <b>' + fmt(gc, 3) + '</b>, dimers <b>' + fmt(gd, 3) + '</b>. The chain\'s metric is lowest with b on a, so none of it can be removed: that minimal metric is what sets the pair\'s mass. The dimers\' falls to zero with b one cell back, on the a it is bonded to.';
  }
  function drawDspread() {
    ensureW6();
    var cv = CV.dspread; if (!cv.fit()) return;
    spreadPlot(cv, [
      { pts: smooth(W6d.hist, 1), col: C.violet, w: 2.4 },
      { pts: smooth(W6c.hist, 1), col: C.teal, w: 2.6 }
    ], TMAX, 10);
    $('dspread-note').innerHTML = 'The spread of the pair\'s centre, computed exactly on both rings and averaged over one breath: the chain\'s pair walks away; the dimers\' pair never leaves its one dimer, so its spread only breathes, below one cell, and never grows.';
  }

  /* ======================================================================
     knobs, outputs, presets
     ====================================================================== */
  function outText(key) {
    var D = FB.dlen(P());
    switch (key) {
      case 't': return fmt(S.t, 2);
      case 'tp': return fmt(S.tp, 2);
      case 'U': return fmt(S.U, 2);
      case 'Uhint': return S.U < 2 * D ? 'a fraction ' + fmt(S.U / (2 * D), 2) + ' of the gap 2|d|' : 'larger than the gap 2|d|: the flat-band picture no longer holds';
      case 'K': return piFrac(S.K);
      case 'nu': return fmt(S.nu, 2);
      case 'ph': return piFrac(S.ph);
      case 'dl': return fmt(S.dl, 2);
      case 'sp': return SPEEDS1[S.sp] + ' / s';
      case 'wsp': return WSPEEDS[S.wsp] + ' / s';
    }
    return '';
  }
  function syncKnobs() {
    Array.prototype.forEach.call(document.querySelectorAll('input[data-key]'), function (el) { var k = el.getAttribute('data-key'); if (+el.value !== S[k]) el.value = S[k]; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-out]'), function (el) { el.textContent = outText(el.getAttribute('data-out')); });
  }
  function guard() { if (S.t < 0.005 && S.tp < 0.005) S.tp = 0.01; }
  function setVals(o) {
    for (var k in o) if (Object.prototype.hasOwnProperty.call(S, k)) S[k] = +o[k];
    guard(); syncKnobs();
  }
  Array.prototype.forEach.call(document.querySelectorAll('input[data-key]'), function (el) {
    el.addEventListener('input', function () { var k = el.getAttribute('data-key'); S[k] = +el.value; guard(); syncKnobs(); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-set]'), function (el) {
    el.addEventListener('click', function () { setVals(JSON.parse(el.getAttribute('data-set'))); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-load]'), function (el) {
    el.addEventListener('click', function () {
      var o = JSON.parse(el.getAttribute('data-load')), go = o.go, r = o.run; delete o.go; delete o.run;
      setVals(o);
      if (go) { var s = $(go); if (s) s.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); }
      if (r === 4) { ensureW4(); W4.reset(); run4 = true; setRun('run4', true); }
      if (r === 6) { ensureW6(); W6c.reset(); W6d.reset(); run6 = true; setRun('run6', true); }
    });
  });
  // clicks on plots
  function clickX(cv, e, l, r) { var b = cv.el.getBoundingClientRect(); return clamp((e.clientX - b.left - l) / (b.width - l - r), 0, 1); }
  CV.pband.el.addEventListener('click', function (e) { S.K = -PI + TAU * clickX(CV.pband, e, 46, 12); syncKnobs(); });
  CV.dome.el.addEventListener('click', function (e) { S.nu = Math.round(100 * clickX(CV.dome, e, 52, 12)) / 100; syncKnobs(); });
  CV.slide.el.addEventListener('click', function (e) { S.dl = Math.round(100 * (-1 + 2 * clickX(CV.slide, e, 44, 12))) / 100; syncKnobs(); });
  function keyStep(cv, key, step, lo, hi) {
    cv.el.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { S[key] = clamp(S[key] + (e.key === 'ArrowRight' ? step : -step), lo, hi); syncKnobs(); e.preventDefault(); }
    });
  }
  keyStep(CV.pband, 'K', 0.1, -PI, PI); keyStep(CV.dome, 'nu', 0.05, 0, 1); keyStep(CV.slide, 'dl', 0.05, -1, 1);

  $('run2').addEventListener('click', function () { one.run = !one.run; setRun('run2', one.run); });
  $('reset2').addEventListener('click', function () { one.tau = 0; });
  $('run4').addEventListener('click', function () { ensureW4(); if (W4.pair.time >= TMAX) W4.reset(); run4 = !run4; setRun('run4', run4); });
  $('reset4').addEventListener('click', function () { ensureW4(); W4.reset(); run4 = false; setRun('run4', false); });
  $('run6').addEventListener('click', function () { ensureW6(); if (W6c.pair.time >= TMAX) { W6c.reset(); W6d.reset(); } run6 = !run6; setRun('run6', run6); });
  $('reset6').addEventListener('click', function () { ensureW6(); W6c.reset(); W6d.reset(); run6 = false; setRun('run6', false); });

  /* ======================================================================
     the loop: draw only the stages on screen
     ====================================================================== */
  var vis = {};
  var stages = ['stage1', 'stage2', 'stage3', 'stage4', 'stage5', 'stage6'];
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { vis[e.target.id] = e.isIntersecting; }); }, { rootMargin: '120px' });
    stages.forEach(function (id) { io.observe($(id)); });
  } else stages.forEach(function (id) { vis[id] = true; });
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    tick(dt);
    requestAnimationFrame(frame);
  }
  function tick(dt) {
    t1 += dt;
    try {
      if (vis.stage1) { drawChain(); drawBands(); drawShape(); }
      if (vis.stage2) { if (one.run) one.tau += dt * SPEEDS1[S.sp]; drawOne(); drawOneSpread(); }
      if (vis.stage3) { drawOverlap(); drawPband(); drawMass(); }
      if (vis.stage4) {
        ensureW4();
        if (run4) { if (!W4.advance(dt * WSPEEDS[S.wsp])) { run4 = false; setRun('run4', false); } }
        drawWalk(); drawJoint(); drawSpread();
      }
      if (vis.stage5) { drawTwist(); drawStiff(); drawDome(); }
      if (vis.stage6) {
        ensureW6();
        if (run6) { var a = W6c.advance(dt * WSPEEDS[S.wsp]); W6d.advance(dt * WSPEEDS[S.wsp]); if (!a) { run6 = false; setRun('run6', false); } }
        drawDimer(); drawSlide(); drawDspread();
      }
    } catch (err) { if (window.console) console.error(err); }
  }
  syncKnobs();
  if (reduceMotion) one.run = false;
  setRun('run2', one.run);
  requestAnimationFrame(frame);
})();
