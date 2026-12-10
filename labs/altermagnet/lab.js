/* Altermagnets: Spin-Split Bands · the page
   Knobs, the stage (crystal, Fermi surfaces, split map and bands; the spin splitter; the junction), the readouts and the
   symmetry table. The physics is in model.js (window.AM), which the check script compares with the episode's Python. */
(function () {
  'use strict';
  var C = {
    bg: '#17191d', panel: '#1d2025', up: '#ff7b72', dn: '#4da3ff', op: '#b392f0', ok: '#2ed3b7', amber: '#ffb547', no: '#f2677a',
    white: '#f4f4f5', sub: '#d9dbe0', tick: '#8b909a', grid: '#2a2e34', frame: '#3a3f47', atom: '#8a93a3', cageFc: '#2a2e35', cageEc: '#6e7681'
  };
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  var RGB = { bg: hex(C.bg), up: hex(C.up), dn: hex(C.dn), op: hex(C.op) };
  var PI = Math.PI, TAU = 2 * Math.PI;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(id) { return document.getElementById(id); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function fmt(x, n) { var s = x.toFixed(n); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }
  function sgn(x, n) { var s = fmt(x, n); return x > 0 && parseFloat(s) !== 0 ? '+' + s : s; }
  function rgba(c, a) { var v = typeof c === 'string' ? hex(c) : c; return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + a + ')'; }
  function mixRGB(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function richText(ctx, parts, x, y, size, weight, align) {      // text with subscripts: parts = [[text], [sub, 1], ...]
    var big = weight + ' ' + size + 'px Inter, sans-serif', small = weight + ' ' + Math.round(size * 0.74) + 'px Inter, sans-serif', W = 0, ws = [];
    parts.forEach(function (p, i) { ctx.font = p[1] ? small : big; ws[i] = ctx.measureText(p[0]).width; W += ws[i]; });
    var x0 = align === 'right' ? x - W : align === 'center' ? x - W / 2 : x;
    ctx.save(); ctx.textAlign = 'left';
    parts.forEach(function (p, i) { ctx.font = p[1] ? small : big; ctx.fillText(p[0], x0, p[1] ? y + size * 0.3 : y); x0 += ws[i]; });
    ctx.restore();
  }
  function group(x) { return Math.round(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  /* ---------- state ---------- */
  var DEF = { mB: -1, delta: 0.4, J: 1, tbar: 0.4, EF: -2.5 };
  var KEYS = ['mB', 'delta', 'J', 'tbar', 'EF'];
  var DEC = { mB: 2, delta: 2, J: 2, tbar: 2, EF: 2 };
  var KIND_NAME = { FM: 'Ferromagnet', AFM: 'Antiferromagnet', AM: 'Altermagnet', FiM: 'Ferrimagnet' };
  var V = {}, UI = { tab: 'bands', band: 0, phi: 45, eta: 0.02, jmode: 'P', jw: 0, sweepKey: 'delta', hover: null };
  KEYS.forEach(function (k) { V[k] = DEF[k]; });
  var knob = {}, out = {};
  KEYS.forEach(function (k) { knob[k] = $('k-' + k); out[k] = $('o-' + k); });
  function range(k) { return [parseFloat(knob[k].min), parseFloat(knob[k].max)]; }
  var tween = null, sweep = null, opAnim = null, dirty = true, lastMove = -1e9, settledKey = '', intro = !reduceMotion;

  /* URL parameters: ?mB=-1&delta=0.4&EF=-2.5&tab=bands|split|junction&phi=45&eta=0.02&mode=P|AP&nointro */
  (function () {
    var q = new URLSearchParams(location.search), any = false;
    KEYS.forEach(function (k) { if (q.has(k)) { var x = parseFloat(q.get(k)); if (isFinite(x)) { var r = range(k); V[k] = clamp(x, r[0], r[1]); any = true; } } });
    if (q.has('tab') && /^(bands|split|junction)$/.test(q.get('tab'))) UI.tab = q.get('tab');
    if (q.has('phi')) { var f = parseFloat(q.get('phi')); if (isFinite(f)) UI.phi = clamp(f, 0, 180); }
    if (q.has('eta')) { var e = parseFloat(q.get('eta')); if (isFinite(e)) UI.eta = clamp(e, 0.005, 0.1); }
    if (q.get('mode') === 'AP') { UI.jmode = 'AP'; UI.jw = 1; }
    if (any || q.has('nointro') || UI.tab !== 'bands') intro = false;
  })();
  if (intro) V.delta = 0;            // the page opens on round cages and turns them (see start())

  function params() { return AM.full({ mB: V.mB, delta: V.delta, J: V.J, tbar: V.tbar }); }

  /* ---------- canvases ---------- */
  function Cv(id) { this.el = $(id); this.ctx = this.el.getContext('2d'); this.w = 0; this.h = 0; }
  Cv.prototype.fit = function () {
    var r = this.el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    var d = Math.min(2, window.devicePixelRatio || 1), W = Math.round(r.width * d), H = Math.round(r.height * d);
    if (this.el.width !== W || this.el.height !== H) { this.el.width = W; this.el.height = H; }
    this.w = r.width; this.h = r.height; this.ctx.setTransform(d, 0, 0, d, 0, 0);
    return true;
  };
  var CV = {};
  ['crystal', 'fs', 'split', 'bands', 'vel', 'push', 'dial', 'j1', 'j2', 'jc', 'jstrip'].forEach(function (k) { CV[k] = new Cv('cv-' + k); });

  /* ---------- the model, on grids ---------- */
  var GC = new AM.Grid(161, 'end'), GI = new AM.Grid(200, 'mid'), GN = new AM.Grid(512, 'mid'), GH = new AM.Grid(241, 'open');
  var PATH = AM.path(120);
  var D = { Bn: null, Bh: null };
  function compute() {
    var key = [V.mB, V.delta, V.J, V.tbar, V.EF].join(',');
    if (key === D.key) return;
    D.key = key;
    var P = params();
    D.P = P; D.kind = AM.kind(P);
    D.Bc = AM.gridBands(P, GC, D.Bc);
    D.Bi = AM.gridBands(P, GI, D.Bi);
    if (!D.Bn) D.Bn = AM.gridBands(P, GN);
    D.cnt = AM.counts(P, V.EF, GN, D.Bn);
    if (!D.Bh) D.Bh = AM.gridBands(P, GH);
    D.harm = [AM.harmonics(P, GH, 0, D.Bh), AM.harmonics(P, GH, 1, D.Bh)];
    var n = PATH.kx.length, E = [new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n)];
    for (var i = 0; i < n; i++) {
      var u = AM.bands(PATH.kx[i], PATH.ky[i], 1, P), d = AM.bands(PATH.kx[i], PATH.ky[i], -1, P);
      E[0][i] = u[0]; E[1][i] = u[1]; E[2][i] = d[0]; E[3][i] = d[1];
    }
    D.path = E;
    D.sym = AM.symmetries(P);
    D.flipOps = D.sym.filter(function (s) { return s.flip; }).length;
    D.fsLines = null; D.nodal = null;
  }
  function fsLines() {          // the Fermi contours of the four bands, and the nodal lines of the band in the split map
    if (D.fsLines) return D.fsLines;
    var B = D.Bc, n = GC.n;
    D.fsLines = { up: contour(B.lu, n, V.EF).concat(contour(B.hu, n, V.EF)), dn: contour(B.ld, n, V.EF).concat(contour(B.hd, n, V.EF)),
      upBand: null };
    return D.fsLines;
  }
  function nodalLines() {
    if (D.nodal && D.nodal.band === UI.band) return D.nodal.lines;
    var B = D.Bc, n = GC.n, a = UI.band ? B.hu : B.lu, b = UI.band ? B.hd : B.ld, F = new Float64Array(n * n), big = 0;
    for (var p = 0; p < n * n; p++) { F[p] = a[p] - b[p]; big = Math.max(big, Math.abs(F[p])); }
    var lines = big < 1e-9 ? [] : contour(F, n, 0);
    D.nodal = { band: UI.band, lines: lines };
    return lines;
  }

  /* marching squares on an n x n 'end' grid, joined into polylines (flat arrays of grid coordinates) */
  function contour(F, n, level) {
    var segs = [];
    function hx(i, j) { var a = F[j * n + i] - level, b = F[j * n + i + 1] - level; return [i + a / (a - b), j]; }
    function vy(i, j) { var a = F[j * n + i] - level, b = F[(j + 1) * n + i] - level; return [i, j + a / (a - b)]; }
    for (var j = 0; j < n - 1; j++) {
      for (var i = 0; i < n - 1; i++) {
        var a = F[j * n + i] - level, b = F[j * n + i + 1] - level, c = F[(j + 1) * n + i + 1] - level, d = F[(j + 1) * n + i] - level;
        var idx = (a > 0 ? 1 : 0) | (b > 0 ? 2 : 0) | (c > 0 ? 4 : 0) | (d > 0 ? 8 : 0);
        if (idx === 0 || idx === 15) continue;
        var Bt = function () { return hx(i, j); }, Rt = function () { return vy(i + 1, j); }, Tp = function () { return hx(i, j + 1); }, Lf = function () { return vy(i, j); };
        var mid = (a + b + c + d) / 4;
        switch (idx) {
          case 1: case 14: segs.push([Lf(), Bt()]); break;
          case 2: case 13: segs.push([Bt(), Rt()]); break;
          case 3: case 12: segs.push([Lf(), Rt()]); break;
          case 4: case 11: segs.push([Rt(), Tp()]); break;
          case 6: case 9: segs.push([Bt(), Tp()]); break;
          case 7: case 8: segs.push([Lf(), Tp()]); break;
          case 5: if (mid > 0) { segs.push([Bt(), Rt()]); segs.push([Tp(), Lf()]); } else { segs.push([Lf(), Bt()]); segs.push([Rt(), Tp()]); } break;
          case 10: if (mid > 0) { segs.push([Lf(), Bt()]); segs.push([Rt(), Tp()]); } else { segs.push([Bt(), Rt()]); segs.push([Tp(), Lf()]); } break;
        }
      }
    }
    // join segments that share an end point
    function key(p) { return Math.round(p[0] * 4096) * 1048576 + Math.round(p[1] * 4096); }
    var at = new Map();
    segs.forEach(function (s, k) {
      [key(s[0]), key(s[1])].forEach(function (q) { var l = at.get(q); if (l) l.push(k); else at.set(q, [k]); });
    });
    var used = new Uint8Array(segs.length), lines = [];
    function grow(chain, endKey, sIdx) {
      for (;;) {
        var l = at.get(endKey), nx = -1;
        if (!l) break;
        for (var t = 0; t < l.length; t++) if (!used[l[t]]) { nx = l[t]; break; }
        if (nx < 0) break;
        used[nx] = 1;
        var s = segs[nx], far = key(s[0]) === endKey ? s[1] : s[0];
        chain.push(far); endKey = key(far);
      }
    }
    for (var s0 = 0; s0 < segs.length; s0++) {
      if (used[s0]) continue;
      used[s0] = 1;
      var fwd = [segs[s0][0], segs[s0][1]], back = [];
      grow(fwd, key(segs[s0][1]));
      grow(back, key(segs[s0][0]));
      var all = back.reverse().concat(fwd), flat = new Float64Array(all.length * 2);
      for (var q = 0; q < all.length; q++) { flat[2 * q] = all[q][0]; flat[2 * q + 1] = all[q][1]; }
      lines.push(flat);
    }
    return lines;
  }

  /* ---------- zone maps: shared geometry ---------- */
  function zone(cv) {
    var m = Math.max(16, Math.round(cv.w * 0.055)), z = Math.min(cv.w, cv.h) - 2 * m;
    return { x0: (cv.w - z) / 2, y0: (cv.h - z) / 2, z: z };
  }
  function kx2x(Z, k) { return Z.x0 + (k + PI) / TAU * Z.z; }
  function ky2y(Z, k) { return Z.y0 + (PI - k) / TAU * Z.z; }
  function gridToK(g, n) { return -PI + g * TAU / (n - 1); }
  function drawLines(ctx, Z, lines, n, L) {      // L: optional 2x2 linear map acting on k (about Gamma)
    ctx.beginPath();
    lines.forEach(function (fl) {
      for (var q = 0; q < fl.length; q += 2) {
        var kx = gridToK(fl[q], n), ky = gridToK(fl[q + 1], n);
        if (L) { var a = L[0][0] * kx + L[0][1] * ky, b = L[1][0] * kx + L[1][1] * ky; kx = a; ky = b; }
        var x = kx2x(Z, kx), y = ky2y(Z, ky);
        if (q === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
    });
  }
  function zoneFrame(ctx, Z, labels) {
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(Z.x0, Z.y0 + Z.z / 2); ctx.lineTo(Z.x0 + Z.z, Z.y0 + Z.z / 2); ctx.moveTo(Z.x0 + Z.z / 2, Z.y0); ctx.lineTo(Z.x0 + Z.z / 2, Z.y0 + Z.z); ctx.stroke();
    ctx.strokeStyle = C.frame; ctx.lineWidth = 1.2; ctx.strokeRect(Z.x0, Z.y0, Z.z, Z.z);
    if (!labels) return;
    ctx.fillStyle = C.tick; ctx.font = '600 11px Inter, sans-serif'; ctx.textBaseline = 'middle';
    ctx.textAlign = 'left'; ctx.fillText('Γ', Z.x0 + Z.z / 2 + 4, Z.y0 + Z.z / 2 + 8);
    ctx.textAlign = 'right'; ctx.fillText('X', Z.x0 + Z.z - 4, Z.y0 + Z.z / 2 + 8);
    ctx.textAlign = 'left'; ctx.fillText('Y', Z.x0 + Z.z / 2 + 4, Z.y0 + 9);
    ctx.textAlign = 'right'; ctx.fillText('M', Z.x0 + Z.z - 4, Z.y0 + 9);
    ctx.textBaseline = 'top'; richText(ctx, [['k'], ['x', 1]], Z.x0 + Z.z, Z.y0 + Z.z + 2, 11.5, '600', 'right');
    ctx.textBaseline = 'bottom'; richText(ctx, [['k'], ['y', 1]], Z.x0 + Z.z / 2 + 4, Z.y0 - 4, 11.5, '600', 'left');
  }
  var OFF = {};
  function offscreen(name, n) {
    var o = OFF[name];
    if (!o || o.n !== n) { var c = document.createElement('canvas'); c.width = n; c.height = n; o = OFF[name] = { c: c, ctx: c.getContext('2d'), n: n, img: null }; o.img = o.ctx.createImageData(n, n); }
    return o;
  }

  /* ---------- the crystal ---------- */
  var OPNAME = ['Do nothing', 'Turn 90° about an atom', 'Turn 180° about an atom', 'Turn −90° about an atom', 'Mirror x → −x through atoms',
    'Mirror y → −y through atoms', 'Diagonal mirror through atoms', 'Anti-diagonal mirror through atoms', 'Shift by half a diagonal',
    'Turn 90° about an empty edge centre', 'Turn 180° about a bond centre (inversion)', 'Turn −90° about an empty edge centre',
    'Glide: mirror x → −x, shift ½ along y', 'Glide: mirror y → −y, shift ½ along x', 'Diagonal glide: mirror, shift ½ along the diagonal',
    'Anti-diagonal mirror between atoms'];

  function opGeom(op) {
    var R = op.R, tau = op.shift ? [0.5, 0.5] : [0, 0], det = R[0][0] * R[1][1] - R[0][1] * R[1][0];
    if (det > 0) {
      if (R[0][0] === 1 && R[1][1] === 1) return { type: 'shift', tau: tau };
      var a = 1 - R[0][0], b = -R[0][1], c = -R[1][0], d = 1 - R[1][1], Dt = a * d - b * c;
      return { type: 'turn', th: Math.atan2(R[1][0], R[0][0]), c: [(d * tau[0] - b * tau[1]) / Dt, (-c * tau[0] + a * tau[1]) / Dt] };
    }
    var u = R[0][0] === 1 ? [1, 0] : R[0][0] === -1 ? [0, 1] : R[0][1] === 1 ? [Math.SQRT1_2, Math.SQRT1_2] : [Math.SQRT1_2, -Math.SQRT1_2];
    var nn = [-u[1], u[0]], tu = tau[0] * u[0] + tau[1] * u[1], tn = tau[0] * nn[0] + tau[1] * nn[1];
    return { type: 'mirror', u: u, n: nn, r0: [tn * nn[0] / 2, tn * nn[1] / 2], glide: tu };
  }
  function moveAt(G, r, p) {
    if (G.type === 'shift') return [r[0] + p * G.tau[0], r[1] + p * G.tau[1]];
    if (G.type === 'turn') {
      var a = G.th * p, cs = Math.cos(a), sn = Math.sin(a), x = r[0] - G.c[0], y = r[1] - G.c[1];
      return [G.c[0] + cs * x - sn * y, G.c[1] + sn * x + cs * y];
    }
    var X = r[0] - G.r0[0], Y = r[1] - G.r0[1], al = X * G.u[0] + Y * G.u[1] + p * G.glide, be = (X * G.n[0] + Y * G.n[1]) * Math.cos(PI * p);
    return [G.r0[0] + al * G.u[0] + be * G.n[0], G.r0[1] + al * G.u[1] + be * G.n[1]];
  }
  function linAt(G, p) {
    if (G.type === 'shift') return [[1, 0], [0, 1]];
    if (G.type === 'turn') { var a = G.th * p; return [[Math.cos(a), -Math.sin(a)], [Math.sin(a), Math.cos(a)]]; }
    var cp = Math.cos(PI * p), u = G.u, n = G.n;
    return [[u[0] * u[0] + cp * n[0] * n[0], u[0] * u[1] + cp * n[0] * n[1]], [u[1] * u[0] + cp * n[1] * n[0], u[1] * u[1] + cp * n[1] * n[1]]];
  }

  var OP_T = { lead: 0.45, move: 1.7, hold: 1.6, back: 0.45 };
  function startOp(idx, spin) {
    var op = AM.OPS[idx], P = params(), test = AM.testOp(op, spin, P), rel = AM.bandRelation(op, spin, P);
    var G = opGeom(op), round = Math.abs(P.delta) < 1e-9;
    function landing(s) {                // does an atom of family s land on a matching atom?
      var r = s === 'A' ? [0, 0] : [0.5, 0.5], g = moveAt(G, r, 1), t = Math.abs(g[0] - Math.round(g[0])) < 1e-6 ? 'A' : 'B';
      var m = { A: P.mA, B: P.mB }, momOK = Math.abs(spin * m[s] - m[t]) < 1e-9;
      var swaps = Math.abs(op.R[0][0]) !== 1, longX = (s === 'A') !== swaps, cageOK = round || longX === (t === 'A');
      return { mom: momOK, cage: cageOK };
    }
    if (sweep) stopSweep();
    opAnim = { idx: idx, op: op, spin: spin, G: G, t0: performance.now(), test: test, kOK: rel < 1e-9, land: { A: landing('A'), B: landing('B') }, shown: false };
    $('verdict').innerHTML = '<b style="color:#d7c8fb">' + OPNAME[idx] + (spin < 0 ? ', then flip every spin' : ', spins kept') + '</b>';
    $('stage').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
    if (UI.tab !== 'bands') setTab('bands');
    dirty = true;
  }
  function opPhase(now) {
    if (!opAnim) return null;
    var t = (now - opAnim.t0) / 1000, T = OP_T;
    if (reduceMotion) { t = t < 2.2 ? T.lead + T.move + 0.01 : 99; }
    var p = clamp((t - T.lead) / T.move, 0, 1), back = clamp((t - T.lead - T.move - T.hold) / T.back, 0, 1);
    if (t > T.lead + T.move && !opAnim.shown) { opAnim.shown = true; showVerdict(); }
    if (back >= 1) { opAnim = null; dirty = true; return null; }
    return { p: ease(p), lead: clamp(t / T.lead, 0, 1), back: back, done: p >= 1 };
  }
  function showVerdict() {
    var a = opAnim, ok = a.test.ok, s = '';
    var what = OPNAME[a.idx] + (a.spin < 0 ? ' + flip' : '');
    if (ok) s = '<span class="yes">✓ A symmetry.</span> ' + what + ' puts every atom on an atom with the same moment and the same cage.';
    else {
      var why = [];
      if (!a.test.moments) why.push('the moments');
      if (!a.test.hops) why.push('the cages');
      s = '<span class="no">✗ Not a symmetry:</span> ' + why.join(' and ') + ' don’t match (red rings).';
    }
    var rel = a.spin < 0 ? 'E↑(k) lands on E↓(Rk)' : 'each spin’s bands land on themselves';
    s += ' In k, ' + rel + ': ' + (a.kOK ? '<span class="yes">yes</span>' : '<span class="no">no</span>') + '.';
    if (a.kOK && !ok) s += ' (Another operation with the same turn works, and k feels only the turn.)';
    $('verdict').innerHTML = s;
  }

  function drawCrystal(now) {
    var cv = CV.crystal; if (!cv.fit()) return;
    var ctx = cv.ctx, w = cv.w, h = cv.h, P = D.P, ph = opPhase(now);
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
    var g = w / 3.7, cx0 = 0, cy0 = 0.5, legendH = 22;
    function sx(x) { return w / 2 + (x - cx0) * g; }
    function sy(y) { return (h - legendH) / 2 - (y - cy0) * g; }
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h - legendH); ctx.clip();
    var sites = [];
    for (var v = -3; v <= 4; v++) for (var u = -3; u <= 3; u++) { sites.push([u, v, 'A']); sites.push([u + 0.5, v - 0.5, 'B']); }
    var kap = clamp(0.78 * P.delta, -0.62, 0.62), rr = 0.245 * g, L = 0.31 * g;
    function drawSite(x, y, fam, Lm, mom, alpha, ring) {
      // cage: A long along x for delta > 0; B long along y
      var ax = fam === 'A' ? rr * (1 + kap) : rr * (1 - kap), ay = fam === 'A' ? rr * (1 - kap) : rr * (1 + kap);
      ctx.save(); ctx.translate(sx(x), sy(y));
      if (Lm) ctx.transform(Lm[0][0], -Lm[1][0], -Lm[0][1], Lm[1][1], 0, 0);
      ctx.beginPath(); ctx.ellipse(0, 0, Math.max(0.5, ax), Math.max(0.5, ay), 0, 0, TAU); ctx.restore();
      ctx.fillStyle = rgba(C.cageFc, alpha); ctx.fill(); ctx.strokeStyle = rgba(C.cageEc, alpha); ctx.lineWidth = 1.3; ctx.stroke();
      // atom
      ctx.beginPath(); ctx.arc(sx(x), sy(y), 0.075 * g, 0, TAU); ctx.fillStyle = rgba(C.atom, alpha); ctx.fill();
      // moment: an arrow centred on the atom, length in proportion to |m| (mom carries the sign)
      if (Math.abs(mom) > 0.02) {
        var len = L * mom, col = mom > 0 ? C.up : C.dn, x0 = sx(x), y0 = sy(y) + len, y1 = sy(y) - len, head = Math.min(9, 0.12 * g) * Math.sign(mom);
        ctx.strokeStyle = rgba(col, alpha); ctx.fillStyle = rgba(col, alpha); ctx.lineWidth = 3.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y1 + head * 0.9); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x0 - Math.abs(head) * 0.75, y1 + head * 1.25); ctx.lineTo(x0 + Math.abs(head) * 0.75, y1 + head * 1.25); ctx.closePath(); ctx.fill();
      }
      if (ring) { ctx.beginPath(); ctx.arc(sx(x), sy(y), 0.2 * g, 0, TAU); ctx.strokeStyle = rgba(C.no, alpha); ctx.lineWidth = 2.2; ctx.stroke(); }
    }
    var m = { A: P.mA, B: P.mB };
    if (!ph) {
      sites.forEach(function (s) { drawSite(s[0], s[1], s[2], null, m[s[2]], 1, false); });
    } else {
      var a = opAnim, G = a.G, p = ph.p, Lm = linAt(G, p), fade = 1 - ph.back;
      var flipF = a.spin < 0 ? Math.cos(PI * p) : 1;
      // where the atoms should land: the crystal as it is, faint
      sites.forEach(function (s) { drawSite(s[0], s[1], s[2], null, m[s[2]], 0.22 + 0.78 * ph.back, false); });
      // the operation's marks
      ctx.globalAlpha = ph.lead * fade;
      ctx.strokeStyle = C.op; ctx.fillStyle = C.op; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
      if (G.type === 'turn') {
        var cxp = sx(G.c[0]), cyp = sy(G.c[1]), R0 = 0.34 * g;
        ctx.setLineDash([]); ctx.beginPath(); ctx.arc(cxp, cyp, 5, 0, TAU); ctx.fill();
        ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(cxp, cyp, R0, -0.35, -0.35 - G.th * Math.max(0.08, p), G.th > 0); ctx.stroke();
        var ae = -0.35 - G.th * Math.max(0.08, p), dir = G.th > 0 ? -1 : 1, hx = cxp + R0 * Math.cos(ae), hy = cyp + R0 * Math.sin(ae);
        var tx = -Math.sin(ae) * dir, ty = Math.cos(ae) * dir;
        ctx.beginPath(); ctx.moveTo(hx + tx * 9, hy + ty * 9); ctx.lineTo(hx - ty * 5, hy + tx * 5); ctx.lineTo(hx + ty * 5, hy - tx * 5); ctx.closePath(); ctx.fill();
      } else if (G.type === 'mirror') {
        var big = 6;
        ctx.beginPath(); ctx.moveTo(sx(G.r0[0] - big * G.u[0]), sy(G.r0[1] - big * G.u[1])); ctx.lineTo(sx(G.r0[0] + big * G.u[0]), sy(G.r0[1] + big * G.u[1])); ctx.stroke();
        if (G.glide) arrowLat(ctx, sx, sy, [G.r0[0] - 0.75 * G.u[0], G.r0[1] - 0.75 * G.u[1]], [G.glide * G.u[0], G.glide * G.u[1]], g);
      } else if (G.tau[0] || G.tau[1]) {
        arrowLat(ctx, sx, sy, [-1, 0], G.tau, g);
      }
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      // the moved crystal
      sites.forEach(function (s) {
        var q = moveAt(G, [s[0], s[1]], p), ring = ph.done && !(a.land[s[2]].mom && a.land[s[2]].cage);
        drawSite(q[0], q[1], s[2], Lm, m[s[2]] * flipF, fade, ring);
      });
    }
    ctx.restore();
    ctx.fillStyle = C.tick; ctx.textBaseline = 'middle';
    richText(ctx, [['A corners: up  ·  B centres: m'], ['B', 1]], w / 2, h - legendH / 2, 11.5, '600', 'center');
  }
  function arrowLat(ctx, sx, sy, from, d, g) {
    var x0 = sx(from[0]), y0 = sy(from[1]), x1 = sx(from[0] + d[0]), y1 = sy(from[1] + d[1]), ang = Math.atan2(y1 - y0, x1 - x0);
    ctx.setLineDash([]); ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - 8 * Math.cos(ang), y1 - 8 * Math.sin(ang)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - 11 * Math.cos(ang - 0.42), y1 - 11 * Math.sin(ang - 0.42)); ctx.lineTo(x1 - 11 * Math.cos(ang + 0.42), y1 - 11 * Math.sin(ang + 0.42)); ctx.closePath(); ctx.fill();
  }

  /* ---------- Fermi surfaces ---------- */
  function seaImage() {
    var o = offscreen('sea', GI.n), n = GI.n, B = D.Bi, data = o.img.data, EF = V.EF, bg = RGB.bg, up = RGB.up, dn = RGB.dn;
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var p = j * n + i, nu = (B.lu[p] < EF ? 1 : 0) + (B.hu[p] < EF ? 1 : 0), nd = (B.ld[p] < EF ? 1 : 0) + (B.hd[p] < EF ? 1 : 0);
      var c = bg;
      if (nu) c = mixRGB(c, up, 0.17 * nu);
      if (nd) c = mixRGB(c, dn, 0.19 * nd);
      var q = ((n - 1 - j) * n + i) * 4;
      data[q] = c[0]; data[q + 1] = c[1]; data[q + 2] = c[2]; data[q + 3] = 255;
    }
    o.ctx.putImageData(o.img, 0, 0);
    return o.c;
  }
  function drawFS(now, cv, withArrows) {
    if (!cv.fit()) return;
    var ctx = cv.ctx, Z = zone(cv), F = fsLines(), n = GC.n, ph = withArrows ? null : opPhase(now);
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, cv.w, cv.h);
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = ph ? 0.45 + 0.55 * ph.back : 1;
    ctx.drawImage(seaImage(), Z.x0, Z.y0, Z.z, Z.z);
    ctx.globalAlpha = 1;
    zoneFrame(ctx, Z, true);
    ctx.save(); ctx.beginPath(); ctx.rect(Z.x0, Z.y0, Z.z, Z.z); ctx.clip();
    if (UI.hover && !withArrows) {
      ctx.strokeStyle = 'rgba(244,244,245,.9)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(kx2x(Z, UI.hover[0]), ky2y(Z, UI.hover[1]), 6, 0, TAU); ctx.stroke();
    }
    var faint = ph ? 0.3 + 0.7 * ph.back : 1;
    ctx.lineJoin = 'round';
    ctx.globalAlpha = faint;
    ctx.setLineDash([]); ctx.strokeStyle = C.up; ctx.lineWidth = 2.6; drawLines(ctx, Z, F.up, n); ctx.stroke();
    ctx.setLineDash([7, 4.5]); ctx.strokeStyle = C.dn; ctx.lineWidth = 2.2; drawLines(ctx, Z, F.dn, n); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    if (ph) {                                   // the same surfaces, moved by the operation's turn or mirror, recoloured by its flip
      var a = opAnim, Lk = linAt(a.G, ph.p), f = a.spin < 0 ? ph.p : 0, fade = 1 - ph.back;
      var cu = mixRGB(RGB.up, RGB.dn, f), cd = mixRGB(RGB.dn, RGB.up, f);
      ctx.globalAlpha = fade;
      ctx.strokeStyle = rgba(cu, 1); ctx.lineWidth = 2.6; ctx.setLineDash([]); drawLines(ctx, Z, F.up, n, Lk); ctx.stroke();
      ctx.strokeStyle = rgba(cd, 1); ctx.lineWidth = 2.2; ctx.setLineDash([7, 4.5]); drawLines(ctx, Z, F.dn, n, Lk); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    if (withArrows) velocityArrows(ctx, Z, F, n);
    ctx.restore();
    if (!F.up.length && !F.dn.length) {
      ctx.fillStyle = C.sub; ctx.font = '600 13px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var empty = D.cnt.up + D.cnt.dn < 1e-9 ? 'Fermi level below every band: no electrons' : D.cnt.up + D.cnt.dn > 3.999 ? 'every band is full' : 'Fermi level in a gap: no Fermi surface';
      ctx.fillText(empty, cv.w / 2, cv.h / 2 - 14);
    }
  }
  function velocityArrows(ctx, Z, F, n) {
    var P = D.P, pts = [], cell = Z.z / 11, seen = {};
    [[F.up, 1, D.Bc.lu, D.Bc.hu], [F.dn, -1, D.Bc.ld, D.Bc.hd]].forEach(function (S) {
      S[0].forEach(function (fl) {
        for (var q = 0; q < fl.length; q += 2) {
          var kx = gridToK(fl[q], n), ky = gridToK(fl[q + 1], n), x = kx2x(Z, kx), y = ky2y(Z, ky);
          var key = S[1] + ':' + Math.floor((x - Z.x0) / cell) + ',' + Math.floor((y - Z.y0) / cell);
          if (seen[key]) continue;
          seen[key] = 1;
          var e = AM.bands(kx, ky, S[1], P), band = Math.abs(e[0] - V.EF) < Math.abs(e[1] - V.EF) ? 0 : 1;
          pts.push([x, y, AM.velocity(kx, ky, S[1], band, P), S[1]]);
        }
      });
    });
    var vmax = 1e-9;
    pts.forEach(function (p) { vmax = Math.max(vmax, Math.hypot(p[2][0], p[2][1])); });
    pts.forEach(function (p) {
      var L = 0.085 * Z.z / vmax, dx = p[2][0] * L, dy = -p[2][1] * L, len = Math.hypot(dx, dy);
      if (len < 2) return;
      var col = p[3] > 0 ? C.up : C.dn, ang = Math.atan2(dy, dx), x1 = p[0] + dx, y1 = p[1] + dy;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.8; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(x1 - 5 * Math.cos(ang), y1 - 5 * Math.sin(ang)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - 7 * Math.cos(ang - 0.45), y1 - 7 * Math.sin(ang - 0.45)); ctx.lineTo(x1 - 7 * Math.cos(ang + 0.45), y1 - 7 * Math.sin(ang + 0.45)); ctx.closePath(); ctx.fill();
    });
  }

  /* ---------- the split map ---------- */
  var SPLIT_FULL = 2;
  function drawSplit() {
    var cv = CV.split; if (!cv.fit()) return;
    var ctx = cv.ctx, Z = zone(cv), n = GI.n, B = D.Bi, o = offscreen('split', n), data = o.img.data;
    var a = UI.band ? B.hu : B.lu, b = UI.band ? B.hd : B.ld;
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var p = j * n + i, dE = a[p] - b[p], f = Math.pow(Math.min(1, Math.abs(dE) / SPLIT_FULL), 0.8) * 0.88;
      var c = mixRGB(RGB.bg, dE < 0 ? RGB.up : RGB.dn, f), q = ((n - 1 - j) * n + i) * 4;
      data[q] = c[0]; data[q + 1] = c[1]; data[q + 2] = c[2]; data[q + 3] = 255;
    }
    o.ctx.putImageData(o.img, 0, 0);
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, cv.w, cv.h);
    ctx.imageSmoothingEnabled = true; ctx.drawImage(o.c, Z.x0, Z.y0, Z.z, Z.z);
    zoneFrame(ctx, Z, true);
    ctx.save(); ctx.beginPath(); ctx.rect(Z.x0, Z.y0, Z.z, Z.z); ctx.clip();
    var F = fsLines();
    ctx.globalAlpha = 0.55; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#ffd2cd'; ctx.lineWidth = 1.2; ctx.setLineDash([]); drawLines(ctx, Z, F.up, GC.n); ctx.stroke();
    ctx.strokeStyle = '#cfe5ff'; ctx.setLineDash([5, 4]); drawLines(ctx, Z, F.dn, GC.n); ctx.stroke();
    ctx.globalAlpha = 1;
    var NL = nodalLines();
    ctx.strokeStyle = C.op; ctx.lineWidth = 2.6; ctx.setLineDash([8, 5]); drawLines(ctx, Z, NL, GC.n); ctx.stroke(); ctx.setLineDash([]);
    if (UI.hover) { ctx.strokeStyle = 'rgba(244,244,245,.9)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(kx2x(Z, UI.hover[0]), ky2y(Z, UI.hover[1]), 6, 0, TAU); ctx.stroke(); }
    ctx.restore();
    var H = D.harm[UI.band];
    if (H.max < 1e-9) {
      ctx.fillStyle = 'rgba(23,25,29,.75)'; ctx.fillRect(Z.x0 + Z.z / 2 - 90, Z.y0 + Z.z / 2 - 16, 180, 32);
      ctx.fillStyle = C.white; ctx.font = '700 13px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('no split anywhere', Z.x0 + Z.z / 2, Z.y0 + Z.z / 2);
    }
  }

  /* ---------- bands ---------- */
  var BP = { l: 46, r: 16, t: 10, b: 26 }, bandsGeom = null, dragEF = false;
  function drawBands() {
    var cv = CV.bands; if (!cv.fit()) return;
    var ctx = cv.ctx, w = cv.w, h = cv.h, E = D.path, dmax = PATH.d[PATH.d.length - 1];
    var lo = Infinity, hi = -Infinity;
    for (var b = 0; b < 4; b++) for (var i = 0; i < E[b].length; i++) { lo = Math.min(lo, E[b][i]); hi = Math.max(hi, E[b][i]); }
    var ylo = Math.min(-6, Math.floor(lo - 0.6)), yhi = Math.max(3, Math.ceil(hi + 0.6));
    var X = function (d) { return BP.l + d / dmax * (w - BP.l - BP.r); }, Y = function (e) { return BP.t + (yhi - e) / (yhi - ylo) * (h - BP.t - BP.b); };
    bandsGeom = { X: X, Y: Y, ylo: ylo, yhi: yhi, w: w, h: h, dmax: dmax };
    ctx.fillStyle = C.panel; ctx.fillRect(0, 0, w, h);
    ctx.font = '600 11px Inter, sans-serif'; ctx.fillStyle = C.tick; ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (var e = Math.ceil(ylo / 2) * 2; e <= yhi; e += 2) { ctx.beginPath(); ctx.moveTo(BP.l, Y(e)); ctx.lineTo(w - BP.r, Y(e)); ctx.stroke(); ctx.fillText(fmt(e, 0), BP.l - 6, Y(e)); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    PATH.ticks.forEach(function (t, k) { ctx.strokeStyle = C.frame; ctx.beginPath(); ctx.moveTo(X(t), BP.t); ctx.lineTo(X(t), h - BP.b); ctx.stroke(); ctx.fillText(PATH.labels[k], X(t), h - BP.b + 6); });
    ctx.save(); ctx.translate(12, BP.t + (h - BP.t - BP.b) / 2); ctx.rotate(-PI / 2); ctx.textBaseline = 'middle'; ctx.fillText('energy (t)', 0, 0); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(BP.l, BP.t, w - BP.l - BP.r, h - BP.t - BP.b); ctx.clip();
    function curve(arr) { ctx.beginPath(); for (var i = 0; i < arr.length; i++) { var x = X(PATH.d[i]), y = Y(arr[i]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); }
    ctx.lineJoin = 'round';
    ctx.strokeStyle = C.up; ctx.lineWidth = 2.6; ctx.setLineDash([]); curve(E[0]); curve(E[1]);
    ctx.strokeStyle = C.dn; ctx.lineWidth = 2.2; ctx.setLineDash([7, 4.5]); curve(E[2]); curve(E[3]);
    ctx.setLineDash([2, 4]); ctx.strokeStyle = '#cfd3da'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(BP.l, Y(V.EF)); ctx.lineTo(w - BP.r, Y(V.EF)); ctx.stroke(); ctx.setLineDash([]);
    if (UI.hoverIdx != null) {
      var hi_ = UI.hoverIdx, xh = X(PATH.d[hi_]);
      ctx.strokeStyle = 'rgba(244,244,245,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xh, BP.t); ctx.lineTo(xh, h - BP.b); ctx.stroke();
      [[0, C.up], [1, C.up], [2, C.dn], [3, C.dn]].forEach(function (q) { ctx.fillStyle = q[1]; ctx.beginPath(); ctx.arc(xh, Y(E[q[0]][hi_]), 4, 0, TAU); ctx.fill(); });
    }
    ctx.restore();
    ctx.fillStyle = '#cfd3da'; ctx.textBaseline = 'bottom';
    richText(ctx, [['E'], ['F', 1], [' = ' + fmt(V.EF, 2) + ' t']], w - BP.r - 4, Y(V.EF) - 5, 11.5, '700', 'right');
  }
  function bandsPointer(ev, type) {
    var G = bandsGeom; if (!G) return;
    var r = CV.bands.el.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
    if (type === 'down') { dragEF = true; CV.bands.el.setPointerCapture(ev.pointerId); }
    if (type === 'up') { dragEF = false; return; }
    if (type === 'leave') { if (!dragEF) { UI.hoverIdx = null; UI.hover = null; $('bands-read').textContent = ''; dirty = true; } return; }
    if (dragEF) {
      var e = G.ylo + (G.h - BP.b - y) / (G.h - BP.t - BP.b) * (G.yhi - G.ylo), rg = range('EF');
      setKnob('EF', Math.round(clamp(e, rg[0], rg[1]) * 100) / 100, true);
    }
    var d = clamp((x - BP.l) / (G.w - BP.l - BP.r), 0, 1) * G.dmax, best = 0;
    for (var i = 1; i < PATH.d.length; i++) if (Math.abs(PATH.d[i] - d) < Math.abs(PATH.d[best] - d)) best = i;
    UI.hoverIdx = best; UI.hover = [PATH.kx[best], PATH.ky[best]];
    var E = D.path;
    $('bands-read').innerHTML = 'k = (' + fmt(PATH.kx[best] / PI, 2) + 'π, ' + fmt(PATH.ky[best] / PI, 2) + 'π) · lower band E↑ − E↓ = ' + sgn(E[0][best] - E[2][best], 3) + ' t';
    dirty = true;
  }

  /* ---------- the spin splitter ---------- */
  var SP = { S: null, key: '', coarse: true, parts: [], tLast: 0 };
  function sigmaNow(fine) {
    var key = [V.mB, V.delta, V.J, V.tbar, V.EF].join(',') + (fine ? 'f' : 'c');
    if (SP.key !== key) { SP.S = fine ? AM.sigma(D.P, V.EF, 1200, 0.03) : AM.sigma(D.P, V.EF, 240, 0.09); SP.key = key; SP.coarse = !fine; }
    return SP.S;
  }
  function seedParticles() {
    SP.parts = [];
    for (var i = 0; i < 160; i++) SP.parts.push({ x: Math.random(), y: Math.random(), s: i % 2 ? -1 : 1, jx: 0, jy: 0 });
  }
  function drawPush(now, dt) {
    var cv = CV.push; if (!cv.fit()) return;
    var ctx = cv.ctx, w = cv.w, h = cv.h, S = SP.S; if (!S) return;
    var c = AM.currents(S, UI.phi * PI / 180), jm = Math.max(Math.hypot(c.up[0], c.up[1]), Math.hypot(c.dn[0], c.dn[1]), 1e-12);
    var none = c.charge < 1e-6;
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
    var cx = w / 2, cy = h / 2, R = 0.44 * Math.min(w, h);
    // the drifting electrons
    var speed = 0.11;
    if (!SP.parts.length) seedParticles();
    SP.parts.forEach(function (q) {
      var j = q.s > 0 ? c.up : c.dn, vx = none ? 0 : j[0] / jm * speed, vy = none ? 0 : j[1] / jm * speed;
      if (!reduceMotion) {
        q.jx += (Math.random() - 0.5) * 0.6 * dt; q.jy += (Math.random() - 0.5) * 0.6 * dt; q.jx *= 0.96; q.jy *= 0.96;
        q.x += (vx + q.jx) * dt; q.y += (vy + q.jy) * dt; q.x -= Math.floor(q.x); q.y -= Math.floor(q.y);
      }
      var px = q.x * w, py = (1 - q.y) * h, col = q.s > 0 ? C.up : C.dn;
      ctx.strokeStyle = rgba(col, 0.35); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - vx * 120, py + vy * 120); ctx.stroke();
      ctx.fillStyle = rgba(col, 0.9); ctx.beginPath(); ctx.arc(px, py, 3, 0, TAU); ctx.fill();
    });
    // the dial
    ctx.strokeStyle = 'rgba(217,219,224,.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
    for (var d = 0; d < 360; d += 15) {
      var a = d * PI / 180, r1 = d % 45 ? R - 4 : R - 9;
      ctx.beginPath(); ctx.moveTo(cx + R * Math.cos(a), cy - R * Math.sin(a)); ctx.lineTo(cx + r1 * Math.cos(a), cy - r1 * Math.sin(a)); ctx.stroke();
    }
    var ph = UI.phi * PI / 180;
    bigArrow(ctx, cx, cy, ph, R * 0.98, 'rgba(255,181,71,.95)', 4, 'push');
    if (!none) {
      bigArrow(ctx, cx, cy, c.angUp, R * 0.8 * Math.hypot(c.up[0], c.up[1]) / jm, C.up, 4.5, '');
      bigArrow(ctx, cx, cy, c.angDn, R * 0.8 * Math.hypot(c.dn[0], c.dn[1]) / jm, C.dn, 4.5, '');
      var part = c.angDn - c.angUp;
      if (Math.abs(part) > 0.004) {
        ctx.strokeStyle = C.op; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R * 0.3, -c.angUp, -c.angDn, part > 0); ctx.stroke();
        var am = (c.angUp + c.angDn) / 2;
        ctx.fillStyle = '#d7c8fb'; ctx.font = '700 12px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(fmt(Math.abs(part) * 180 / PI, 1) + '°', cx + R * 0.42 * Math.cos(am), cy - R * 0.42 * Math.sin(am));
      }
    } else {
      ctx.fillStyle = C.sub; ctx.font = '600 13px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('no states at the Fermi level: no current', cx, cy + R * 0.55);
    }
  }
  function bigArrow(ctx, x0, y0, ang, len, col, lw, label) {
    if (len < 3) return;
    var x1 = x0 + len * Math.cos(ang), y1 = y0 - len * Math.sin(ang), hl = Math.min(14, len * 0.4);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - hl * 0.7 * Math.cos(ang), y1 + hl * 0.7 * Math.sin(ang)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - hl * Math.cos(ang - 0.42), y1 + hl * Math.sin(ang - 0.42)); ctx.lineTo(x1 - hl * Math.cos(ang + 0.42), y1 + hl * Math.sin(ang + 0.42)); ctx.closePath(); ctx.fill();
    if (label) { ctx.font = '700 12px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x1 + 16 * Math.cos(ang), y1 - 16 * Math.sin(ang)); }
  }
  function pushPointer(ev) {
    var r = CV.push.el.getBoundingClientRect(), x = ev.clientX - r.left - r.width / 2, y = r.height / 2 - (ev.clientY - r.top);
    var a = Math.atan2(y, x) * 180 / PI; if (a < 0) a += 180;   // a push and its reverse give the same picture, mirrored; keep 0-180
    UI.phi = Math.round(a * 2) / 2; $('k-phi').value = UI.phi; dirty = true;
  }
  function updateSplitReadouts() {
    var S = SP.S; if (!S) return;
    var c = AM.currents(S, UI.phi * PI / 180), none = c.charge < 1e-6;
    $('o-phi').textContent = fmt(UI.phi, 1) + '°';
    $('sp-charge').textContent = none ? '0' : fmt(c.charge, 4);
    if (none) { ['sp-part', 'sp-along', 'sp-side'].forEach(function (id) { $(id).textContent = '—'; }); $('sp-part-sub').textContent = ''; $('sp-side-sub').textContent = ''; }
    else {
      var part = (c.angDn - c.angUp) * 180 / PI;
      $('sp-part').textContent = fmt(Math.abs(part), 1) + '°';
      $('sp-part-sub').innerHTML = 'up at ' + fmt(c.angUp * 180 / PI, 1) + '°, down at ' + fmt(c.angDn * 180 / PI, 1) + '°';
      $('sp-along').textContent = sgn(c.spinAlong, 4);
      $('sp-side').textContent = sgn(c.spinSide, 4);
      $('sp-side-sub').textContent = fmt(100 * Math.abs(c.spinSide) / c.charge, 1) + '% of the charge flow';
    }
    var k = D.kind, note;
    if (none) note = 'No electron states at the Fermi level, so nothing flows. Move E<sub>F</sub> into a band.';
    else if (k === 'AFM') note = '<b>Antiferromagnet:</b> each spin conducts the same way, so up and down flow together and no spin current flows, whatever the push.';
    else if (k === 'AM') note = '<b>Altermagnet:</b> spin up conducts better along one axis and spin down along the other (σ↑ = diag(' + fmt(S.up[0], 3) + ', ' + fmt(S.up[3], 3) + '), σ↓ = diag(' + fmt(S.dn[0], 3) + ', ' + fmt(S.dn[3], 3) + ')). The charge goes straight along the push; the spins part. The sideways spin current goes as sin 2φ: largest on the diagonals, zero along the axes. A spin splitter with no magnetization.';
    else if (k === 'FM') note = '<b>Ferromagnet:</b> the two spins conduct differently but the same in every direction, so they flow together along the push. The spin current runs along the push, never sideways.';
    else note = '<b>Ferrimagnet:</b> a spin current along the push (from the s-wave part) and, with turned cages, a sideways one too (from the d-wave part).';
    if (SP.coarse) note += ' <i>(coarse grid while a knob moves)</i>';
    $('split-tab-note').innerHTML = note;
  }
  function drawDial() {
    var cv = CV.dial; if (!cv.fit() || !SP.S) return;
    var ctx = cv.ctx, w = cv.w, h = cv.h, S = SP.S, l = 40, r = 10, t = 14, b = 22;
    ctx.fillStyle = C.panel; ctx.fillRect(0, 0, w, h);
    var side = [], along = [], top = 0.05;
    for (var d = 0; d <= 180; d += 2) {
      var c = AM.currents(S, d * PI / 180), q = c.charge > 1e-6 ? 1 / c.charge : 0;
      side.push(100 * c.spinSide * q); along.push(100 * c.spinAlong * q);
      top = Math.max(top, Math.abs(100 * c.spinSide * q), Math.abs(100 * c.spinAlong * q));
    }
    top = Math.max(5, Math.ceil(top / 5) * 5);
    var X = function (d) { return l + d / 180 * (w - l - r); }, Y = function (v) { return t + (top - v) / (2 * top) * (h - t - b); };
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.fillStyle = C.tick; ctx.font = '600 10.5px Inter, sans-serif';
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    [-top, 0, top].forEach(function (v) { ctx.beginPath(); ctx.moveTo(l, Y(v)); ctx.lineTo(w - r, Y(v)); ctx.stroke(); ctx.fillText(fmt(v, 0) + '%', l - 5, Y(v)); });
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    [0, 45, 90, 135, 180].forEach(function (d) { ctx.fillText(d + '°', X(d), h - b + 5); });
    function line(arr, col, dash) { ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.setLineDash(dash); ctx.beginPath(); arr.forEach(function (v, i) { var x = X(2 * i), y = Y(v); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke(); ctx.setLineDash([]); }
    line(along, C.tick, [5, 4]); line(side, C.op, []);
    var c0 = AM.currents(S, UI.phi * PI / 180), q0 = c0.charge > 1e-6 ? 100 / c0.charge : 0;
    ctx.fillStyle = C.amber; ctx.beginPath(); ctx.arc(X(UI.phi), Y(c0.spinSide * q0), 4.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(X(UI.phi), Y(c0.spinAlong * q0), 3.5, 0, TAU); ctx.fill();
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.font = '600 11px Inter, sans-serif';
    ctx.fillStyle = C.op; ctx.fillText('spin flow sideways', l + 6, 2); ctx.fillStyle = C.tick; ctx.fillText('along', l + 132, 2);
  }

  /* ---------- the junction ---------- */
  var JN = { A: null, key: '', coarse: true, res: null, dots: [], acc: 0 };
  function projNow(fine) {
    var key = [V.mB, V.delta, V.J, V.tbar, V.EF, UI.eta].join(',') + (fine ? 'f' : 'c');
    if (JN.key !== key) {
      JN.A = AM.projected(D.P, V.EF, UI.eta, 0.15, fine ? 401 : 161);
      JN.res = AM.junction(JN.A); JN.key = key; JN.coarse = !fine;
      var top = 0; for (var p = 0; p < JN.A.up.length; p++) top = Math.max(top, JN.A.up[p], JN.A.dn[p]);
      JN.top = top;
    }
    return JN.A;
  }
  function jImage(name, fu, fd) {
    var A = JN.A, n = A.n, o = offscreen(name, n), data = o.img.data, s = 1 / (0.35 * JN.top || 1);
    var up = RGB.up, dn = RGB.dn, bg = [13, 15, 18];
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var p = j * n + i, u = Math.min(1, fu(p) * s), d = Math.min(1, fd(p) * s), rest = 1 - Math.min(1, u + d), q = ((n - 1 - j) * n + i) * 4;
      data[q] = Math.min(255, u * up[0] + d * dn[0] + rest * bg[0]);
      data[q + 1] = Math.min(255, u * up[1] + d * dn[1] + rest * bg[1]);
      data[q + 2] = Math.min(255, u * up[2] + d * dn[2] + rest * bg[2]);
      data[q + 3] = 255;
    }
    o.ctx.putImageData(o.img, 0, 0);
    return o.c;
  }
  function drawJMap(cv, img, label) {
    if (!cv.fit()) return;
    var ctx = cv.ctx, Z = zone(cv);
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, cv.w, cv.h);
    ctx.imageSmoothingEnabled = true; ctx.drawImage(img, Z.x0, Z.y0, Z.z, Z.z);
    ctx.strokeStyle = 'rgba(110,118,129,.8)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(Z.x0, Z.y0); ctx.lineTo(Z.x0 + Z.z, Z.y0 + Z.z); ctx.moveTo(Z.x0, Z.y0 + Z.z); ctx.lineTo(Z.x0 + Z.z, Z.y0); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = C.frame; ctx.lineWidth = 1.2; ctx.strokeRect(Z.x0, Z.y0, Z.z, Z.z);
    if (label) { ctx.fillStyle = C.sub; ctx.font = '600 11.5px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(label, cv.w / 2, Z.y0 - 2); }
  }
  function drawJunction() {
    var A = JN.A; if (!A) return;
    var w2 = UI.jw, au = A.up, ad = A.dn;
    var f2u = function (p) { return (1 - w2) * au[p] + w2 * ad[p]; }, f2d = function (p) { return (1 - w2) * ad[p] + w2 * au[p]; };
    drawJMap(CV.j1, jImage('j1', function (p) { return au[p]; }, function (p) { return ad[p]; }), '');
    drawJMap(CV.j2, jImage('j2', f2u, f2d), '');
    drawJMap(CV.jc, jImage('jc', function (p) { return Math.sqrt(au[p] * f2u(p)); }, function (p) { return Math.sqrt(ad[p] * f2d(p)); }), '');
    var r = JN.res, tmr = r.TMR, el = $('j-tmr');
    if (!isFinite(tmr) || r.GP < 1e-12) { el.textContent = '—'; $('j-tmr-sub').textContent = 'no states at the Fermi level'; $('j-ratio').textContent = '—'; }
    else {
      el.textContent = tmr > 1e6 ? '> 100,000,000%' : group(100 * tmr) + '%';
      var k = D.kind;
      $('j-tmr-sub').textContent = Math.abs(tmr) < 5e-4 ? 'the two spins tunnel alike: reversing changes nothing' : 'at η = ' + fmt(UI.eta, 3) + ' t' + (JN.coarse ? ' (coarse grid while a knob moves)' : '');
      $('j-ratio').textContent = fmt(r.GAP / r.GP, 3);
    }
    $('o-eta').textContent = fmt(UI.eta, 3) + ' t';
  }
  function drawStrip(now, dt) {
    var cv = CV.jstrip; if (!cv.fit() || !JN.res) return;
    var ctx = cv.ctx, w = cv.w, h = cv.h, r = JN.res;
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
    var xl0 = 12, xb0 = w * 0.44, xb1 = w * 0.56, xr1 = w - 12, y0 = 22, y1 = h - 14;
    ctx.fillStyle = '#23272e'; ctx.fillRect(xl0, y0, xb0 - xl0, y1 - y0); ctx.fillRect(xb1, y0, xr1 - xb1, y1 - y0);
    ctx.fillStyle = '#3b3f47'; ctx.fillRect(xb0, y0, xb1 - xb0, y1 - y0);
    ctx.fillStyle = C.tick; ctx.font = '600 11px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText('electrode 1', (xl0 + xb0) / 2, 4); ctx.fillText('barrier', (xb0 + xb1) / 2, 4);
    ctx.fillText('electrode 2' + (UI.jw > 0.5 ? ', order reversed' : ''), (xb1 + xr1) / 2, 4);
    // the magnetic order: A, B moments in a row
    function moments(xa, xb, flip) {
      var nA = 5, mB = V.mB;
      for (var i = 0; i < nA * 2; i++) {
        var x = xa + (i + 0.5) * (xb - xa) / (nA * 2), m = (i % 2 ? mB : 1) * flip, y = (y0 + y1) / 2, L = 13 * Math.abs(m);
        if (L < 1.5) continue;
        var col = m > 0 ? C.up : C.dn, s = m > 0 ? -1 : 1;
        ctx.strokeStyle = rgba(col, 0.55); ctx.fillStyle = rgba(col, 0.55); ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(x, y - s * L); ctx.lineTo(x, y + s * (L - 5)); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, y + s * L); ctx.lineTo(x - 4, y + s * (L - 6)); ctx.lineTo(x + 4, y + s * (L - 6)); ctx.closePath(); ctx.fill();
      }
    }
    moments(xl0, xb0, 1); moments(xb1, xr1, 1 - 2 * UI.jw);
    // tunnelling electrons, at a rate in proportion to the conductance
    var GPw = r.GP, GAPw = r.GAP, G = (1 - UI.jw) * GPw + UI.jw * GAPw, rate = GPw > 1e-12 ? 10 * G / GPw : 0;
    var su = 0, sd = 0, A = JN.A;
    if (A) { for (var p = 0; p < A.up.length; p += 7) { var u2 = (1 - UI.jw) * A.up[p] + UI.jw * A.dn[p], d2 = (1 - UI.jw) * A.dn[p] + UI.jw * A.up[p]; su += A.up[p] * u2; sd += A.dn[p] * d2; } }
    var pu = su + sd > 0 ? su / (su + sd) : 0.5;
    if (!reduceMotion) {
      JN.acc += rate * dt;
      while (JN.acc >= 1) { JN.acc -= 1; JN.dots.push({ x: xl0 + Math.random() * (xb0 - xl0) * 0.5, y: y0 + 8 + Math.random() * (y1 - y0 - 16), s: Math.random() < pu ? 1 : -1 }); }
      JN.dots.forEach(function (d) { d.x += 150 * dt; });
      JN.dots = JN.dots.filter(function (d) { return d.x < xr1 - 4; });
    }
    JN.dots.forEach(function (d) {
      var a = d.x > xr1 - 60 ? (xr1 - d.x) / 60 : 1;
      ctx.fillStyle = rgba(d.s > 0 ? C.up : C.dn, 0.95 * a); ctx.beginPath(); ctx.arc(d.x, d.y, 4, 0, TAU); ctx.fill();
    });
  }

  /* ---------- readouts ---------- */
  var symKey = '';
  function updateReadouts() {
    KEYS.forEach(function (k) {
      if (document.activeElement !== knob[k]) knob[k].value = V[k];
      out[k].textContent = fmt(V[k], DEC[k]) + (k === 'J' || k === 'tbar' || k === 'EF' ? ' t' : '');
    });
    $('fs-ef').innerHTML = 'E<sub>F</sub> = ' + fmt(V.EF, 2) + ' t';
    var k = D.kind, flip = D.flipOps > 0, cnt = D.cnt, M = cnt.up - cnt.dn;
    $('badge').innerHTML = '<b>' + KIND_NAME[k] + '</b>' + (flip ? 'M = 0 by symmetry' : 'M ≠ 0');
    document.querySelectorAll('#presets button').forEach(function (b) {
      var P = AM.PRESETS[b.dataset.preset], on = Math.abs(V.mB - P.mB) < 1e-6 && Math.abs(V.delta - P.delta) < 1e-6;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $('st-up').textContent = fmt(cnt.up, 4); $('st-dn').textContent = fmt(cnt.dn, 4);
    $('st-m').textContent = Math.abs(M) < 5e-9 ? '0' : sgn(M, 4);
    $('st-m-sub').innerHTML = flip ? 'μ<sub>B</sub> per cell: zero by symmetry (n↑ = n↓)' : 'μ<sub>B</sub> per cell, n↑ − n↓ of the electrons';
    var H = D.harm[0], shape, sub;
    if (H.max < 1e-9) { shape = 'none'; sub = 'E↑ = E↓ at every k'; }
    else if (Math.abs(H.d) < 1e-6 && Math.abs(H.dxy) < 1e-6) { shape = 's-wave'; sub = 'the same split everywhere: ' + sgn(H.s, 2) + ' t'; }
    else if (Math.abs(H.s) < 1e-6) { shape = 'd-wave'; sub = 'up to ±' + fmt(H.max, 2) + ' t; zero on the diagonals'; }
    else { shape = 's + d'; sub = 's part ' + sgn(H.s, 2) + ' t, d part ' + sgn(H.d, 2) + ' t'; }
    $('st-shape').innerHTML = shape + ' <small>lower band</small>';
    $('st-shape-sub').textContent = sub;
    var note = '';
    if (k === 'FM') note = '<b>Ferromagnet.</b> Every spin-up state sits ' + fmt(2 * Math.abs(D.P.J * (D.P.mA + D.P.mB) / 2), 2) + ' t below its spin-down twin, at every k: an s-wave split. More electrons are spin up than down, so the magnet carries a magnetization. No operation with a spin flip survives.';
    else if (k === 'AFM') note = '<b>Antiferromagnet.</b> Shift the crystal by half a diagonal and flip every spin, and it lands on itself. So E↑(k) = E↓(k) at every k: the two Fermi surfaces coincide, and the moments cancel.';
    else if (k === 'AM') note = '<b>Altermagnet.</b> The half shift no longer works: it would carry A’s cages onto B’s, turned the wrong way. But a 90° turn about an empty edge centre, plus a flip, still does. So E↑(k) = E↓(Rk): each spin’s Fermi surface is the other’s turned by 90°. Equal numbers of up and down electrons, M = 0, yet the bands are split, except on the diagonals, which the diagonal glide (with a flip) leaves in place.';
    else note = '<b>Ferrimagnet.</b> Opposite moments of different sizes: no operation can carry one onto the other, so nothing with a spin flip survives. The split has an s-wave part' + (Math.abs(V.delta) > 1e-9 ? ' and, with turned cages, a d-wave part; the nodal lines bend off the diagonals.' : '.');
    $('takeaway').innerHTML = note;
    var fsn = 'Spin up holds ' + fmt(cnt.up, 4) + ' electrons per cell, spin down ' + fmt(cnt.dn, 4) + '.';
    if (k === 'AM') fsn += ' Same area: one surface is the other turned by 90°.';
    else if (k === 'AFM') fsn += ' The surfaces coincide.';
    $('fs-note').textContent = fsn;
    var NL = nodalLines(), Hb = D.harm[UI.band], sn;
    if (Hb.max < 1e-9) sn = 'No split: up and down share every energy.';
    else if (!NL.length) sn = 'The same sign everywhere (largest ' + fmt(Hb.max, 2) + ' t): no nodal lines.';
    else sn = 'Coral where spin up lies lower, blue where spin down does (full colour at ±2 t). Violet: nodal lines, where E↑ = E↓.';
    $('split-note').textContent = sn;
    // symmetry table
    var key = D.sym.map(function (s) { return (s.keep ? 1 : 0) + '' + (s.flip ? 1 : 0); }).join('');
    if (key !== symKey) {
      symKey = key;
      D.sym.forEach(function (s, i) {
        var kb = $('sym-' + i + '-1'), fb = $('sym-' + i + '--1');
        kb.className = 'sym-cell' + (s.keep ? ' is-kept' : ''); kb.textContent = s.keep ? '✓ kept' : '·';
        fb.className = 'sym-cell' + (s.flip ? ' is-kept' : ''); fb.textContent = s.flip ? '✓ kept' : '·';
        kb.setAttribute('aria-label', OPNAME[i] + ', spin kept: ' + (s.keep ? 'a symmetry' : 'not a symmetry') + '. Press to watch.');
        fb.setAttribute('aria-label', OPNAME[i] + ', spin flipped: ' + (s.flip ? 'a symmetry' : 'not a symmetry') + '. Press to watch.');
      });
      var nk = D.sym.filter(function (s) { return s.keep; }).length, nf = D.flipOps, sum;
      if (k === 'AFM') sum = '<b>' + nk + ' kept with the spin, ' + nf + ' with a flip.</b> The shift by half a diagonal is among the flips, and a shift does nothing to k: so E↑(k) = E↓(k) everywhere.';
      else if (k === 'AM') sum = '<b>' + nk + ' kept with the spin, ' + nf + ' with a flip.</b> The flips are the turns about empty edge centres and the mirrors between atoms: no shift, no inversion. Each relates E↑ at k to E↓ at a turned or mirrored k, so the split changes sign from one axis to the other and vanishes where the mirror leaves k in place.';
      else if (k === 'FM') sum = '<b>' + nk + ' kept with the spin, none with a flip.</b> Nothing relates up to down: the spins are split at every k.';
      else sum = '<b>' + nk + ' kept with the spin, none with a flip.</b> Unequal moments cannot be swapped, so up and down are unrelated and the magnet carries a moment.';
      $('sym-sum').innerHTML = sum;
    }
  }

  /* ---------- knobs, presets, tabs ---------- */
  function setKnob(k, x, fromUser) {
    V[k] = x;
    if (fromUser) { tween = null; if (sweep) stopSweep(); opAnim = null; }
    lastMove = performance.now(); dirty = true;
  }
  KEYS.forEach(function (k) {
    knob[k].addEventListener('input', function () { setKnob(k, parseFloat(knob[k].value), true); });
  });
  function tweenTo(target, dur) {
    var from = {}; KEYS.forEach(function (k) { from[k] = V[k]; });
    var to = {}; KEYS.forEach(function (k) { to[k] = target[k] != null ? target[k] : V[k]; });
    opAnim = null;
    if (reduceMotion || !dur) { KEYS.forEach(function (k) { V[k] = to[k]; }); tween = null; lastMove = performance.now(); dirty = true; return; }
    tween = { from: from, to: to, t0: performance.now(), dur: dur * 1000 };
  }
  document.querySelectorAll('#presets button').forEach(function (b) {
    b.addEventListener('click', function () { if (sweep) stopSweep(); tweenTo(AM.PRESETS[b.dataset.preset], 1.3); });
  });
  function setTab(t) {
    UI.tab = t;
    document.querySelectorAll('#tabs button').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.tab === t ? 'true' : 'false'); });
    $('view-bands').hidden = t !== 'bands'; $('view-split').hidden = t !== 'split'; $('view-junction').hidden = t !== 'junction';
    dirty = true; settledKey = '';
  }
  document.querySelectorAll('#tabs button').forEach(function (b) { b.addEventListener('click', function () { setTab(b.dataset.tab); }); });
  document.querySelectorAll('#mapband button').forEach(function (b) {
    b.addEventListener('click', function () {
      UI.band = +b.dataset.band; document.querySelectorAll('#mapband button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); dirty = true;
    });
  });
  // sweeps
  var SWEEP = { delta: { lo: -0.6, hi: 0.6, T: 8 }, mB: { lo: -1, hi: 1, T: 9 }, EF: { lo: -5.6, hi: 2.4, T: 11 } };
  function startSweep() {
    var s = SWEEP[UI.sweepKey], c = (s.lo + s.hi) / 2, a = (s.hi - s.lo) / 2, x = clamp((V[UI.sweepKey] - c) / a, -1, 1);
    sweep = { key: UI.sweepKey, c: c, a: a, T: s.T, ph0: Math.asin(x), t0: performance.now() };
    opAnim = null; tween = null;
    $('play').textContent = '❚❚ Pause';
  }
  function stopSweep() { sweep = null; $('play').textContent = '▶ Play'; lastMove = performance.now(); }
  $('play').addEventListener('click', function () { if (sweep) stopSweep(); else startSweep(); });
  document.querySelectorAll('#sweep button').forEach(function (b) {
    b.addEventListener('click', function () {
      UI.sweepKey = b.dataset.sweep;
      document.querySelectorAll('#sweep button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      if (sweep) startSweep();
    });
  });
  // operations
  document.querySelectorAll('.op-btn[data-op]').forEach(function (b) { b.addEventListener('click', function () { startOp(+b.dataset.op, +b.dataset.spin); }); });
  (function () {
    var sel = $('op-select');
    AM.OPS.forEach(function (op, i) {
      [1, -1].forEach(function (sp) { var o = document.createElement('option'); o.value = i + ',' + sp; o.textContent = OPNAME[i] + (sp < 0 ? ' + flip' : ', spin kept'); sel.appendChild(o); });
    });
    sel.addEventListener('change', function () { if (!sel.value) return; var v = sel.value.split(','); startOp(+v[0], +v[1]); sel.value = ''; });
    // the symmetry table
    var tb = document.querySelector('#sym-table tbody'), html = '';
    AM.OPS.forEach(function (op, i) {
      if (i === 0) html += '<tr class="grp"><td colspan="3">About an atom</td></tr>';
      if (i === 8) html += '<tr class="grp"><td colspan="3">With a shift by half a diagonal (A ↔ B)</td></tr>';
      html += '<tr><td>' + OPNAME[i] + '</td><td class="c"><button type="button" class="sym-cell" id="sym-' + i + '-1" data-op="' + i + '" data-spin="1"></button></td>' +
        '<td class="c"><button type="button" class="sym-cell" id="sym-' + i + '--1" data-op="' + i + '" data-spin="-1"></button></td></tr>';
    });
    tb.innerHTML = html;
    tb.addEventListener('click', function (e) { var b = e.target.closest('.sym-cell'); if (b) startOp(+b.dataset.op, +b.dataset.spin); });
  })();
  // spin splitter controls
  $('k-phi').value = UI.phi;
  $('k-phi').addEventListener('input', function () { UI.phi = parseFloat($('k-phi').value); dirty = true; });
  var pushDrag = false;
  CV.push.el.addEventListener('pointerdown', function (e) { pushDrag = true; CV.push.el.setPointerCapture(e.pointerId); pushPointer(e); });
  CV.push.el.addEventListener('pointermove', function (e) { if (pushDrag) pushPointer(e); });
  CV.push.el.addEventListener('pointerup', function () { pushDrag = false; });
  // junction controls
  function etaToSlider(e) { return Math.round(1000 * Math.log(e / 0.005) / Math.log(20)); }
  function sliderToEta(v) { return 0.005 * Math.pow(20, v / 1000); }
  $('k-eta').value = etaToSlider(UI.eta);
  $('k-eta').addEventListener('input', function () { UI.eta = Math.round(sliderToEta(+$('k-eta').value) * 10000) / 10000; lastMove = performance.now(); dirty = true; });
  var jTween = null;
  function setJmode(m) {
    UI.jmode = m;
    document.querySelectorAll('#jmode button').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.jmode === m ? 'true' : 'false'); });
    jTween = { from: UI.jw, to: m === 'AP' ? 1 : 0, t0: performance.now() };
    if (reduceMotion) { UI.jw = jTween.to; jTween = null; }
    dirty = true;
  }
  document.querySelectorAll('#jmode button').forEach(function (b) { b.addEventListener('click', function () { setJmode(b.dataset.jmode); }); });
  var JP = { AFM: { mB: -1, delta: 0, J: 1, tbar: 0.4, EF: -1 }, AM: { mB: -1, delta: 0.4, J: 1, tbar: 0.4, EF: -1 }, ENG: { mB: -1, delta: 0.4, J: 1, tbar: 0.2, EF: 0.6 } };
  document.querySelectorAll('[data-jp]').forEach(function (b) { b.addEventListener('click', function () { if (sweep) stopSweep(); UI.eta = 0.02; $('k-eta').value = etaToSlider(0.02); tweenTo(JP[b.dataset.jp], 1.2); }); });
  // bands: hover and drag the Fermi level
  ['down', 'move', 'up', 'leave'].forEach(function (t) {
    CV.bands.el.addEventListener('pointer' + t, function (e) { if (t === 'down' && sweep) stopSweep(); if (t === 'down') { tween = null; opAnim = null; } bandsPointer(e, t); });
  });
  // the zone maps: hover shows k
  [CV.fs, CV.split].forEach(function (cv) {
    cv.el.addEventListener('pointermove', function (e) {
      var r = cv.el.getBoundingClientRect(), Z = zone({ w: r.width, h: r.height }), x = e.clientX - r.left, y = e.clientY - r.top;
      var kx = (x - Z.x0) / Z.z * TAU - PI, ky = PI - (y - Z.y0) / Z.z * TAU;
      if (Math.abs(kx) > PI || Math.abs(ky) > PI) { UI.hover = null; $('bands-read').textContent = ''; dirty = true; return; }
      UI.hover = [kx, ky];
      var eu = AM.bands(kx, ky, 1, D.P), ed = AM.bands(kx, ky, -1, D.P);
      $('bands-read').innerHTML = 'k = (' + fmt(kx / PI, 2) + 'π, ' + fmt(ky / PI, 2) + 'π) · E↑ − E↓ = ' + sgn(eu[0] - ed[0], 3) + ' t (lower), ' + sgn(eu[1] - ed[1], 3) + ' t (upper)';
      dirty = true;
    });
    cv.el.addEventListener('pointerleave', function () { UI.hover = null; $('bands-read').textContent = ''; dirty = true; });
  });
  // predictions
  document.querySelectorAll('.predict__load').forEach(function (b) {
    b.addEventListener('click', function () {
      var L = JSON.parse(b.dataset.load);
      if (sweep) stopSweep();
      if (L.tab) setTab(L.tab);
      if (L.phi != null) { UI.phi = L.phi; $('k-phi').value = L.phi; }
      if (L.eta != null) { UI.eta = L.eta; $('k-eta').value = etaToSlider(L.eta); }
      tweenTo(L, 1.2);
      $('stage').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    });
  });

  /* ---------- the loop ---------- */
  var tPrev = performance.now(), visible = true;
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe($('stage'));
  if ('ResizeObserver' in window) new ResizeObserver(function () { dirty = true; }).observe($('stage'));
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - tPrev) / 1000); tPrev = now;
    var moved = false;
    if (tween) {
      var p = clamp((now - tween.t0) / tween.dur, 0, 1), e = ease(p);
      KEYS.forEach(function (k) { V[k] = tween.from[k] + (tween.to[k] - tween.from[k]) * e; });
      if (p >= 1) { KEYS.forEach(function (k) { V[k] = tween.to[k]; }); tween = null; }
      moved = true;
    }
    if (sweep) {
      var x = sweep.c + sweep.a * Math.sin(sweep.ph0 + TAU * (now - sweep.t0) / 1000 / sweep.T);
      V[sweep.key] = Math.round(x * 1000) / 1000; moved = true;
    }
    if (jTween) { var q = clamp((now - jTween.t0) / 700, 0, 1); UI.jw = jTween.from + (jTween.to - jTween.from) * ease(q); if (q >= 1) jTween = null; dirty = true; }
    if (moved) { lastMove = now; dirty = true; }
    var fineNow = now - lastMove > 160 && !tween && !sweep && !dragEF;
    var heavyKey = [V.mB, V.delta, V.J, V.tbar, V.EF, UI.eta, UI.tab].join(',');
    if (fineNow && settledKey !== heavyKey) { settledKey = heavyKey; dirty = true; }
    if (!visible && !dirty) return;
    if (dirty) {
      compute();
      updateReadouts();
    }
    if (UI.tab === 'bands') {
      if (dirty || opAnim) { drawCrystal(now); drawFS(now, CV.fs, false); }
      if (dirty) { drawSplit(); drawBands(); }
    } else if (UI.tab === 'split') {
      if (dirty) { sigmaNow(fineNow); drawFS(now, CV.vel, true); drawDial(); updateSplitReadouts(); }
      drawPush(now, dt);
    } else {
      if (dirty) { projNow(fineNow); drawJunction(); }
      drawStrip(now, dt);
    }
    dirty = false;
  }

  function start() {
    KEYS.forEach(function (k) { knob[k].value = V[k]; });
    setTab(UI.tab);
    setJmode(UI.jmode); UI.jw = UI.jmode === 'AP' ? 1 : 0; jTween = null;
    compute(); updateReadouts();
    requestAnimationFrame(function (t) { tPrev = t; frame(t); });
    if (intro) setTimeout(function () { if (!tween && !sweep && V.delta === 0) tweenTo({ delta: 0.4 }, 2.6); }, 700);
    // the notebook's size, for the download button
    fetch('altermagnet.ipynb', { method: 'HEAD' }).then(function (r) {
      var n = +r.headers.get('content-length'); if (n) $('nb-size').textContent = '.ipynb · ' + Math.round(n / 1024) + ' KB';
    }).catch(function () {});
  }
  start();
})();
