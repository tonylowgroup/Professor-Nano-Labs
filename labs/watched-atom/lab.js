/* A Watched Atom · the page
   Two stages, drawn like the video (coral = level 1, the start; blue = level 2, changed; amber = a check).
   The first runs the 1990 NIST experiment: a crowd of ions turned by a radio wave in 256 ms and checked n times (or watched
   steadily at rate gamma), with the trap, the arrow, the fraction changed over time, each ion's record, Itano's table and the
   steady-watching curve. The second is a decay in a made-up spectrum, slowed or sped up by checks every tau.
   The physics is in model.js (window.WA). */
(function () {
  'use strict';
  var C = {
    bg: '#17191d', panel: '#1d2025', start: '#f2677a', changed: '#4da3ff', check: '#ffb547', white: '#f4f4f5', sub: '#d9dbe0',
    tick: '#8b909a', grid: '#2a2e34', frame: '#3a3f47', dim: '#5b616b', glow: '#ff5a1a', hot: '#ffe6dc', violet: '#b392f0', rim: '#5c6470'
  };
  var PI = Math.PI, TAU = 2 * PI, T = WA.T, OM = WA.OM;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NLIST = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192, 256];
  var CROWDS = [200, 1000, 2000, 5000], SPEEDS = [4, 8, 16, 32], DSPEEDS = [4, 8, 16, 32];
  var ROWS = 16, SNAP = 260, FLASH = 320;
  var START = { mode: 'pulsed', ni: 5, lg: Math.log10(62.5), crowd: 3, speed: 1, lr: 0, wa: 0, dspeed: 1 };
  var S = { mode: START.mode, ni: START.ni, lg: START.lg, crowd: START.crowd, speed: START.speed, seed: 1, follow: 0,
            running: false, t: 0, k: 0, done: false, lr: START.lr, wa: START.wa, dspeed: START.dspeed, drun: false, dt: 0, ddone: false };

  function $(id) { return document.getElementById(id); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function hex(h) { if (typeof h !== 'string') return h; return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function rgba(c, a) { var v = hex(c); return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + a + ')'; }
  function mixA(c1, c2, f) { var a = hex(c1), b = hex(c2); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }   // colours as '#rrggbb' or [r, g, b]
  function mix(c1, c2, f) { var m = mixA(c1, c2, f); return 'rgb(' + Math.round(m[0]) + ',' + Math.round(m[1]) + ',' + Math.round(m[2]) + ')'; }
  function fmt(x, n) { var s = x.toFixed(n); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }
  function group(x) { return Math.round(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function pct(x, d) {
    if (d === undefined) d = Math.abs(x) < 0.0995 ? 1 : 0;
    var s = (100 * x).toFixed(d); if (d && /\.0$/.test(s) && Math.abs(x) >= 0.0995) s = s.slice(0, -2);
    return s.replace('-', '−') + '%';
  }
  function ease(f) { f = clamp(f, 0, 1); return f * f * (3 - 2 * f); }
  function nOf() { return NLIST[S.ni]; }
  function gOf() { return Math.pow(10, S.lg); }
  function num(x) { return Math.abs(x - Math.round(x)) < 0.05 ? String(Math.round(x)) : fmt(x, x < 10 ? 1 : 0); }
  function gWord(g) { return g >= 100 ? group(g) : g >= 10 ? fmt(g, g % 1 ? 1 : 0) : fmt(g, 1); }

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
  ['trap', 'dial', 'time', 'rec', 'table', 'steady', 'spec', 'rate', 'left'].forEach(function (k) { CV[k] = new Cv('cv-' + k); });

  /* ---------- drawing helpers ---------- */
  function font(size, weight) { return (weight || 600) + ' ' + size + 'px Inter, system-ui, sans-serif'; }
  function text(ctx, s, x, y, size, col, weight, align, base) {
    ctx.font = font(size, weight); ctx.fillStyle = col; ctx.textAlign = align || 'left'; ctx.textBaseline = base || 'middle'; ctx.fillText(s, x, y);
  }
  function htext(ctx, s, x, y, size, col, weight, align, base) {      // text with a dark halo, for labels over curves
    ctx.font = font(size, weight); ctx.textAlign = align || 'left'; ctx.textBaseline = base || 'middle';
    ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = C.panel; ctx.strokeText(s, x, y); ctx.fillStyle = col; ctx.fillText(s, x, y);
  }
  function line(ctx, x0, y0, x1, y1, col, w, dash) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]);
  }
  function disc(ctx, x, y, r, col) { if (!(r > 0)) return; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  function ring(ctx, x, y, r, col, w) { if (!(r > 0)) return; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); }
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
  // a plot box: margins, axes, ticks
  function Box(cv, l, r, t, b) { this.cv = cv; this.x0 = l; this.x1 = cv.w - r; this.y0 = t; this.y1 = cv.h - b; }
  Box.prototype.X = function (u) { return this.x0 + (this.x1 - this.x0) * u; };
  Box.prototype.Y = function (v) { return this.y1 - (this.y1 - this.y0) * v; };
  Box.prototype.frame = function (xticks, yticks, xlab, ylab) {
    var ctx = this.cv.ctx, self = this;
    ctx.fillStyle = '#191b1f'; ctx.fillRect(this.x0, this.y0, this.x1 - this.x0, this.y1 - this.y0);
    yticks.forEach(function (t) { var y = self.Y(t[0]); line(ctx, self.x0, y, self.x1, y, C.grid, 1); text(ctx, t[1], self.x0 - 5, y, 11, C.tick, 600, 'right'); });
    xticks.forEach(function (t, k) { var x = self.X(t[0]), e = k === xticks.length - 1 && t[0] > 0.97; line(ctx, x, self.y1, x, self.y1 + 4, C.tick, 1); text(ctx, t[1], e ? x + 4 : x, self.y1 + 6, 11, C.tick, 600, e ? 'right' : 'center', 'top'); });
    line(ctx, this.x0, this.y1, this.x1, this.y1, C.frame, 1.2); line(ctx, this.x0, this.y0, this.x0, this.y1, C.frame, 1.2);
    if (xlab) text(ctx, xlab, (this.x0 + this.x1) / 2, this.cv.h - 3, 11.5, C.sub, 600, 'center', 'bottom');
    if (ylab) { ctx.save(); ctx.translate(11, (this.y0 + this.y1) / 2); ctx.rotate(-PI / 2); text(ctx, ylab, 0, 0, 11.5, C.sub, 600, 'center'); ctx.restore(); }
  };
  var PCT_TICKS = [[0, '0'], [0.25, '25%'], [0.5, '50%'], [0.75, '75%'], [1, '100%']];

  /* ======================================================================
     The ions
     ====================================================================== */
  var I = { N: 0 }, R = null, curve = [], meas = [], rows = [], snaps = { ion: null, crowd: null }, flashAt = -1e9, trail = [];
  var runsP = {}, runsS = [], followFrom = 0, lastRun = null;
  function setupIons() {
    var N = CROWDS[S.crowd];
    I = { N: N, th0: new Float64Array(N), t0: new Float64Array(N), last: new Int8Array(N), nchk: new Int32Array(N), ever: new Uint8Array(N),
          next: new Float64Array(N), x: new Float32Array(N), y: new Float32Array(N) };
    var ga = PI * (3 - Math.sqrt(5));
    for (var i = 0; i < N; i++) { var r = Math.sqrt((i + 0.5) / N), a = i * ga; I.x[i] = r * Math.cos(a); I.y[i] = r * Math.sin(a); }
    // the record rows: the followed ion first, then fifteen spread through the crowd
    rows = [];
    for (var k = 1; k < ROWS; k++) rows.push(Math.floor((k - 0.5) / (ROWS - 1) * N));
    if (S.follow >= N) S.follow = Math.floor(N * 0.37);
  }
  function resetRun() {
    R = WA.rng(S.seed * 7919 + 17);
    var g = gOf();
    for (var i = 0; i < I.N; i++) {
      I.th0[i] = 0; I.t0[i] = 0; I.last[i] = -1; I.nchk[i] = 0; I.ever[i] = 0;
      I.next[i] = -Math.log(1 - R()) / g;
    }
    S.t = 0; S.k = 0; S.done = false; curve = [[0, 0]]; meas = []; trail = [[0, 1]]; snaps = { ion: null, crowd: null }; flashAt = -1e9;
    recs = {}; rowList().forEach(function (i) { recs[i] = []; }); followFrom = 0;
  }
  var recs = {};
  function rowList() { var L = [S.follow]; rows.forEach(function (i) { if (i !== S.follow) L.push(i); }); return L.slice(0, ROWS); }
  function angle(i, t) { return I.th0[i] + OM * (t - I.t0[i]); }
  function vec(i, t) { var a = angle(i, t); return [Math.sin(a), Math.cos(a)]; }
  function crowdVec(t) {
    var sx = 0, sz = 0, N = I.N;
    for (var i = 0; i < N; i++) { var a = I.th0[i] + OM * (t - I.t0[i]); sx += Math.sin(a); sz += Math.cos(a); }
    return [sx / N, sz / N];
  }
  function checkIon(i, t, now) {
    var before = i === S.follow ? vec(i, t) : null;
    var up = WA.check({ th0: I.th0[i], t0: I.t0[i], n: 0 }, t, R()) ? 1 : 0;
    I.th0[i] = up ? 0 : PI; I.t0[i] = t; I.nchk[i]++; I.last[i] = up ? 0 : 1; if (!up) I.ever[i] = 1;
    if (recs[i]) recs[i].push(t, up ? 0 : 1);
    if (before) { var after = vec(i, t); snaps.ion = { at: now, dx: before[0] - after[0], dz: before[1] - after[1] }; }
  }
  // a check of the whole crowd at time t (pulsed mode, and the final check of steady watching)
  function checkAll(t, now) {
    var b = crowdVec(t);
    for (var i = 0; i < I.N; i++) checkIon(i, t, now);
    var a = crowdVec(t), ch = 0;
    for (var j = 0; j < I.N; j++) ch += I.last[j];
    meas.push([t, ch / I.N]);
    snaps.crowd = { at: now, dx: b[0] - a[0], dz: b[1] - a[1] };
    trail.push([b[0], b[1]], [a[0], a[1]]);
    flashAt = now;
  }
  function advance(tNew, now) {
    tNew = Math.min(T, tNew);
    if (S.mode === 'pulsed') {
      var n = nOf();
      while (S.k < n && (S.k + 1) * T / n <= tNew + 1e-12) { S.k++; checkAll(S.k === n ? T : S.k * T / n, now); }
    } else {
      var g = gOf(), any = false;
      for (var i = 0; i < I.N; i++) {
        while (I.next[i] <= tNew && I.next[i] < T) { checkIon(i, I.next[i], now); I.next[i] += -Math.log(1 - R()) / g; any = true; }
      }
      if (any) flashAt = Math.max(flashAt, now - FLASH * 0.55);
      if (tNew >= T && !S.done) checkAll(T, now);
    }
    S.t = tNew;
    var cv = crowdVec(S.t);
    curve.push([S.t, 0.5 * (1 - cv[1])]);
    if (S.mode === 'steady' || !trail.length || S.t > 0) trail.push([cv[0], cv[1]]);
    if (trail.length > 6000) trail = trail.filter(function (p, k) { return k % 2 === 0; });
    if (S.t >= T && !S.done) finish();
  }
  function finish() {
    S.done = true; S.running = false; syncRun();
    var ch = 0; for (var i = 0; i < I.N; i++) ch += I.last[i];
    var f = ch / I.N;
    lastRun = { mode: S.mode, n: nOf(), g: gOf(), f: f, N: I.N };
    if (S.mode === 'pulsed') { var n = nOf(); (runsP[n] = runsP[n] || []).push(f); }
    else runsS.push([gOf(), f]);
    stillKey = '';
  }
  function runToEnd(now) { advance(T, now); }
  function counts() {
    var c = [0, 0, 0], nl = 0;      // [not yet checked, found start, found changed], never left
    for (var i = 0; i < I.N; i++) { c[I.last[i] + 1]++; if (I.nchk[i] && !I.ever[i]) nl++; }
    return { none: c[0], start: c[1], changed: c[2], never: nl };
  }

  /* ---------- the trap ---------- */
  var NB = 24;
  function trapGeom(cv) { var R0 = Math.min(cv.w, cv.h - 26) * 0.43; return { cx: cv.w / 2, cy: (cv.h - 26) / 2 + 4, R: R0, dot: Math.max(1.0, 0.46 * R0 * Math.sqrt(PI / I.N)) }; }
  function drawTrap(now) {
    var cv = CV.trap; if (!cv.fit()) return; var ctx = cv.ctx, G = trapGeom(cv), N = I.N;
    var fl = S.mode === 'steady' && S.running ? 0.55 : clamp(1 - (now - flashAt) / FLASH, 0, 1);
    if (S.mode === 'steady' && !S.running && !S.done && S.t === 0) fl = 0;
    // the trap's electrodes, faintly
    ring(ctx, G.cx, G.cy, G.R + 10, '#2b2f36', 6);
    // the check laser: an amber sheet through the crowd
    if (fl > 0) {
      var gr = ctx.createLinearGradient(0, G.cy - 7, 0, G.cy + 7);           // the check laser: a thin amber beam across the trap
      gr.addColorStop(0, rgba(C.check, 0)); gr.addColorStop(0.5, rgba(C.check, 0.55 * fl)); gr.addColorStop(1, rgba(C.check, 0));
      ctx.fillStyle = gr; ctx.fillRect(0, G.cy - 7, cv.w, 14);
      ring(ctx, G.cx, G.cy, G.R + 10, rgba(C.check, 0.75 * fl), 2.5);
      var st = 0; for (var q = 0; q < N; q++) { var aq = angle(q, S.t); st += Math.cos(aq / 2) * Math.cos(aq / 2); }
      var rg = ctx.createRadialGradient(G.cx, G.cy, 0, G.cx, G.cy, G.R * 1.08);  // the glow of the ions at the start
      rg.addColorStop(0, rgba(C.glow, 0.30 * fl * st / N)); rg.addColorStop(0.85, rgba(C.glow, 0.20 * fl * st / N)); rg.addColorStop(1, rgba(C.glow, 0));
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(G.cx, G.cy, G.R * 1.08, 0, TAU); ctx.fill();
    }
    // bin the ions by colour (their chance of being found changed)
    var bins = []; for (var b = 0; b < NB; b++) bins.push([]);
    for (var i = 0; i < N; i++) {
      var a = angle(i, S.t), p = Math.sin(a / 2); p *= p;
      bins[Math.min(NB - 1, Math.floor(p * NB))].push(i);
    }
    for (var k = 0; k < NB; k++) {
      var L = bins[k]; if (!L.length) continue;
      var f = (k + 0.5) / NB;
      // a check makes the ions at the start glow (they scatter the laser light); changed ions stay dark
      var dr = G.dot * (fl > 0 && f < 0.5 ? 1 + 0.35 * fl : 1);
      ctx.fillStyle = fl > 0 && f < 0.5 ? mix(mixA(C.start, C.changed, f), C.hot, 0.6 * fl * (1 - 2 * f)) : mix(C.start, C.changed, f);
      ctx.beginPath(); for (var m = 0; m < L.length; m++) { var xx = G.cx + G.R * I.x[L[m]], yy = G.cy + G.R * I.y[L[m]]; ctx.moveTo(xx + dr, yy); ctx.arc(xx, yy, dr, 0, TAU); } ctx.fill();
    }
    // the followed ion
    var fx = G.cx + G.R * I.x[S.follow], fy = G.cy + G.R * I.y[S.follow];
    ring(ctx, fx, fy, Math.max(5, G.dot * 2.6), C.white, 1.8);
    // counts underneath
    var c = counts();
    var y0 = cv.h - 11;
    if (S.t === 0 && !S.done) text(ctx, group(N) + ' ions, all at the start', cv.w / 2, y0, 12, C.sub, 700, 'center');
    else {
      ctx.font = font(12, 700); ctx.textBaseline = 'middle';
      var parts = [[group(c.start), C.start], [' start · ', C.sub], [group(c.changed), C.changed], [' changed', C.sub]];
      if (c.none) parts.push([' · ' + group(c.none) + ' not yet checked', C.tick]);
      var w = 0; parts.forEach(function (q) { w += ctx.measureText(q[0]).width; });
      var x = cv.w / 2 - w / 2; parts.forEach(function (q) { ctx.fillStyle = q[1]; ctx.textAlign = 'left'; ctx.fillText(q[0], x, y0); x += ctx.measureText(q[0]).width; });
    }
  }
  function pickIon(ev) {
    var cv = CV.trap, r = cv.el.getBoundingClientRect(), G = trapGeom(cv), mx = ev.clientX - r.left, my = ev.clientY - r.top, best = -1, bd = 1e9;
    for (var i = 0; i < I.N; i++) { var d = Math.hypot(G.cx + G.R * I.x[i] - mx, G.cy + G.R * I.y[i] - my); if (d < bd) { bd = d; best = i; } }
    if (best < 0 || bd > Math.max(12, G.dot * 4)) return;
    follow(best);
  }
  function follow(i) {
    if (i === S.follow) return;
    S.follow = i; snaps.ion = null;
    if (!recs[i]) { recs[i] = []; followFrom = S.t; } else followFrom = 0;
    stillKey = ''; drawAll();
  }

  /* ---------- the arrow ---------- */
  function snapOff(sn, now) { if (!sn) return [0, 0]; var f = 1 - ease((now - sn.at) / SNAP); return f <= 0 ? [0, 0] : [sn.dx * f, sn.dz * f]; }
  function drawDial(now) {
    var cv = CV.dial; if (!cv.fit()) return; var ctx = cv.ctx;
    var cx = cv.w / 2, cy = cv.h / 2 + 8, Rr = Math.min(cv.w * 0.34, cv.h * 0.33);
    var fl = S.mode === 'pulsed' ? clamp(1 - (now - flashAt) / FLASH, 0, 1) : 0;
    disc(ctx, cx, cy, Rr, '#1b1e23'); ring(ctx, cx, cy, Rr, C.rim, 1.8);
    if (fl > 0) ring(ctx, cx, cy, Rr + 3, rgba(C.check, 0.7 * fl), 3);
    line(ctx, cx, cy - Rr, cx, cy + Rr, '#4a515c', 1.2, [3, 3]);
    disc(ctx, cx, cy - Rr, 5, C.start); disc(ctx, cx, cy + Rr, 5, C.changed);
    text(ctx, 'start', cx, cy - Rr - 14, 12.5, C.start, 700, 'center');
    text(ctx, 'changed', cx, cy + Rr + 14, 12.5, C.changed, 700, 'center');
    // unwatched: where the arrow would be with no checks (grey, dashed)
    if (S.t > 0 && S.t < T || S.done) {
      var ua = OM * S.t;
      line(ctx, cx, cy, cx + Rr * Math.sin(ua), cy - Rr * Math.cos(ua), rgba(C.tick, 0.8), 1.6, [4, 4]);
    }
    // the crowd's path so far
    if (trail.length > 1) {
      ctx.strokeStyle = rgba(C.white, 0.22); ctx.lineWidth = 1.2; ctx.beginPath();
      ctx.moveTo(cx + Rr * trail[0][0], cy - Rr * trail[0][1]);
      for (var k = 1; k < trail.length; k++) ctx.lineTo(cx + Rr * trail[k][0], cy - Rr * trail[k][1]);
      ctx.stroke();
    }
    // the followed ion's arrow
    var v = vec(S.follow, S.t), o = snapOff(snaps.ion, now), vx = v[0] + o[0], vz = v[1] + o[1];
    var pc = 0.5 * (1 - v[1]);
    arrow(ctx, cx, cy, cx + Rr * vx, cy - Rr * vz, mix(C.start, C.changed, pc), 2.6, 11);
    // the crowd's average arrow
    var cvv = crowdVec(S.t), oc = snapOff(snaps.crowd, now), wx = cvv[0] + oc[0], wz = cvv[1] + oc[1];
    arrow(ctx, cx, cy, cx + Rr * wx, cy - Rr * wz, C.white, 4.2, 14);
    disc(ctx, cx, cy, 3.5, C.white);
    // a small key
    line(ctx, cv.w - 84, 10, cv.w - 66, 10, C.white, 4); text(ctx, 'the crowd', cv.w - 61, 10, 11.5, C.sub, 600);
    line(ctx, cv.w - 84, 27, cv.w - 66, 27, C.start, 2.6); text(ctx, 'one ion', cv.w - 61, 27, 11.5, C.sub, 600);
    line(ctx, 8, 10, 26, 10, C.tick, 1.6, [4, 4]); text(ctx, 'unwatched', 30, 10, 11.5, C.tick, 600);
  }

  /* ---------- changed, over the flip ---------- */
  var modelCurve = null, modelKey = '';
  function model() {
    var key = S.mode + '|' + (S.mode === 'pulsed' ? nOf() : S.lg);
    if (key === modelKey) return modelCurve;
    modelKey = key;
    if (S.mode === 'pulsed') { var n = nOf(), pts = []; for (var i = 0; i <= 600; i++) { var t = T * i / 600; pts.push([t, WA.crowdPulsed(n, t)]); } modelCurve = pts; }
    else { var c = WA.blochCurve(gOf(), T, 300); modelCurve = c.map(function (p, k) { return [T * k / 300, p]; }); }
    return modelCurve;
  }
  function drawTime() {
    var cv = CV.time; if (!cv.fit()) return; var ctx = cv.ctx, B = new Box(cv, 52, 12, 12, 34);
    B.frame([[0, '0'], [0.25, '64'], [0.5, '128'], [0.75, '192'], [1, '256 ms']], PCT_TICKS, 'time into the flip', 'found changed');
    var xs = [], ys = [];
    for (var i = 0; i <= 200; i++) { var t = T * i / 200; xs.push(B.X(t / T)); ys.push(B.Y(WA.unwatched(t))); }
    poly(ctx, xs, ys, C.tick, 1.6, [5, 4]);
    var m = model(), mx = [], my = [], dx = [], dy = [];
    m.forEach(function (p) { mx.push(B.X(p[0] / T)); my.push(B.Y(p[1])); if (p[0] <= S.t + 1e-9) { dx.push(B.X(p[0] / T)); dy.push(B.Y(p[1])); } });
    poly(ctx, mx, my, rgba(C.white, 0.4), 1.3, [2, 3]);
    poly(ctx, dx, dy, rgba(C.white, 0.85), 1.4);
    // the checks, along the time axis
    if (S.mode === 'pulsed') {
      var n = nOf();
      for (var k = 1; k <= n; k++) { var x = B.X(k / n); line(ctx, x, B.y1 - 7, x, B.y1, rgba(C.check, k <= S.k ? 1 : 0.45), n > 64 ? 1 : 1.6); }
    } else htext(ctx, 'checked at random, ' + gWord(gOf()) + ' times a second', B.x0 + 6, B.y0 + 9, 11, C.check, 600);
    // the crowd so far
    var cx = [], cy = []; curve.forEach(function (p) { cx.push(B.X(p[0] / T)); cy.push(B.Y(p[1])); });
    poly(ctx, cx, cy, C.changed, 2.4);
    meas.forEach(function (p) { var r = meas.length > 40 ? 2.2 : 3.6; disc(ctx, B.X(p[0] / T), B.Y(p[1]), r, C.changed); ring(ctx, B.X(p[0] / T), B.Y(p[1]), r, C.white, 1); });
    if (S.t > 0 && S.t < T) line(ctx, B.X(S.t / T), B.y0, B.X(S.t / T), B.y1, rgba(C.white, 0.35), 1);
    htext(ctx, 'unwatched', B.X(0.56), B.Y(WA.unwatched(0.56 * T)) - 2, 11, C.tick, 600, 'right');
    if (S.done && lastRun) htext(ctx, pct(lastRun.f) + ' changed', B.x1 - 4, Math.min(B.Y(lastRun.f) - 13, B.y1 - 22), 12, C.changed, 800, 'right');
  }

  /* ---------- each ion's record ---------- */
  function drawRec() {
    var cv = CV.rec; if (!cv.fit()) return; var ctx = cv.ctx;
    var x0 = 52, x1 = cv.w - 10, y0 = 8, y1 = cv.h - 40, list = rowList(), h = (y1 - y0) / list.length;
    var X = function (t) { return x0 + (x1 - x0) * t / T; };
    list.forEach(function (i, r) {
      var y = y0 + h * (r + 0.5), rc = recs[i] || [], from = i === S.follow ? followFrom : 0;
      text(ctx, r === 0 ? 'followed' : 'ion ' + (r + 1), x0 - 6, y, 10.5, r === 0 ? C.white : C.tick, r === 0 ? 700 : 600, 'right');
      line(ctx, X(from), y, X(S.t), y, '#3a3f47', 2);
      var bh = Math.max(3, h * 0.55);
      for (var k = 0; k < rc.length; k += 2) {
        var ta = rc[k], kk = k;
        while (kk + 2 < rc.length && rc[kk + 3] === rc[k + 1]) kk += 2;          // the same answer again: one bar
        var tb = kk + 2 < rc.length ? rc[kk + 2] : (S.done ? T : S.t);
        ctx.fillStyle = rc[k + 1] ? C.changed : C.start;
        ctx.fillRect(X(ta), y - bh / 2, Math.max(1.5, X(tb) - X(ta)), bh);
        k = kk;
      }
      if (S.mode === 'pulsed' && nOf() <= 64) for (var j = 0; j < rc.length; j += 2) line(ctx, X(rc[j]), y - bh / 2 - 1.5, X(rc[j]), y + bh / 2 + 1.5, C.bg, 1);
      if (r === 0) ctx.strokeStyle = rgba(C.white, 0.5), ctx.lineWidth = 1, ctx.strokeRect(x0 - 2, y - h / 2 + 0.5, x1 - x0 + 4, h - 1);
    });
    [[0, '0'], [0.5, '128'], [1, '256 ms']].forEach(function (t) { text(ctx, t[1], X(t[0] * T), y1 + 6, 11, C.tick, 600, t[0] === 1 ? 'right' : t[0] ? 'center' : 'left', 'top'); });
    if (S.t > 0 && S.t < T) line(ctx, X(S.t), y0, X(S.t), y1, rgba(C.white, 0.35), 1);
    text(ctx, 'grey line: not checked yet', x1, cv.h - 4, 10.5, C.tick, 600, 'right', 'bottom');
  }

  /* ---------- Itano's table ---------- */
  function drawTable() {
    var cv = CV.table; if (!cv.fit()) return; var ctx = cv.ctx, B = new Box(cv, 52, 12, 12, 34);
    var LX = function (n) { return B.X(Math.log2(n) / 8); };
    B.frame([[0, '1'], [1 / 8, '2'], [2 / 8, '4'], [3 / 8, '8'], [4 / 8, '16'], [5 / 8, '32'], [6 / 8, '64'], [7 / 8, '128'], [1, '256']], PCT_TICKS, 'checks during the flip, n', 'changed at the end');
    var bw = Math.min(14, (B.x1 - B.x0) / 8 * 0.42);
    // NIST measured: blue bars with their uncertainty; full calculation: hollow squares
    WA.ITANO.forEach(function (r) {
      var x = LX(r[0]), y = B.Y(Math.max(0, r[2])), y0 = B.Y(0);
      ctx.fillStyle = rgba(C.changed, 0.55); ctx.fillRect(x - bw / 2, Math.min(y, y0), bw, Math.max(1.5, Math.abs(y0 - B.Y(r[2]))));
      line(ctx, x, B.Y(r[2] + 0.02), x, B.Y(r[2] - 0.02), C.sub, 1.2); line(ctx, x - 3, B.Y(r[2] + 0.02), x + 3, B.Y(r[2] + 0.02), C.sub, 1.2); line(ctx, x - 3, B.Y(r[2] - 0.02), x + 3, B.Y(r[2] - 0.02), C.sub, 1.2);
    });
    WA.ITANO.forEach(function (r) { var x = LX(r[0]), y = B.Y(r[1]); ctx.strokeStyle = C.tick; ctx.lineWidth = 1.4; ctx.strokeRect(x - 3.5 + bw * 0.55, y - 3.5, 7, 7); });
    // the formula
    var xs = [], ys = []; for (var n = 1; n <= 256; n++) { xs.push(LX(n)); ys.push(B.Y(WA.formula(n))); }
    poly(ctx, xs, ys, rgba(C.white, 0.55), 1.3);
    NLIST.forEach(function (n) { disc(ctx, LX(n), B.Y(WA.formula(n)), 3.2, C.white); });
    // the current n, and your runs
    var cn = nOf(), xc = LX(cn);
    if (S.mode === 'pulsed') line(ctx, xc, B.y0, xc, B.y1, rgba(C.check, 0.7), 1.4, [4, 3]);
    Object.keys(runsP).forEach(function (k) { runsP[k].forEach(function (f, j) { diamond(ctx, LX(+k) - bw * 0.55 - 2 - (j % 3) * 3, B.Y(f), 4.2, C.check); }); });
    // key
    var ky = B.y0 + 10, kx = B.x1 - 112;
    ctx.fillStyle = rgba(C.changed, 0.55); ctx.fillRect(kx, ky - 5, 8, 10); text(ctx, 'NIST measured', kx + 13, ky, 11, C.sub, 600);
    ctx.strokeStyle = C.tick; ctx.lineWidth = 1.4; ctx.strokeRect(kx + 0.5, ky + 13.5, 7, 7); text(ctx, 'their full calc.', kx + 13, ky + 17, 11, C.sub, 600);
    disc(ctx, kx + 4, ky + 34, 3.2, C.white); text(ctx, '½[1 − cosⁿ(π/n)]', kx + 13, ky + 34, 11, C.sub, 600);
    diamond(ctx, kx + 4, ky + 51, 4.2, C.check); text(ctx, 'your runs', kx + 13, ky + 51, 11, C.sub, 600);
  }
  function diamond(ctx, x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill(); ctx.strokeStyle = C.bg; ctx.lineWidth = 1; ctx.stroke(); }
  function tableClick(ev) {
    var cv = CV.table, r = cv.el.getBoundingClientRect(), B = new Box(cv, 52, 12, 12, 34), u = (ev.clientX - r.left - B.x0) / (B.x1 - B.x0);
    var n = Math.pow(2, clamp(u, 0, 1) * 8), best = 0;
    NLIST.forEach(function (m, k) { if (Math.abs(Math.log(m / n)) < Math.abs(Math.log(NLIST[best] / n))) best = k; });
    S.mode = 'pulsed'; S.ni = best; changed('n');
  }

  /* ---------- watching steadily ---------- */
  var steadyCache = null;
  function steadyCurve() {
    if (steadyCache) return steadyCache;
    var pts = []; for (var i = 0; i <= 70; i++) { var lg = 3.5 * i / 70; pts.push([lg, WA.blochEnd(Math.pow(10, lg))]); }
    return (steadyCache = pts);
  }
  function drawSteady() {
    var cv = CV.steady; if (!cv.fit()) return; var ctx = cv.ctx, B = new Box(cv, 52, 12, 12, 34);
    var LX = function (lg) { return B.X(lg / 3.5); };
    B.frame([[0, '1'], [1 / 3.5, '10'], [2 / 3.5, '100'], [3 / 3.5, '1000 / s']], PCT_TICKS, 'watching rate γ', 'changed at the end');
    // the omega^2/gamma law, where gamma >> omega
    var xs = [], ys = [];
    for (var i = 0; i <= 80; i++) { var lg = 1.2 + 2.3 * i / 80; xs.push(LX(lg)); ys.push(B.Y(WA.slowWatch(Math.pow(10, lg)))); }
    poly(ctx, xs, ys, C.check, 1.6, [5, 4]);
    var c = steadyCurve(), cx = [], cy = []; c.forEach(function (p) { cx.push(LX(p[0])); cy.push(B.Y(p[1])); });
    poly(ctx, cx, cy, C.white, 2);
    // the pulsed results, placed at gamma = 2n/T
    NLIST.forEach(function (n) { var lg = Math.log10(2 * n / T); if (n >= 4 && lg <= 3.5) ring(ctx, LX(lg), B.Y(WA.formula(n)), 3.6, C.sub, 1.4); });
    if (S.mode === 'steady') line(ctx, LX(S.lg), B.y0, LX(S.lg), B.y1, rgba(C.check, 0.7), 1.4, [4, 3]);
    runsS.forEach(function (p, j) { diamond(ctx, LX(Math.log10(p[0])) + (j % 3) * 3, B.Y(p[1]), 4.2, C.check); });
    var ky = B.y0 + 10, kx = B.x1 - 128;
    line(ctx, kx, ky, kx + 14, ky, C.white, 2); text(ctx, 'Bloch equations', kx + 19, ky, 11, C.sub, 600);
    line(ctx, kx, ky + 17, kx + 14, ky + 17, C.check, 1.6, [5, 4]); text(ctx, 'rate Ω²/γ', kx + 19, ky + 17, 11, C.sub, 600);
    ring(ctx, kx + 7, ky + 34, 3.6, C.sub, 1.4); text(ctx, 'n pulses, at γ = 2n/T', kx + 19, ky + 34, 11, C.sub, 600);
    diamond(ctx, kx + 7, ky + 51, 4.2, C.check); text(ctx, 'your runs', kx + 19, ky + 51, 11, C.sub, 600);
  }
  function steadyClick(ev) {
    var cv = CV.steady, r = cv.el.getBoundingClientRect(), B = new Box(cv, 52, 12, 12, 34), u = (ev.clientX - r.left - B.x0) / (B.x1 - B.x0);
    S.mode = 'steady'; S.lg = Math.round(clamp(u, 0, 1) * 3.5 * 20) / 20; changed('g');
  }

  /* ======================================================================
     The decay
     ====================================================================== */
  function rate(tau, wa) { var a = 1, b = wa, at = tau, e = Math.exp(-at), ca = Math.cos(b * at), sa = Math.sin(b * at);
    // Gamma(tau) = (0.1/tau) Re[tau/z - (1 - e^{-z tau})/z^2], z = 1 + i wa (the made-up Lorentzian bump of width 1)
    var zr = a, zi = b, z2r = zr * zr - zi * zi, z2i = 2 * zr * zi, m2 = zr * zr + zi * zi, m4 = z2r * z2r + z2i * z2i;
    var t1 = tau * zr / m2;                                    // Re(tau / z)
    var nr = 1 - e * ca, ni = e * sa;                          // 1 - e^{-z tau} = 1 - e^{-tau}(cos(b tau) - i sin(b tau))
    var t2 = (nr * z2r + ni * z2i) / m4;                       // Re[(nr + i ni) / z^2]
    return 0.1 / tau * (t1 - t2);
  }
  function golden(wa) { return 0.1 / (1 + wa * wa); }
  function survUnwatched(t) { return t <= 0 ? 1 : Math.exp(-t * rate(t, S.wa)); }
  function survWatched(t, tau) {
    if (t <= 0) return 1;
    var k = Math.floor(t / tau + 1e-9), rest = t - k * tau, s1 = Math.exp(-tau * rate(tau, S.wa));
    return Math.pow(s1, k) * (rest > 1e-12 ? Math.exp(-rest * rate(rest, S.wa)) : 1);
  }
  function tauOf() { return Math.pow(10, -S.lr); }
  function tEnd() { return 3 / golden(S.wa); }
  var DA = 150, dU = null;
  function setupAtoms() { var Rg = WA.rng(4242); dU = new Float64Array(DA); for (var i = 0; i < DA; i++) dU[i] = Rg(); }

  function drawSpec() {
    var cv = CV.spec; if (!cv.fit()) return; var ctx = cv.ctx, B = new Box(cv, 14, 10, 14, 34);
    var w0 = -6, w1 = 10, X = function (w) { return B.X((w - w0) / (w1 - w0)); };
    B.frame([[(0 - w0) / (w1 - w0), '0'], [(5 - w0) / (w1 - w0), '5'], [(-5 - w0) / (w1 - w0), '−5'], [(10 - w0) / (w1 - w0), '10']], [], 'frequency, ω (bump widths)', '');
    var tau = tauOf(), wa = S.wa, N = 900, gx = [], gy = [], fx = [], fy = [], ov = [];
    var sinc2 = function (u) { return Math.abs(u) < 1e-9 ? 1 : Math.pow(Math.sin(u) / u, 2); };
    for (var i = 0; i <= N; i++) {
      var w = w0 + (w1 - w0) * i / N, g = 1 / (1 + w * w), f = sinc2((w - wa) * tau / 2);
      gx.push(X(w)); gy.push(B.Y(0.86 * g)); fx.push(X(w)); fy.push(B.Y(0.86 * f)); ov.push(0.86 * g * f);
    }
    // the overlap, shaded: what the decay rate adds up
    ctx.fillStyle = rgba(C.check, 0.28); ctx.beginPath(); ctx.moveTo(gx[0], B.Y(0));
    for (var k = 0; k <= N; k++) ctx.lineTo(gx[k], B.Y(ov[k])); ctx.lineTo(gx[N], B.Y(0)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(C.violet, 0.12); ctx.beginPath(); ctx.moveTo(gx[0], B.Y(0)); for (var j = 0; j <= N; j++) ctx.lineTo(gx[j], gy[j]); ctx.lineTo(gx[N], B.Y(0)); ctx.closePath(); ctx.fill();
    poly(ctx, gx, gy, C.violet, 2);
    poly(ctx, fx, fy, C.check, 1.8);
    // the atom's own frequency (unwatched, the golden rule reads the spectrum just here)
    line(ctx, X(wa), B.Y(0), X(wa), B.Y(0.86 / (1 + wa * wa)), C.start, 2.4);
    disc(ctx, X(wa), B.Y(0.86 / (1 + wa * wa)), 4, C.start);
    htext(ctx, 'G(ω), made up', X(0) + 12, B.Y(0.86) + 2, 11, C.violet, 700, 'left');
    htext(ctx, 'atom, ω' + 'ₐ' + ' = ' + fmt(wa, wa % 1 ? 1 : 0), X(wa) + (wa > 6 ? -8 : 8), B.Y(0.25), 11, C.start, 700, wa > 6 ? 'right' : 'left');
    htext(ctx, 'line zeros at ±2π/τ = ±' + fmtR(TAU / tau), B.x1 - 4, B.y0 + 8, 11, C.check, 700, 'right');
  }
  function fmtR(r) { return r >= 10 ? fmt(r, 0) : r >= 1 ? fmt(r, r % 1 ? 1 : 0) : r >= 0.1 ? fmt(r, 2).replace(/0$/, '') : fmt(r, 3).replace(/0$/, ''); }
  var LR0 = -1.5, LR1 = 2, LY0 = -2.3, LY1 = Math.log10(6);
  function rateBox(cv) { return new Box(cv, 52, 12, 12, 34); }
  function drawRate() {
    var cv = CV.rate; if (!cv.fit()) return; var ctx = cv.ctx, B = rateBox(cv);
    var X = function (lr) { return B.X((lr - LR0) / (LR1 - LR0)); }, Y = function (v) { return B.Y((Math.log10(Math.max(1e-4, v)) - LY0) / (LY1 - LY0)); };
    B.frame([[(-1 - LR0) / (LR1 - LR0), '0.1'], [(0 - LR0) / (LR1 - LR0), '1'], [(1 - LR0) / (LR1 - LR0), '10'], [(2 - LR0) / (LR1 - LR0), '100']],
            [[(-2 - LY0) / (LY1 - LY0), '0.01'], [(-1 - LY0) / (LY1 - LY0), '0.1'], [(0 - LY0) / (LY1 - LY0), '1×'], [(Math.log10(5) - LY0) / (LY1 - LY0), '5×']],
            'checks per bump time, 1/τ', 'rate ÷ unwatched rate');
    line(ctx, B.x0, Y(1), B.x1, Y(1), C.tick, 1.4, [5, 4]);
    text(ctx, 'faster: anti-Zeno', B.x1 - 6, Y(1) - 10, 11, C.tick, 600, 'right');
    text(ctx, 'slower: Zeno', B.x1 - 6, Y(1) + 11, 11, C.tick, 600, 'right');
    var curveFor = function (wa) { var xs = [], ys = [], g = golden(wa); for (var i = 0; i <= 160; i++) { var lr = LR0 + (LR1 - LR0) * i / 160; xs.push(X(lr)); ys.push(Y(rate(Math.pow(10, -lr), wa) / g)); } return [xs, ys]; };
    var on = curveFor(0); poly(ctx, on[0], on[1], C.changed, 2);
    if (S.wa > 0) { var cur = curveFor(S.wa); poly(ctx, cur[0], cur[1], C.start, 2.4); }
    var rv = rate(tauOf(), S.wa) / golden(S.wa), mx = X(S.lr), my = Y(rv);
    line(ctx, mx, B.y0, mx, B.y1, rgba(C.check, 0.7), 1.4, [4, 3]);
    disc(ctx, mx, my, 5, C.white); ring(ctx, mx, my, 5, C.bg, 1.5);
    htext(ctx, fmt(rv, rv < 0.1 ? 3 : 2) + '×', mx + (S.lr > 1.2 ? -6 : 6), B.y0 + 9, 12, C.white, 800, S.lr > 1.2 ? 'right' : 'left');
    var ky = B.y1 - 30, kx = B.x0 + 8;
    line(ctx, kx, ky, kx + 14, ky, C.changed, 2); text(ctx, 'on the peak', kx + 19, ky, 11, C.sub, 600);
    if (S.wa > 0) { line(ctx, kx, ky + 15, kx + 14, ky + 15, C.start, 2.4); text(ctx, 'ωₐ = ' + fmt(S.wa, S.wa % 1 ? 1 : 0), kx + 19, ky + 15, 11, C.sub, 600); }
  }
  function rateClick(ev) {
    var cv = CV.rate, r = cv.el.getBoundingClientRect(), B = rateBox(cv), u = (ev.clientX - r.left - B.x0) / (B.x1 - B.x0);
    S.lr = Math.round((LR0 + clamp(u, 0, 1) * (LR1 - LR0)) * 20) / 20; dchanged();
  }
  function drawLeft() {
    var cv = CV.left; if (!cv.fit()) return; var ctx = cv.ctx;
    var tau = tauOf(), te = tEnd(), t = S.dt, su = survUnwatched(t), sw = survWatched(t, tau);
    // two crowds of atoms
    var cols = 25, rowsN = DA / cols, gx0 = 74, gx1 = cv.w - 10, pitch = (gx1 - gx0) / cols, r0 = Math.min(3.2, pitch * 0.34);
    if (pitch <= 2) return;
    [[su, 'unwatched', 10], [sw, 'checked', 10 + rowsN * pitch + 10]].forEach(function (q) {
      text(ctx, q[1], gx0 - 8, q[2] + rowsN * pitch / 2, 11.5, q[1] === 'checked' ? C.check : C.tick, 700, 'right');
      for (var i = 0; i < DA; i++) {
        var x = gx0 + pitch * (i % cols + 0.5), y = q[2] + pitch * (Math.floor(i / cols) + 0.5);
        if (dU[i] < q[0]) disc(ctx, x, y, r0, C.start); else ring(ctx, x, y, r0 * 0.8, '#3a3f47', 1);
      }
    });
    var top = 10 + 2 * rowsN * pitch + 22;
    var bx = new Box(cv, 52, 12, top, 34);
    bx.frame([[0, '0'], [1 / 3, '1'], [2 / 3, '2'], [1, '3']], [[0, '0'], [0.5, '50%'], [1, '100%']], 'time, in unwatched lifetimes', 'left');
    var xs = [], ys = [], ws = [], wy = [];
    for (var i2 = 0; i2 <= 300; i2++) { var tt = te * i2 / 300; xs.push(bx.X(tt / te)); ys.push(bx.Y(survUnwatched(tt))); if (tt <= t) { ws.push(bx.X(tt / te)); wy.push(bx.Y(survWatched(tt, tau))); } }
    poly(ctx, xs, ys, C.tick, 1.6, [5, 4]);
    var fx = [], fy = []; for (var i3 = 0; i3 <= 300; i3++) { var t3 = te * i3 / 300; fx.push(bx.X(t3 / te)); fy.push(bx.Y(survWatched(t3, tau))); }
    poly(ctx, fx, fy, rgba(C.check, 0.3), 1.4);
    poly(ctx, ws, wy, C.check, 2.4);
    if (t > 0 && t < te) line(ctx, bx.X(t / te), bx.y0, bx.X(t / te), bx.y1, rgba(C.white, 0.35), 1);
    var nchk = Math.floor(te / tau);
    if (nchk <= 60) for (var k = 1; k <= nchk; k++) line(ctx, bx.X(k * tau / te), bx.y1 - 5, bx.X(k * tau / te), bx.y1, rgba(C.check, k * tau <= t ? 1 : 0.45), 1.3);
  }

  /* ======================================================================
     Words
     ====================================================================== */
  function setHTML(id, html) { var el = $(id); if (el.dataset.html === html) return; el.dataset.html = html; el.innerHTML = html; }
  function updateWords() {
    var n = nOf(), g = gOf(), c = counts(), pulsed = S.mode === 'pulsed';
    setHTML('o-n', n === 1 ? '1 <span style="font-weight:600;color:#8b909a">(at the end)</span>' : String(n));
    setHTML('o-g', gWord(g) + ' / s'); setHTML('o-crowd', group(CROWDS[S.crowd])); setHTML('o-speed', SPEEDS[S.speed] + ' s');
    ['k-n', 'k-g', 'k-crowd', 'k-speed'].forEach(function (id) { $(id).setAttribute('aria-valuetext', $(id.replace('k-', 'o-')).textContent); });
    $('knob-n').classList.toggle('knob--off', !pulsed); $('knob-g').classList.toggle('knob--off', pulsed);
    $('k-n').disabled = !pulsed; $('k-g').disabled = pulsed;
    document.querySelectorAll('[data-n]').forEach(function (b) { b.setAttribute('aria-pressed', String(pulsed && +b.dataset.n === n)); b.disabled = false; });
    document.querySelectorAll('[data-g]').forEach(function (b) { b.setAttribute('aria-pressed', String(!pulsed && Math.abs(Math.log10(+b.dataset.g) - S.lg) < 0.026)); });
    var tms = fmt(S.t * 1000, 0) + ' ms';
    setHTML('badge', (S.t === 0 && !S.done ? '<b>ready</b> · ' : '<b>' + tms + '</b> of 256 · ') +
      (pulsed ? 'check ' + S.k + ' of ' + n : 'γ = ' + gWord(g) + ' / s') + ' · <span class="cs">' + group(S.t === 0 && !S.done ? I.N : c.start) + '</span> · <span class="cc">' + group(c.changed) + '</span>' + (c.none && S.t > 0 ? ' · ' + group(c.none) + ' unchecked' : ''));
    var follower = vec(S.follow, S.t), pf = 0.5 * (1 - follower[1]), lastF = I.last[S.follow];
    var mf = pulsed ? WA.formula(n) : WA.blochEnd(g);
    setHTML('trap-note', pulsed
      ? 'At each check the laser makes the ions at the <span class="cs">start</span> glow; <span class="cc">changed</span> ions stay dark. Between checks each ion drifts a little toward blue, then a check snaps it back to one colour.'
      : 'Steady watching: the laser is always on, and each ion is checked at random times, about ' + num(g * T) + ' times in the flip. Each check snaps it back to <span class="cs">coral</span> or <span class="cc">blue</span>.');
    setHTML('dial-note', '<b>The crowd\'s arrow</b> is the average of all ' + group(I.N) + ' arrows. ' + (pulsed ? (n === 1 ? 'With one check, at the end, it turns all the way down first.' : n === 2 ? 'Halfway, it points sideways; the check removes that sideways part, so the crowd\'s arrow shrinks to nothing.' : 'Between checks it turns; each check keeps its height and removes its sideways part, so its height is multiplied by cos(π/n) = ' + fmt(Math.cos(PI / n), 3) + ' at every check.') : g < 2 * OM ? 'The scrambling is gentle here, so it still swings round, shrinking as it goes.' : 'The steady scrambling keeps its sideways part small, so it creeps down slowly.') +
      ' <b>The followed ion</b> ' + (lastF < 0 ? 'has not been checked yet: ' + pct(pf) + ' chance to be found changed now.' : 'was last found at ' + (lastF ? '<span class="cc">changed</span>' : '<span class="cs">the start</span>') + '.'));
    setHTML('time-note', '<span class="cc">Blue</span>: the crowd so far' + (pulsed ? ', with a dot for what each check found' : '') + '. White: the model, ' + (pulsed ? '½[1 − cos<sup>k</sup>(π/n) cos Ω(t − t<sub>k</sub>)]' : 'the Bloch equations') + '. Grey: unwatched, sin²(Ωt/2), which reaches 100% at 256 ms.');
    var nr = rowList(); var jumps = 0; nr.forEach(function (i) { var rc = recs[i] || []; for (var k = 1; k < rc.length; k += 2) if (rc[k]) { jumps++; break; } });
    setHTML('rec-note', 'Sixteen of the ions, one row each: <span class="cs">coral</span> from a check that found the start, <span class="cc">blue</span> from one that found it changed. ' + (S.t > 0 ? jumps + ' of these 16 have been found changed at least once.' : 'Run the flip to fill them in.'));
    setHTML('table-note', 'NIST\'s measured values (blue bars) follow the formula (white dots), and dip below it at the right: at 32 checks, 1.3% against 7.2%. The team\'s full calculation (hollow squares), which allows mainly for the 2.4 ms each pulse lasts, predicted the dip. ' + (pulsed ? 'Formula at n = ' + n + ': <b>' + pct(WA.formula(n)) + '</b>.' : '') + ' Click to choose n.');
    setHTML('steady-note', 'Watching at a steady rate γ does what many pulses do: each pulsed result (rings, from 4 pulses up) sits close to the curve at γ = 2n/T. ' + (pulsed ? '' : 'At γ = ' + gWord(g) + ' / s: <b>' + pct(WA.blochEnd(g)) + '</b>, like ' + num(g * T / 2) + ' pulses.') + ' Click to choose γ.');
    // tiles
    setHTML('st-n', pulsed ? String(n) : '≈ ' + num(g * T));
    setHTML('st-n-sub', pulsed ? 'one every ' + fmt(T / n * 1000, n > 32 ? 1 : 0) + ' ms, the last at the end' : 'at random times, plus one at the end; like ' + num(g * T / 2) + ' pulses');
    setHTML('st-ch', S.done ? pct(lastRun.f) + ' <small>this run</small>' : pct(mf) + ' <small>model</small>');
    setHTML('st-ch-sub', (pulsed ? '½[1 − cos<sup>' + n + '</sup>(π/' + n + ')] = ' + pct(mf) : 'Bloch equations: ' + pct(mf) + '; law ½(1 − e<sup>−Ω²T/γ</sup>) = ' + pct(WA.slowWatch(g))) + (pulsed && ITANO_BY[n] ? '; NIST measured ' + pct(ITANO_BY[n][2]) : ''));
    setHTML('st-nl', S.done || S.t > 0 ? pct(c.never / I.N) + ' <small>so far</small>' : pulsed ? pct(WA.neverLeft(n)) : '—');
    setHTML('st-nl-sub', pulsed ? 'found at the start at every check: cos<sup>2n</sup>(π/2n) = ' + pct(WA.neverLeft(n)) : 'found at the start at every check');
    setHTML('st-un', '100%');
    var t;
    if (pulsed && n === 1) t = '<b>Unwatched until the end.</b> With one check, at 256 ms, the radio wave has turned every arrow all the way down: every ion is found changed (NIST: 99.5%). Add checks along the way and see what they do.';
    else if (pulsed && n <= 3) t = n === 2 ? '<b>One check halfway.</b> At 128 ms every arrow points sideways, so the check finds half the ions at the start and half changed, and puts each back on the axis. In the second half each arrow turns sideways again, so the final check finds half of them changed: 50% instead of 100%.'
      : '<b>A few checks, a big effect.</b> Each check catches the arrows partway round and puts them back on the axis, most of them at the start. With ' + n + ' checks, ' + pct(mf) + ' change instead of 100%.';
    else if (pulsed) t = '<b>Checked ' + n + ' times, the change stalls.</b> Between checks the arrow turns by only π/' + n + ', and a change starts slowly, as the square of the time, so each check almost always finds the start, and the turning begins again: ' + pct(mf) + ' change' + (n >= 16 ? ', close to π²/4n = ' + pct(PI * PI / (4 * n)) : '') + '. Nobody has to read the checks: the light the ions scatter is the record.';
    else if (g < 2 * OM) t = '<b>Watching gently.</b> At γ = ' + gWord(g) + ' / s the scrambling is slower than twice the turning rate (2Ω = ' + fmt(2 * OM, 1) + ' / s), so the arrow still swings round, shrinking as it goes: ' + pct(mf) + ' change.';
    else t = '<b>Watched steadily, the change crawls.</b> The scrambling, at γ = ' + gWord(g) + ' / s, erases the sideways part of the arrow before it can grow, and the height runs down at Ω²/γ = ' + fmt(OM * OM / g, 2) + ' / s instead of flipping: ' + pct(mf) + ' change.' + (g > 100 ? ' Double γ and it changes about half as much.' : ' Double γ and that rate halves.');
    setHTML('takeaway', t);
  }
  var ITANO_BY = {}; WA.ITANO.forEach(function (r) { ITANO_BY[r[0]] = r; });
  function updateDWords() {
    var tau = tauOf(), r = 1 / tau, rv = rate(tau, S.wa) / golden(S.wa), te = tEnd();
    setHTML('o-rate', fmtR(r)); setHTML('o-wa', S.wa === 0 ? '0 <span style="font-weight:600;color:#8b909a">(on the peak)</span>' : fmt(S.wa, S.wa % 1 ? 1 : 0)); setHTML('o-dspeed', DSPEEDS[S.dspeed] + ' s');
    ['k-rate', 'k-wa', 'k-dspeed'].forEach(function (id) { $(id).setAttribute('aria-valuetext', $(id.replace('k-', 'o-')).textContent); });
    document.querySelectorAll('[data-r]').forEach(function (b) { b.setAttribute('aria-pressed', String(Math.abs(Math.log10(+b.dataset.r) - S.lr) < 0.026)); });
    document.querySelectorAll('[data-wa]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.wa === S.wa)); });
    var su = survUnwatched(S.dt), sw = survWatched(S.dt, tau);
    setHTML('d-badge', '<b>' + fmt(S.dt * golden(S.wa), 2) + '</b> of 3 lifetimes · left: ' + pct(su, 0) + ' unwatched, <span style="color:#ffb547;font-weight:700">' + pct(sw, 0) + ' checked</span>');
    setHTML('spec-note', 'Unwatched, the atom reads the spectrum only at its own frequency (<span class="cs">coral</span>): the golden rule. Checks every τ blur its line (<span style="color:#ffb547;font-weight:700">amber</span>): its width grows as 1/τ, with its first zeros at ±2π/τ. The decay rate is the shaded overlap.');
    setHTML('rate-note', 'With checks ' + fmtR(r) + ' times per bump time, this atom decays at <b>' + fmt(rv, rv < 0.1 ? 3 : 2) + '×</b> its unwatched rate' + (rv < 0.995 ? ': slower, the Zeno effect.' : rv > 1.005 ? ': faster, the anti-Zeno effect.' : '.') + ' Click to choose 1/τ.');
    setHTML('left-note', 'The same ' + DA + ' atoms, each with the same random moment to decay, unwatched and checked. ' + (Math.floor(te / tau) > 60 ? 'The checks come too often to draw.' : 'Amber ticks: the checks.') + ' Between checks the decay starts over with its flat start.');
    var t;
    if (r < 0.15) t = '<b>Checks this slow change little.</b> The blurred line is narrower than the bump, so the atom still reads almost the same coupling: ' + fmt(rv, 2) + '× the unwatched rate.';
    else if (rv < 0.995) t = '<b>Slower: the Zeno effect, in a decay.</b> ' + (S.wa < 1 ? 'The atom sits ' + (S.wa === 0 ? 'on' : 'near') + ' the peak, so the blur spreads its line onto weaker coupling' : 'The blur is so wide that it spreads thin over the whole spectrum') + ', and it decays at ' + fmt(rv, rv < 0.1 ? 3 : 2) + '× its unwatched rate.';
    else if (rv > 1.005) t = '<b>Faster: the anti-Zeno effect.</b> The atom sits off the peak, and the blurred line reaches the peak, where the coupling is ' + fmt(1 + S.wa * S.wa, 0) + ' times stronger: it decays at ' + fmt(rv, 2) + '× its unwatched rate. A watched quantum pot may boil faster.';
    else t = '<b>No change.</b> Here the checks happen to cancel out: faster at some frequencies, slower at others.';
    setHTML('d-takeaway', t);
  }

  /* ======================================================================
     Drawing, animation
     ====================================================================== */
  var raf = 0, last = 0, seen = true, dseen = true, stillKey = '', lastWords = 0, dKey = '';
  function busy(now) { return S.running || (now - flashAt) < FLASH + 40 || snapping(now); }
  function snapping(now) { return (snaps.ion && now - snaps.ion.at < SNAP) || (snaps.crowd && now - snaps.crowd.at < SNAP); }
  function kick() { if (!raf) raf = requestAnimationFrame(tick); }
  function tick(now) {
    raf = 0;
    var dt = last ? Math.min(100, now - last) : 16; last = now;
    if (S.running && !document.hidden && seen) advance(S.t + dt / 1000 * T / SPEEDS[S.speed], now);
    if (S.drun && !document.hidden && dseen) { S.dt = Math.min(tEnd(), S.dt + dt / 1000 * tEnd() / DSPEEDS[S.dspeed]); if (S.dt >= tEnd()) { S.drun = false; S.ddone = true; syncDRun(); } }
    var mainBusy = busy(now), decayBusy = S.drun;
    if (mainBusy && seen) drawMain(now);
    if (decayBusy && dseen) { drawLeft(); }
    if (now - lastWords > 120) { if (mainBusy) updateWords(); if (decayBusy) updateDWords(); lastWords = now; }
    if (mainBusy || decayBusy) kick(); else { last = 0; drawAll(now); }
  }
  function drawMain(now) { drawTrap(now); drawDial(now); drawTime(); drawRec(); }
  function drawAll(now) {
    now = now || performance.now();
    drawMain(now);
    var key = S.mode + '|' + S.ni + '|' + S.lg + '|' + JSON.stringify(runsP).length + '|' + runsS.length;
    if (key !== stillKey) { drawTable(); drawSteady(); stillKey = key; }
    var dk = S.lr + '|' + S.wa;
    if (dk !== dKey) { drawSpec(); drawRate(); dKey = dk; }
    drawLeft();
    if (now - lastWords > 120 || !S.running) { updateWords(); updateDWords(); lastWords = now; }
  }
  function redraw() { stillKey = ''; dKey = ''; lastWords = 0; drawAll(); kick(); }

  /* ---------- controls ---------- */
  function syncRun() {
    $('run').textContent = S.running ? '❚❚ Pause' : S.done ? '↻ Run it again' : S.t > 0 ? '▶ Carry on' : '▶ Run the flip';
    $('run').setAttribute('aria-pressed', String(S.running));
    document.querySelectorAll('[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.mode === S.mode)); });
  }
  function syncDRun() {
    $('d-run').textContent = S.drun ? '❚❚ Pause' : S.ddone ? '↻ Run it again' : S.dt > 0 ? '▶ Carry on' : '▶ Run the decay';
    $('d-run').setAttribute('aria-pressed', String(S.drun));
  }
  function syncKnobs() {
    $('k-n').value = S.ni; $('k-g').value = S.lg; $('k-crowd').value = S.crowd; $('k-speed').value = S.speed;
    $('k-rate').value = S.lr; $('k-wa').value = S.wa; $('k-dspeed').value = S.dspeed;
    syncRun(); syncDRun();
  }
  function startRun() {
    if (S.done) { S.seed++; resetRun(); }
    if (reduceMotion) { runToEnd(performance.now()); syncRun(); redraw(); return; }
    S.running = true; last = 0; syncRun(); kick();
  }
  function changed(what) {
    if (what === 'crowd') { setupIons(); }
    S.running = false; resetRun(); modelKey = '';
    syncKnobs(); redraw();
  }
  $('k-n').addEventListener('input', function (e) { S.ni = +e.target.value; changed('n'); });
  $('k-g').addEventListener('input', function (e) { S.lg = +e.target.value; changed('g'); });
  $('k-crowd').addEventListener('input', function (e) { S.crowd = +e.target.value; changed('crowd'); });
  $('k-speed').addEventListener('input', function (e) { S.speed = +e.target.value; syncKnobs(); redraw(); });
  document.querySelectorAll('[data-n]').forEach(function (b) { b.addEventListener('click', function () { S.mode = 'pulsed'; S.ni = NLIST.indexOf(+b.dataset.n); changed('n'); }); });
  document.querySelectorAll('[data-g]').forEach(function (b) { b.addEventListener('click', function () { S.mode = 'steady'; S.lg = Math.log10(+b.dataset.g); changed('g'); }); });
  document.querySelectorAll('[data-mode]').forEach(function (b) { b.addEventListener('click', function () { if (S.mode !== b.dataset.mode) { S.mode = b.dataset.mode; changed('mode'); } }); });
  $('run').addEventListener('click', function () { if (S.running) { S.running = false; syncRun(); } else startRun(); });
  $('reset').addEventListener('click', function () { S.running = false; resetRun(); syncRun(); redraw(); });
  CV.trap.el.addEventListener('click', pickIon);
  CV.trap.el.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); follow((S.follow + (e.key === 'ArrowRight' ? 1 : I.N - 1)) % I.N); }
  });
  CV.table.el.addEventListener('click', tableClick);
  CV.steady.el.addEventListener('click', steadyClick);
  CV.table.el.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); S.mode = 'pulsed'; S.ni = clamp(S.ni + (e.key === 'ArrowRight' ? 1 : -1), 0, NLIST.length - 1); changed('n'); } });
  CV.steady.el.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); S.mode = 'steady'; S.lg = clamp(Math.round((S.lg + (e.key === 'ArrowRight' ? 0.1 : -0.1)) * 20) / 20, 0, 3.5); changed('g'); } });
  // the decay
  function dchanged() { S.drun = false; S.dt = 0; S.ddone = false; syncKnobs(); redraw(); }
  $('k-rate').addEventListener('input', function (e) { S.lr = +e.target.value; dchanged(); });
  $('k-wa').addEventListener('input', function (e) { S.wa = +e.target.value; dchanged(); });
  $('k-dspeed').addEventListener('input', function (e) { S.dspeed = +e.target.value; syncKnobs(); redraw(); });
  document.querySelectorAll('[data-r]').forEach(function (b) { b.addEventListener('click', function () { S.lr = Math.log10(+b.dataset.r); dchanged(); }); });
  document.querySelectorAll('[data-wa]').forEach(function (b) { b.addEventListener('click', function () { S.wa = +b.dataset.wa; dchanged(); }); });
  function startDecay() {
    if (S.ddone) { S.dt = 0; S.ddone = false; }
    if (reduceMotion) { S.dt = tEnd(); S.ddone = true; syncDRun(); redraw(); return; }
    S.drun = true; last = 0; syncDRun(); kick();
  }
  $('d-run').addEventListener('click', function () { if (S.drun) { S.drun = false; syncDRun(); } else startDecay(); });
  $('d-reset').addEventListener('click', function () { S.drun = false; S.dt = 0; S.ddone = false; syncDRun(); redraw(); });
  CV.rate.el.addEventListener('click', rateClick);
  CV.rate.el.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); S.lr = clamp(Math.round((S.lr + (e.key === 'ArrowRight' ? 0.1 : -0.1)) * 20) / 20, LR0, LR1); dchanged(); } });

  document.addEventListener('visibilitychange', kick);
  var autoplayed = false;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      seen = es[0].isIntersecting;
      if (seen && !autoplayed && !reduceMotion && !S.running && !S.done && S.t === 0 && AUTO) { autoplayed = true; startRun(); }
      kick();
    }).observe($('stage'));
    new IntersectionObserver(function (es) { dseen = es[0].isIntersecting; kick(); }).observe($('decay'));
  }
  var rz = 0;
  window.addEventListener('resize', function () { cancelAnimationFrame(rz); rz = requestAnimationFrame(function () { redraw(); }); });

  /* ---------- predict-first loaders, and the address bar ---------- */
  function load(o) {
    var main = 'n' in o || 'mode' in o || 'g' in o || 'run' in o || 'crowd' in o || !('r' in o || 'wa' in o);
    if (main) {
      S.mode = o.mode === 'steady' || ('g' in o && !('n' in o)) ? 'steady' : 'pulsed';
      if ('n' in o) { var n = +o.n, best = 0; NLIST.forEach(function (m, k) { if (Math.abs(m - n) < Math.abs(NLIST[best] - n)) best = k; }); S.ni = best; }
      if ('g' in o) S.lg = clamp(Math.log10(Math.max(1, +o.g)), 0, 3.5);
      if ('crowd' in o) { var c = +o.crowd, bc = 0; CROWDS.forEach(function (m, k) { if (Math.abs(m - c) < Math.abs(CROWDS[bc] - c)) bc = k; }); S.crowd = bc; }
      if ('speed' in o) { var sp = +o.speed; S.speed = sp > 3 ? SPEEDS.reduce(function (b, v, k) { return Math.abs(v - sp) < Math.abs(SPEEDS[b] - sp) ? k : b; }, 0) : clamp(sp | 0, 0, 3); }
      if ('seed' in o) S.seed = +o.seed | 0;
      setupIons(); S.running = false; resetRun(); modelKey = '';
      if (+o.run) startRun();
    }
    if ('r' in o && +o.r > 0) S.lr = clamp(Math.log10(+o.r), LR0, LR1);
    if ('wa' in o) S.wa = clamp(+o.wa, 0, 8);
    if ('r' in o || 'wa' in o) { S.drun = false; S.dt = 0; S.ddone = false; if (+o.drun) startDecay(); }
    syncKnobs(); redraw();
  }
  document.querySelectorAll('.predict__load').forEach(function (b) {
    b.addEventListener('click', function () {
      var o = JSON.parse(b.dataset.load);
      var target = 'r' in o || 'wa' in o ? 'decay' : 'stage';
      load(o);
      $(target).scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    });
  });
  setupAtoms(); setupIons(); resetRun();
  var Q = new URLSearchParams(location.search), o = {};
  ['n', 'g', 'crowd', 'speed', 'seed', 'run', 'r', 'wa', 'drun'].forEach(function (k) { if (Q.has(k) && isFinite(parseFloat(Q.get(k)))) o[k] = parseFloat(Q.get(k)); });
  if (Q.get('mode') === 'steady') o.mode = 'steady';
  var AUTO = !('run' in o);
  load(o);

  window.__wa = { S: S, I: I, load: load, redraw: redraw, rate: rate, survWatched: survWatched, runsP: runsP, counts: counts };
})();
