/* Sum Over Paths: Why Quantum Is Hard to Simulate · the page
   Three tabs: the interferometer (two arrows, photons clicking one at a time), circuits (one output's arrows, the W-S meter
   and a sampler whose error shrinks as W/sqrt(N)) and the sign problem (fermions in a trap: sampled exchange histories and
   their signs). The physics is in model.js (window.SOP), which dev/check_against_model.py compares with the episode's Python. */
(function () {
  'use strict';
  var C = {
    bg: '#17191d', panel: '#1d2025', amp: '#4da3ff', amp2: '#9dccff', sum: '#f4f4f5', prob: '#2ed3b7', cost: '#f2677a',
    spin: '#b392f0', amber: '#ffb547', white: '#f4f4f5', sub: '#d9dbe0', tick: '#8b909a', grid: '#2a2e34', frame: '#3a3f47', dim: '#5b616b'
  };
  var PI = Math.PI, TAU = 2 * Math.PI;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(id) { return document.getElementById(id); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function rgba(c, a) { var v = hex(c); return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + a + ')'; }
  function fmt(x, n) { var s = x.toFixed(n); if (/^-0\.?0*$/.test(s)) s = s.slice(1); return s.replace('-', '−'); }
  function group(x) { return Math.round(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function sig(x, n) {                     // n significant figures, grouped: 344.5 -> 340, 0.0539 -> 0.054
    if (!isFinite(x)) return '∞';
    if (x === 0) return '0';
    var e = Math.floor(Math.log10(Math.abs(x))), d = n - 1 - e, r = Math.round(x * Math.pow(10, d)) / Math.pow(10, d);
    return d > 0 ? fmt(r, d) : group(r);
  }
  var SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  function supStr(n) { return String(n).split('').map(function (ch) { return SUP[ch] || ch; }).join(''); }
  // a positive number from its log10, as text: plain below 10^6 and above 10^-3, else "8.7 × 10⁻¹⁰"
  function sciL(l10, digits, html) {
    if (!isFinite(l10)) return l10 > 0 ? '∞' : '0';
    if (l10 > -3 && l10 < 6) return sig(Math.pow(10, l10), digits || 2);
    var e = Math.floor(l10), m = Math.pow(10, l10 - e);
    if (+m.toFixed((digits || 2) - 1) >= 10) { m /= 10; e += 1; }
    var ms = m.toFixed((digits || 2) - 1);
    if (Math.abs(l10 - e) < 1e-9 || ms === '1') return html ? '10<sup>' + fmt(e, 0) + '</sup>' : '10' + supStr(e);
    return ms + ' × ' + (html ? '10<sup>' + fmt(e, 0) + '</sup>' : '10' + supStr(e));
  }
  function bytes(b) {
    var u = [['EB', 1e18], ['PB', 1e15], ['TB', 1e12], ['GB', 1e9], ['MB', 1e6], ['KB', 1e3]];
    for (var i = 0; i < u.length; i++) if (b >= u[i][1]) return sig(b / u[i][1], 3) + ' ' + u[i][0];
    return group(b) + ' B';
  }
  function bits(x, n) { var s = x.toString(2); while (s.length < n) s = '0' + s; return s; }
  function phiText(phi) { return fmt(phi / PI, 2) + ' π'; }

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
  ['mz', 'arrows', 'curve', 'circ', 'out', 'chain', 'meter', 'err', 'world', 'tally', 'sign'].forEach(function (k) { CV[k] = new Cv('cv-' + k); });

  /* ---------- drawing helpers ---------- */
  function font(size, weight) { return (weight || 600) + ' ' + size + 'px Inter, system-ui, sans-serif'; }
  function text(ctx, s, x, y, size, col, weight, align, base) {
    ctx.font = font(size, weight); ctx.fillStyle = col; ctx.textAlign = align || 'left'; ctx.textBaseline = base || 'middle'; ctx.fillText(s, x, y);
  }
  function tw(ctx, s, size, weight) { ctx.font = font(size, weight); return ctx.measureText(s).width; }
  // a flat arrow from (x0, y0) to (x1, y1): shaft and a filled head
  function arrow(ctx, x0, y0, x1, y1, col, w, head) {
    var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
    if (L < 0.4) return;
    var ux = dx / L, uy = dy / L, h = Math.min(head, L * 0.55), hw = Math.max(h * 0.5, w * 1.1);
    var bx = x1 - ux * h, by = y1 - uy * h;
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(bx + ux * 0.6, by + uy * 0.6); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(bx - uy * hw, by + ux * hw); ctx.lineTo(bx + uy * hw, by - ux * hw); ctx.closePath(); ctx.fill();
  }
  function dot(ctx, x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function dashed(ctx, on) { ctx.setLineDash(on ? [5, 4] : []); }
  function line(ctx, x0, y0, x1, y1, col, w) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
  // 10^e as text with a raised exponent, right- or left-aligned at (x, y)
  function pow10(ctx, e, x, y, size, col, align) {
    var b = '10', ex = fmt(e, 0), wb = tw(ctx, b, size, 600), we = tw(ctx, ex, size * 0.72, 600), W = wb + we + 1;
    var x0 = align === 'right' ? x - W : align === 'center' ? x - W / 2 : x;
    text(ctx, b, x0, y, size, col, 600, 'left');
    text(ctx, ex, x0 + wb + 1, y - size * 0.38, size * 0.72, col, 600, 'left');
  }

  /* ---------- state ---------- */
  var UI = { tab: 'interf' };
  var I = { phi: 0, playing: !reduceMotion, mode: 'arrows', photons: !reduceMotion, photonsList: [], clicks: [], nextPhoton: 0, flash: [0, 0], count: [0, 0], holdUntil: 0 };
  var Q = { src: 'hook', n: 4, depth: 4, seed: 1, circ: null, sim: null, x: 0, chain: null, tool: 'H', pending: null, hover: null,
            N: 0, sr: 0, si: 0, u: null, hist: [], playing: false, target: 1000, t0: 0, picks: [], started: false, lastErr: null };
  var F = { N: 16, T: 1.0, method: 'mc', playing: !reduceMotion, M: 0, plus: 0, hist: [], u: null, cyc: null, ls: null, refs: {}, last: null, shownAt: 0, t0: 0 };
  var dirty = true, intro = !reduceMotion, lastT = 0;

  /* URL parameters: tab=interf|circ|sign, phi (units of pi), coins=1, play=0, src=hook|vote|random|build, n, depth, seed, x (bits),
     N (samples taken at once, then paused), Np, T, det=1, M (sign samples at once), nointro */
  var Qp = new URLSearchParams(location.search), preN = 0, preM = 0;
  (function () {
    var any = false;
    if (/^(interf|circ|sign)$/.test(Qp.get('tab'))) { UI.tab = Qp.get('tab'); any = true; }
    if (Qp.has('phi')) { var p = parseFloat(Qp.get('phi')); if (isFinite(p)) { I.phi = clamp(p, 0, 2) * PI; I.playing = false; any = true; } }
    if (Qp.get('coins') === '1') I.mode = 'coins';
    if (Qp.get('play') === '0') { I.playing = false; F.playing = false; }
    if (/^(hook|vote|random|build)$/.test(Qp.get('src'))) Q.src = Qp.get('src');
    if (Qp.has('n')) Q.n = clamp(parseInt(Qp.get('n'), 10) || 4, 1, 8);
    if (Qp.has('depth')) Q.depth = clamp(parseInt(Qp.get('depth'), 10) || 4, 1, 8);
    if (Qp.has('seed')) Q.seed = (parseInt(Qp.get('seed'), 10) || 1) >>> 0;
    if (Qp.has('N')) preN = clamp(parseInt(Qp.get('N'), 10) || 0, 0, 1000000);
    if (Qp.has('Np')) F.N = clamp(parseInt(Qp.get('Np'), 10) || 16, 1, 64);
    if (Qp.has('T')) { var t = parseFloat(Qp.get('T')); if (isFinite(t)) F.T = clamp(t, 0.25, 3); }
    if (Qp.get('det') === '1') F.method = 'det';
    if (Qp.has('M')) { preM = clamp(parseInt(Qp.get('M'), 10) || 0, 0, 1000000); F.playing = false; }
    if (any || Qp.has('nointro')) intro = false;
  })();

  /* =====================================================================================================
     Tab 1: the interferometer
     ===================================================================================================== */
  var MZ = null;                                     // geometry, in canvas px, set on draw
  function mzGeom(w, h) {
    var x1 = w * 0.24, x2 = w * 0.70, yb = h * 0.76, yt = h * 0.30;
    return { src: [w * 0.035, yb], bs1: [x1, yb], m1: [x1, yt], m2: [x2, yb], bs2: [x2, yt], d1: [w * 0.91, yt], d2: [x2, h * 0.075], plate: [x1 + 0.64 * (x2 - x1), yt], s: Math.min(w, h) };
  }
  function lerp2(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  function along(pts, t) {                         // a point a fraction t of the way along a polyline
    var L = [], tot = 0, i;
    for (i = 1; i < pts.length; i++) { L.push(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); tot += L[i - 1]; }
    var d = clamp(t, 0, 1) * tot;
    for (i = 0; i < L.length; i++) { if (d <= L[i] || i === L.length - 1) return lerp2(pts[i], pts[i + 1], L[i] ? d / L[i] : 0); d -= L[i]; }
    return pts[pts.length - 1];
  }
  var T_IN = 0.17, T_ARM = 0.80, T_PH = 1.7;        // photon timeline: to the first splitter, through the arms, to a detector (s)
  function emitPhoton(now) {
    var m = SOP.mz(I.phi), coins = I.mode === 'coins';
    var det = coins ? (Math.random() < 0.5 ? 0 : 1) : (Math.random() < m.P1 ? 0 : 1);
    I.photonsList.push({ t0: now, det: det, arm: Math.random() < 0.5 ? 0 : 1, coins: coins, phi: I.phi, done: false });
  }
  function stepPhotons(now) {
    if (I.photons && now >= I.nextPhoton) { emitPhoton(now); I.nextPhoton = now + 0.62; }
    for (var i = I.photonsList.length - 1; i >= 0; i--) {
      var p = I.photonsList[i], u = (now - p.t0) / T_PH;
      if (!p.done && u >= 1) {
        p.done = true; I.count[p.det]++; I.flash[p.det] = now;
        I.clicks.push({ phi: p.phi, det: p.det, coins: p.coins });
        if (I.clicks.length > 4000) I.clicks.shift();
      }
      if (u > 1.25) I.photonsList.splice(i, 1);
    }
  }
  function drawMZ(now) {
    var cv = CV.mz; if (!cv.fit()) return;
    var ctx = cv.ctx, w = cv.w, h = cv.h, G = mzGeom(w, h), s = G.s, coins = I.mode === 'coins';
    MZ = G;
    // beams (faint), splitters, mirrors, plate, detectors
    ctx.lineCap = 'round';
    var beam = rgba(C.amp, 0.22);
    [[G.src, G.bs1], [G.bs1, G.m2], [G.m2, G.bs2], [G.bs1, G.m1], [G.m1, G.bs2], [G.bs2, G.d1], [G.bs2, G.d2]].forEach(function (seg) {
      line(ctx, seg[0][0], seg[0][1], seg[1][0], seg[1][1], beam, 2.2);
    });
    var d = s * 0.045;
    function splitter(p, mirror) {
      ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(-PI / 4);
      ctx.fillStyle = mirror ? '#c9ced6' : rgba('#9fd8ff', 0.35); ctx.strokeStyle = mirror ? '#eef1f5' : '#9fd8ff'; ctx.lineWidth = 1.2;
      ctx.fillRect(-d * 1.25, -d * 0.16, d * 2.5, d * 0.32); ctx.strokeRect(-d * 1.25, -d * 0.16, d * 2.5, d * 0.32);
      if (mirror) { ctx.fillStyle = '#6e7681'; ctx.fillRect(-d * 1.25, d * 0.16, d * 2.5, d * 0.16); }
      ctx.restore();
    }
    splitter(G.bs1, false); splitter(G.bs2, false); splitter(G.m1, true); splitter(G.m2, true);
    // the phase plate on the upper arm: a slab whose thickness tracks phi
    var pw = s * (0.02 + 0.03 * (I.phi / TAU)), ph = s * 0.085;
    ctx.fillStyle = rgba(C.amp2, 0.25); ctx.strokeStyle = C.amp2; ctx.lineWidth = 1.2;
    rr(ctx, G.plate[0] - pw / 2, G.plate[1] - ph / 2, pw, ph, 3); ctx.fill(); ctx.stroke();
    text(ctx, 'φ = ' + phiText(I.phi), G.plate[0], G.plate[1] - ph / 2 - 11, 13, C.white, 700, 'center');
    // source
    rr(ctx, G.src[0] - 2, G.src[1] - s * 0.04, s * 0.085, s * 0.08, 4); ctx.fillStyle = '#2a2e35'; ctx.fill(); ctx.strokeStyle = '#6e7681'; ctx.lineWidth = 1.2; ctx.stroke();
    text(ctx, 'one photon', G.src[0], G.src[1] + s * 0.075, 11.5, C.tick, 600, 'left');
    text(ctx, 'at a time', G.src[0], G.src[1] + s * 0.075 + 14, 11.5, C.tick, 600, 'left');
    // labels
    text(ctx, 'beam splitter', G.bs1[0] + s * 0.05, G.bs1[1] + s * 0.06, 11.5, C.tick, 600, 'left');
    text(ctx, 'mirror', G.m1[0] - s * 0.065, G.m1[1], 11.5, C.tick, 600, 'right');
    text(ctx, 'mirror', G.m2[0] + s * 0.03, G.m2[1] + s * 0.06, 11.5, C.tick, 600, 'left');
    text(ctx, 'upper arm', G.m1[0] - 10, (G.m1[1] + G.bs1[1]) / 2, 11, C.amp2, 600, 'right');      // left of its climb: the photons' arrows ride to their right
    text(ctx, 'lower arm', (G.bs1[0] + G.m2[0]) / 2, G.bs1[1] - 12, 11, C.amp, 600, 'center');
    // detectors with their click counts
    [[G.d1, 0, 'detector 1'], [G.d2, 1, 'detector 2']].forEach(function (D) {
      var p = D[0], k = D[1], fl = clamp(1 - (now - I.flash[k]) / 0.45, 0, 1), r = s * 0.045;
      if (fl > 0) { ctx.fillStyle = rgba(C.amber, 0.35 * fl); ctx.beginPath(); ctx.arc(p[0], p[1], r * (1.2 + 0.6 * fl), 0, TAU); ctx.fill(); }
      ctx.fillStyle = fl > 0 ? 'rgb(' + hex(C.amber).map(function (v, j) { return Math.round(42 + (v - 42) * fl); }).join(',') + ')' : '#2a2e35';
      ctx.strokeStyle = '#8b909a'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (k === 0) ctx.arc(p[0], p[1], r, -PI / 2, PI / 2); else ctx.arc(p[0], p[1], r, 0, PI);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      if (k === 0) {
        text(ctx, D[2], p[0] + r * 0.2, p[1] + r + 14, 11.5, C.sub, 700, 'right');
        text(ctx, group(I.count[0]) + ' clicks', p[0] + r * 0.2, p[1] + r + 29, 12, C.white, 800, 'right');
      } else {
        text(ctx, D[2], p[0] + r + 8, p[1] - 2, 11.5, C.sub, 700, 'left');
        text(ctx, group(I.count[1]) + ' clicks', p[0] + r + 8, p[1] + 13, 12, C.white, 800, 'left');
      }
    });
    // photons in flight
    var lower = [G.bs1, G.m2, G.bs2], upper = [G.bs1, G.m1, G.bs2];
    I.photonsList.forEach(function (p) {
      var u = (now - p.t0) / T_PH; if (u < 0 || u > 1) return;
      var tA = T_IN, tB = T_ARM, out = p.det === 0 ? G.d1 : G.d2, r = s * 0.016;
      if (u < tA) { var q = lerp2(G.src, G.bs1, u / tA); dot(ctx, q[0], q[1], r * 1.25, C.amber); return; }
      if (u < tB) {
        var v = (u - tA) / (tB - tA);
        var arms = p.coins ? [p.arm] : [0, 1];
        arms.forEach(function (arm) {
          var q = along(arm === 0 ? lower : upper, v), a = p.coins ? 1 : 0.75;
          dot(ctx, q[0], q[1], r * (p.coins ? 1.25 : 1.0), rgba(C.amber, a));
          if (!p.coins) {                            // the arm's arrow: the upper one turns by phi as it crosses the plate
            var ang = 0;
            if (arm === 1 && q[1] < G.m1[1] + 1) { var xs = G.plate[0] - s * 0.04, xe = G.plate[0] + s * 0.04; ang = p.phi * clamp((q[0] - xs) / (xe - xs), 0, 1); }
            var L = s * 0.05, ax = q[0] + 7, ay = q[1] - 15;
            arrow(ctx, ax, ay, ax + L * Math.cos(ang), ay - L * Math.sin(ang), arm === 0 ? C.amp : C.amp2, 2, 6);
          }
        });
        return;
      }
      var q2 = lerp2(G.bs2, out, (u - tB) / (1 - tB));
      dot(ctx, q2[0], q2[1], r * 1.25, C.amber);
    });
    $('mz-note').innerHTML = coins
      ? '<b>Coins:</b> at each splitter the photon picks a way, fifty-fifty. Four histories, each with chance ¼; each detector collects two of them, so it clicks half the time whatever the phase.'
      : '<b>Arrows:</b> each way to a detector gets an arrow. The upper arm is longer by a phase <i>φ</i>, so its arrow turns. Clicks: ' +
        group(I.count[0]) + ' at detector 1, ' + group(I.count[1]) + ' at detector 2 since the last reset.';
  }
  function drawArrows() {
    var cv = CV.arrows; if (!cv.fit()) return;
    var ctx = cv.ctx, w = cv.w, h = cv.h, m = SOP.mz(I.phi), coins = I.mode === 'coins';
    var rows = [['into detector 1', m.d1, m.P1], ['into detector 2', m.d2, m.P2]];
    var rowH = h / 2, barW = Math.max(26, w * 0.08), barX = w - barW - 16, areaW = barX - 22;
    rows.forEach(function (row, k) {
      var y0 = k * rowH;
      if (k === 1) line(ctx, 8, y0, w - 8, y0, C.grid, 1);
      text(ctx, 'detector ' + (k + 1), barX + barW / 2, y0 + 13, 11.5, C.sub, 800, 'center');
      // px per unit amplitude: the full sum (length 1) spans sc; the second arrow (length 1/2) may point up or down from the joint
      var sc = Math.min(areaW * 0.94, rowH - 22), ox = 12 + (areaW - sc) / 2, oy = y0 + rowH / 2 + 2;
      var a = row[1][0], b = row[1][1];
      var jx = ox + a[0] * sc, jy = oy - a[1] * sc;  // the joint: the first arrow's head
      var tx = jx + b[0] * sc, ty = jy - b[1] * sc;
      var al = coins ? 0.16 : 1;
      // the angle between them, centred on the joint and under the arrows
      var ang = Math.atan2(b[1], b[0]);
      if (!coins && Math.abs(ang) > 0.02) {
        ctx.strokeStyle = rgba(C.amber, 0.9); ctx.lineWidth = 1.6; ctx.beginPath();
        ctx.arc(jx, jy, sc * 0.13, 0, -ang, ang > 0); ctx.stroke();
        var mid = ang / 2;
        text(ctx, k === 0 ? 'φ' : 'φ + π', jx + Math.cos(mid) * (sc * 0.13 + 12), jy - Math.sin(mid) * (sc * 0.13 + 12), 13, C.amber, 700, 'center');
      }
      ctx.globalAlpha = al;
      var Ls = Math.hypot(tx - ox, ty - oy);
      if (Ls > 1.5) arrow(ctx, ox, oy, tx, ty, C.sum, 4.6, 13);           // the sum, wider and underneath
      arrow(ctx, ox, oy, jx, jy, C.amp, 3.2, 12);
      arrow(ctx, jx, jy, tx, ty, C.amp2, 2.2, 11);
      dot(ctx, jx, jy, 3.2, C.amp2);                 // the joint: the second arrow starts on the first one's head
      dot(ctx, ox, oy, 4.2, C.sum);
      ctx.globalAlpha = 1;
      // the chance bar
      var by0 = y0 + 44, bh = rowH - 54, P = coins ? 0.5 : row[2];
      rr(ctx, barX, by0, barW, bh, 4); ctx.fillStyle = C.grid; ctx.fill();
      if (coins) {
        ctx.fillStyle = C.prob; rr(ctx, barX, by0 + bh * 0.75, barW, bh * 0.25, 3); ctx.fill();
        ctx.fillStyle = rgba(C.prob, 0.75); rr(ctx, barX, by0 + bh * 0.5, barW, bh * 0.25 - 1.5, 3); ctx.fill();
        text(ctx, '¼', barX + barW / 2, by0 + bh * 0.875, 13, '#0d2a26', 800, 'center');
        text(ctx, '¼', barX + barW / 2, by0 + bh * 0.625, 13, '#0d2a26', 800, 'center');
        text(ctx, 'two histories, ¼ each: chances add', 12 + areaW / 2, y0 + rowH - 12, 12, C.prob, 700, 'center');
      } else if (P > 0.002) { ctx.fillStyle = C.prob; rr(ctx, barX, by0 + bh * (1 - P), barW, bh * P, Math.min(4, bh * P / 2)); ctx.fill(); }
      text(ctx, Math.round(100 * P) + '%', barX + barW / 2, y0 + 30, 15, C.white, 800, 'center');
    });
    $('arrows-title').textContent = coins ? 'Coins instead of arrows' : 'The two arrows, head to tail';
    var x1 = m.P1;
    $('arrows-note').innerHTML = coins
      ? 'Coins can\'t go negative: the two histories into each detector add to ½ at every phase.'
      : (x1 > 0.995 ? 'At <i>φ</i> = 0 the arrows into detector 1 point the same way and add to full length; into detector 2 they point opposite ways and cancel.'
        : x1 < 0.005 ? 'At <i>φ</i> = π the arrows into detector 1 cancel to nothing: it stays dark. Into detector 2 they line up.'
          : 'The sum\'s length squared is the chance. Turn <i>φ</i> and one total shrinks as the other grows.');
  }
  function drawCurve() {
    var cv = CV.curve; if (!cv.fit()) return;
    var ctx = cv.ctx, w = cv.w, h = cv.h, coins = I.mode === 'coins';
    var L = 40, R = 12, T = 14, B = 34, pw = w - L - R, ph = h - T - B;
    function X(p) { return L + pw * p / TAU; } function Y(v) { return T + ph * (1 - v); }
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
    [0, 0.25, 0.5, 0.75, 1].forEach(function (v) { line(ctx, L, Y(v), L + pw, Y(v), C.grid, 1); text(ctx, v === 0.5 ? '½' : String(v), L - 8, Y(v), 11.5, C.tick, 600, 'right'); });
    ['0', 'π/2', 'π', '3π/2', '2π'].forEach(function (s, k) { var x = X(k * PI / 2); line(ctx, x, T + ph, x, T + ph + 4, C.tick, 1); text(ctx, s, x, T + ph + 14, 11.5, C.tick, 600, 'center'); });
    text(ctx, 'phase φ', L + pw / 2, h - 6, 11.5, C.tick, 600, 'center');
    function curve(f, col, wd, dash, al) {
      ctx.globalAlpha = al; dashed(ctx, dash); ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.beginPath();
      for (var i = 0; i <= 160; i++) { var p = TAU * i / 160, y = Y(f(p)); if (i) ctx.lineTo(X(p), y); else ctx.moveTo(X(p), y); }
      ctx.stroke(); dashed(ctx, false); ctx.globalAlpha = 1;
    }
    curve(function () { return 0.5; }, C.prob, coins ? 3 : 2, true, 1);
    curve(function (p) { return Math.cos(p / 2) * Math.cos(p / 2); }, C.amp, 2.6, false, coins ? 0.3 : 1);
    curve(function (p) { return Math.sin(p / 2) * Math.sin(p / 2); }, C.amp2, 2, true, coins ? 0.3 : 1);
    // the clicks, binned by phase: detector 1's share with its binomial error bar
    var nb = 24, cnt = new Float64Array(nb), d1 = new Float64Array(nb);
    I.clicks.forEach(function (c) { if (c.coins !== coins) return; var b = Math.min(nb - 1, Math.floor(c.phi / TAU * nb)); cnt[b]++; if (c.det === 0) d1[b]++; });
    for (var b = 0; b < nb; b++) if (cnt[b] >= 3) {
      var f = d1[b] / cnt[b], e = Math.sqrt(Math.max(f * (1 - f), 0.25 / cnt[b]) / cnt[b]), x = X((b + 0.5) * TAU / nb);
      line(ctx, x, Y(clamp(f + e, 0, 1)), x, Y(clamp(f - e, 0, 1)), rgba(C.white, 0.55), 1.4);
      dot(ctx, x, Y(f), 3.2, C.white);
    }
    // where the phase is now
    var xp = X(I.phi), m = SOP.mz(I.phi);
    line(ctx, xp, T, xp, T + ph, rgba(C.amber, 0.7), 1.2);
    if (!coins) { dot(ctx, xp, Y(m.P1), 5, C.amp); dot(ctx, xp, Y(m.P2), 4.2, C.amp2); }
    else dot(ctx, xp, Y(0.5), 5, C.prob);
    if (coins) text(ctx, 'coins: ½', L + 6, T + 10, 11.5, C.prob, 700, 'left');
    else {                                           // each label by its curve's start, where the other curve is far away
      text(ctx, 'detector 1', L + pw * 0.11, Y(0.955), 11.5, C.amp, 700, 'left');
      text(ctx, 'detector 2', L + pw * 0.11, Y(0.045), 11.5, C.amp2, 700, 'left');
    }
    text(ctx, '● clicks counted', L + pw - 4, T + ph - 10, 11, rgba(C.white, 0.8), 600, 'right');
  }

  /* =====================================================================================================
     Tab 2: circuits
     ===================================================================================================== */
  var MAXDRAW = 4096, MAXCOL = 16;
  function setCircuit(circ, keepX) {
    Q.circ = circ;
    Q.sim = circ ? SOP.simulate(circ) : null;
    if (Q.src === 'hook') { Q.x = 0; Q.chain = SOP.hookChain(); Q.W = Q.chain.W; Q.Sr = Q.chain.Sr; Q.Si = Q.chain.Si; Q.count = Q.chain.n; resetSampler(); return; }
    var s = Q.sim, N = s.N;
    if (!keepX || Q.x >= N || !(s.W[Q.x] > 0)) Q.x = defaultOutput();
    pickOutput(Q.x);
  }
  function defaultOutput() {
    var s = Q.sim, N = s.N, rows = [];
    if (Q.src === 'vote') return 0;
    for (var x = 0; x < N; x++) if (s.W[x] > 0) rows.push([+(Math.hypot(s.re[x], s.im[x]) / s.W[x]).toPrecision(10), x]);   // 10 digits, so equal signs tie and the lower output wins
    if (!rows.length) return 0;
    rows.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    return rows[Math.floor((rows.length - 1) / 2)][1];          // the median average sign (the lower middle when even)
  }
  function pickOutput(x) {
    var s = Q.sim; Q.x = x;
    Q.W = s.W[x]; Q.Sr = s.re[x]; Q.Si = s.im[x]; Q.count = s.count[x];
    Q.chain = SOP.paths(s, x, MAXDRAW);
    Q.real = false;
    if (Q.chain && Q.chain.n) {
      var ch = Q.chain, real = true, k;
      for (k = 0; k < ch.n; k++) if (Math.abs(ch.im[k]) > 1e-12) { real = false; break; }
      if (real) {                                       // as in the lecture: the plus votes, then the minus votes
        var idx = []; for (k = 0; k < ch.n; k++) idx.push(k);
        idx.sort(function (a, b) { return (ch.re[b] > 0) - (ch.re[a] > 0) || a - b; });
        Q.chain = SOP.chain(Float64Array.from(idx.map(function (k) { return ch.re[k]; })), new Float64Array(ch.n));
        Q.real = true;
      }
    }
    resetSampler();
  }
  function resetSampler() {
    Q.N = 0; Q.sr = 0; Q.si = 0; Q.hist = []; Q.picks = []; Q.lastErr = null;
    Q.u = SOP.rng(1000003 + 7919 * Q.x + 31 * Q.seed);
    Q.t0 = performance.now() / 1000;
    Q.nextCheck = 1;
    dirty = true;
  }
  function takeSamples(k) {
    var ch = Q.chain, now = performance.now() / 1000;
    for (var j = 0; j < k; j++) {
      var re, im, idx = -1;
      if (ch && ch.n) { idx = SOP.pickArrow(ch, Q.u()); re = ch.re[idx]; im = ch.im[idx]; }
      else if (Q.sim && Q.W > 0) { var p = SOP.samplePath(Q.sim, Q.x, Q.u); if (!p) return; re = p.re; im = p.im; }
      else return;
      var L = Math.hypot(re, im); Q.sr += re / L; Q.si += im / L; Q.N++;
      if (j >= k - 48) Q.picks.push([idx, now, re / L, im / L]);
      if (Q.N >= Q.nextCheck) {
        var er = Math.hypot(Q.W * Q.sr / Q.N - Q.Sr, Q.W * Q.si / Q.N - Q.Si);
        Q.hist.push([Q.N, er]);
        Q.nextCheck = Math.max(Q.N + 1, Math.ceil(Q.nextCheck * 1.12));
      }
    }
    if (Q.picks.length > 96) Q.picks.splice(0, Q.picks.length - 96);
  }
  var RATE = 0.5;                                       // decades of samples per second while sampling
  function stepSampler(now) {
    if (!Q.playing) return;
    var want = Math.min(Q.target, Math.floor(Math.pow(10, (now - Q.t0) * RATE)));
    if (want > Q.N) takeSamples(Math.min(want - Q.N, Q.chain ? 60000 : 15000));
    if (Q.N >= Q.target) { Q.playing = false; syncCircButtons(); }
    dirty = true;
  }
  function startSampling() {
    if (Q.N >= Q.target) resetSampler();
    Q.t0 = performance.now() / 1000 - Math.log10(Math.max(1, Q.N)) / RATE;
    Q.playing = true; Q.started = true; syncCircButtons();
  }
  function syncCircButtons() { $('c-play').textContent = Q.playing ? '❚❚ Pause' : (Q.N >= Q.target ? '↻ Sample again' : '▶ Sample'); }

  function buildSource() {
    if (Q.src === 'hook') return null;
    if (Q.src === 'vote') return SOP.lectureCircuit();
    if (Q.src === 'random') return SOP.randomCircuit(Q.n, Q.depth, Q.seed);
    return Q.circ && Q.circ.n ? Q.circ : SOP.sandwich(Q.n);
  }
  function loadSource(keepX) {
    var c = buildSource();
    if (c && Q.src !== 'build') { Q.n = c.n; }
    setCircuit(c ? { n: c.n, gates: c.gates.map(function (g) { return { t: g.t, q: g.q.slice(), col: g.col }; }) } : null, keepX);
    syncCircControls();
  }
  function syncCircControls() {
    document.querySelectorAll('#c-src button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.src === Q.src)); });
    $('c-row1').hidden = Q.src === 'hook';
    $('kq-n').hidden = Q.src === 'hook' || Q.src === 'vote';
    $('kq-depth').hidden = Q.src !== 'random';
    $('c-new').hidden = Q.src !== 'random';
    $('palette').hidden = false;
    $('k-n').value = Q.n; $('o-n').textContent = Q.n;
    $('k-depth').value = Q.depth; $('o-depth').textContent = Q.depth;
    document.querySelectorAll('#palette .gate-pick').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.g === Q.tool)); });
    syncCircButtons();
  }

  // ---- the circuit diagram and its editor
  var CL = null;                                        // layout of the circuit canvas
  function circLayout(w, h) {
    var n = Q.circ.n, last = -1;
    Q.circ.gates.forEach(function (g) { last = Math.max(last, g.col); });
    var cols = clamp(Math.max(8, last + 2), 1, MAXCOL);
    var left = 62, right = 14, cw = Math.min(56, (w - left - right) / cols), dy = Math.min(30, (h - 22) / n), top = (h - dy * (n - 1)) / 2;
    return { n: n, cols: cols, left: left, cw: cw, dy: dy, top: top, x: function (c) { return left + cw * (c + 0.5); }, y: function (q) { return top + dy * q; } };
  }
  function gateAt(col, q) {
    var gs = Q.circ.gates;
    for (var i = 0; i < gs.length; i++) {
      var g = gs[i]; if (g.col !== col) continue;
      var lo = Math.min.apply(null, g.q), hi = Math.max.apply(null, g.q);
      if (q >= lo && q <= hi) return i;
    }
    return -1;
  }
  function drawGate(ctx, g, L, alpha) {
    var x = L.x(g.col), sz = Math.min(L.cw, L.dy) * 0.78, fork = SOP.isFork(g);
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    if (g.q.length > 1) {
      var ys = g.q.map(L.y), lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys);
      var col = g.t === 'CZ' ? C.cost : '#c9ced6';
      line(ctx, x, lo, x, hi, col, 1.8);
      g.q.forEach(function (q, k) {
        var y = L.y(q);
        if (g.t === 'CCX' && k === 2) {
          var r = sz * 0.34; ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.fillStyle = C.panel;
          ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke();
          line(ctx, x - r, y, x + r, y, col, 1.8); line(ctx, x, y - r, x, y + r, col, 1.8);
        } else dot(ctx, x, y, Math.max(3.2, sz * 0.14), col);
      });
    } else {
      var y = L.y(g.q[0]), lab = { H: 'H', SX: '√X', SY: '√Y', SW: '√W', X: 'X', Z: 'Z', S: 'S' }[g.t];
      rr(ctx, x - sz / 2, y - sz / 2, sz, sz, 4);
      ctx.fillStyle = fork ? '#1f3550' : (g.t === 'X' ? '#2c3036' : '#43262c'); ctx.fill();
      ctx.strokeStyle = fork ? C.amp : (g.t === 'X' ? '#9aa1ab' : C.cost); ctx.lineWidth = 1.4; ctx.stroke();
      text(ctx, lab, x, y + 0.5, lab.length > 1 ? Math.min(12, sz * 0.42) : Math.min(14, sz * 0.5), C.white, 800, 'center');
    }
    ctx.globalAlpha = 1;
  }
  function drawCirc() {
    var cv = CV.circ; if (Q.src === 'hook' || !cv.fit()) return;
    var ctx = cv.ctx, w = cv.w, h = cv.h, L = circLayout(w, h); CL = L;
    var editing = true;
    // the cells, faintly, so there is somewhere to click
    for (var c = 0; c < L.cols; c++) for (var q = 0; q < L.n; q++) {
      var hov = Q.hover && Q.hover[0] === c && Q.hover[1] === q;
      if (hov && editing) { rr(ctx, L.x(c) - L.cw / 2 + 2, L.y(q) - L.dy / 2 + 2, L.cw - 4, L.dy - 4, 5); ctx.fillStyle = rgba(C.amber, 0.12); ctx.fill(); }
    }
    for (q = 0; q < L.n; q++) {
      var y = L.y(q);
      line(ctx, L.left - 4, y, L.x(L.cols - 1) + L.cw / 2, y, '#4a505a', 1.4);
      text(ctx, 'q' + (q + 1), 8, y, 12, C.spin, 800, 'left');
      text(ctx, '|0⟩', L.left - 8, y, 12.5, C.sub, 600, 'right');
    }
    Q.circ.gates.forEach(function (g) { drawGate(ctx, g, L); });
    if (Q.pending) {                                    // a two- or three-qubit gate half placed
      Q.pending.q.forEach(function (qq) { dot(ctx, L.x(Q.pending.col), L.y(qq), 5, C.amber); });
      text(ctx, Q.pending.t === 'CZ' ? 'click the second qubit' : (Q.pending.q.length === 1 ? 'click the second control' : 'click the target'),
        L.x(Q.pending.col) + 10, L.y(Q.pending.q[Q.pending.q.length - 1]) - L.dy / 2 + 2, 11.5, C.amber, 700, 'left');
    }
    // forks and paths
    var s = Q.sim, forks = s.forks;
    $('circ-sub').innerHTML = forks + ' fork' + (forks === 1 ? '' : 's') + ' · 2<sup>' + forks + '</sup> = ' + (forks <= 40 ? group(Math.pow(2, forks)) : sciL(forks * Math.log10(2), 2, true)) +
      ' paths · ' + (Q.count <= 1e15 ? group(Q.count) : sciL(Math.log10(Q.count), 2, true)) + ' into ' + bits(Q.x, s.n);
  }
  function circPointer(e, click) {
    if (!CL || Q.src === 'hook') return;
    var r = CV.circ.el.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    var c = Math.floor((mx - CL.left) / CL.cw), q = Math.round((my - CL.top) / CL.dy);
    var inside = c >= 0 && c < CL.cols && q >= 0 && q < CL.n && Math.abs(my - CL.y(q)) <= CL.dy / 2;
    Q.hover = inside ? [c, q] : null; dirty = true;
    if (!click || !inside) return;
    editAt(c, q);
  }
  function editAt(c, q) {
    if (Q.src !== 'build') { Q.src = 'build'; }
    var gs = Q.circ.gates, t = Q.tool, k;
    function removeSpan(col, lo, hi) {
      for (var i = gs.length - 1; i >= 0; i--) {
        var g = gs[i]; if (g.col !== col) continue;
        var a = Math.min.apply(null, g.q), b = Math.max.apply(null, g.q);
        if (b >= lo && a <= hi) gs.splice(i, 1);
      }
    }
    if (t === 'erase') { k = gateAt(c, q); if (k >= 0) gs.splice(k, 1); Q.pending = null; }
    else if (t === 'CZ' || t === 'CCX') {
      var need = t === 'CZ' ? 2 : 3;
      if (!Q.pending || Q.pending.t !== t || Q.pending.col !== c) Q.pending = { t: t, col: c, q: [q] };
      else if (Q.pending.q.indexOf(q) < 0) Q.pending.q.push(q);
      if (Q.pending.q.length === need) {
        var qs = Q.pending.q, lo = Math.min.apply(null, qs), hi = Math.max.apply(null, qs);
        removeSpan(c, lo, hi);
        gs.push({ t: t, q: qs.slice(), col: c });
        Q.pending = null;
      }
    } else { removeSpan(c, q, q); gs.push({ t: t, q: [q], col: c }); Q.pending = null; }
    setCircuit(Q.circ, true); syncCircControls();
  }

  // ---- outputs: chance up, average sign down
  var OL = null;
  function drawOut() {
    var cv = CV.out; if (Q.src === 'hook' || !cv.fit()) return;
    var ctx = cv.ctx, w = cv.w, h = cv.h, s = Q.sim, N = s.N, L = 36, R = 8, mid = h * 0.52, top = 22, bot = h - 30;
    var bw = (w - L - R) / N, pmax = 0, x;
    for (x = 0; x < N; x++) pmax = Math.max(pmax, s.re[x] * s.re[x] + s.im[x] * s.im[x]);
    pmax = Math.max(pmax, 1e-9);
    OL = { L: L, bw: bw, N: N };
    line(ctx, L, mid, w - R, mid, '#4a505a', 1);
    text(ctx, 'chance', 2, top - 12, 10.5, C.prob, 700, 'left');
    text(ctx, 'average sign', 2, h - 8, 10.5, C.white, 700, 'left');
    function SG(v) { return v > 0 ? clamp((Math.log10(v) + 3) / 3, 0, 1) : 0; }       // 1 -> full, 10^-3 -> none
    [[1, '1'], [0.1, '0.1'], [0.01, '0.01']].forEach(function (tk) { var yy = mid + 1 + (bot - mid - 1) * SG(tk[0]); line(ctx, L - 3, yy, w - R, yy, rgba(C.white, 0.08), 1); text(ctx, tk[1], L - 5, yy, 9.5, C.tick, 600, 'right'); });
    for (x = 0; x < N; x++) {
      var P = (s.re[x] * s.re[x] + s.im[x] * s.im[x]) / pmax, sg = s.W[x] > 0 ? Math.hypot(s.re[x], s.im[x]) / s.W[x] : 0;
      var bx = L + x * bw, gap = bw > 6 ? 1 : 0, sel = x === Q.x, hov = OL.hover === x;
      ctx.fillStyle = sel ? C.prob : rgba(C.prob, hov ? 0.85 : 0.6);
      ctx.fillRect(bx + gap / 2, mid - (mid - top) * P, Math.max(0.6, bw - gap), (mid - top) * P);
      ctx.fillStyle = sel ? C.white : rgba(C.white, hov ? 0.7 : 0.45);
      ctx.fillRect(bx + gap / 2, mid + 1, Math.max(0.6, bw - gap), (bot - mid - 1) * SG(sg));
    }
    var sx = L + (Q.x + 0.5) * bw;
    ctx.strokeStyle = C.amber; ctx.lineWidth = 1.6; ctx.strokeRect(L + Q.x * bw - 1, top - 2, bw + 2, bot - top + 4);
    var lab = bits(Q.x, s.n);
    text(ctx, lab, clamp(sx, L + 20, w - R - 20), top - 12, 12, C.amber, 800, 'center');
    var P0 = Q.Sr * Q.Sr + Q.Si * Q.Si, mem = SOP.memoryBytes(s.n);
    $('out-note').innerHTML = 'Output <b>' + lab + '</b>: chance ' + sig(100 * P0, 3) + '%, average sign ' + (Q.W > 0 ? sig(Math.hypot(Q.Sr, Q.Si) / Q.W, 2) : '–') +
      '. Storing all ' + N + ' amplitudes: 16 B × 2<sup>' + s.n + '</sup> = ' + bytes(mem) + '; at 50 qubits, 18 PB.';
  }
  function outPointer(e, click) {
    if (!OL) return;
    var r = CV.out.el.getBoundingClientRect(), x = Math.floor((e.clientX - r.left - OL.L) / OL.bw);
    OL.hover = x >= 0 && x < OL.N ? x : null; dirty = true;
    if (click && OL.hover != null && Q.sim.W[OL.hover] > 0) { pickOutput(OL.hover); }
  }

  // ---- one output's arrows, with the estimate and its error circle
  function drawChain(now) {
    var cv = CV.chain; if (!cv.fit()) return;
    var ctx = cv.ctx, w = cv.w, h = cv.h, ch = Q.chain, W = Q.W, Sr = Q.Sr, Si = Q.Si, S = Math.hypot(Sr, Si);
    var xs = [0, Sr], ys = [0, Si], k, cx = 0, cy = 0;
    if (ch && ch.n) { for (k = 0; k < ch.n; k++) { cx += ch.re[k]; cy += ch.im[k]; xs.push(cx); ys.push(cy); } }
    else { var rr0 = Math.max(S * 1.6, W / Math.sqrt(Math.max(30, Q.target / 10))); xs.push(-rr0, rr0); ys.push(-rr0, rr0); }
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var span = Math.max(x1 - x0, y1 - y0, 1e-9), m = 26, sc = (Math.min(w, h) - 2 * m) / span;
    var ox = w / 2 - (x0 + x1) / 2 * sc, oy = h / 2 + (y0 + y1) / 2 * sc;
    var dy = Q.real ? 16 : 0;                           // a vote's sum (and the estimate) is drawn under its line
    function P(re, im) { return [ox + re * sc, oy - im * sc]; }
    function Pd(re, im) { return [ox + re * sc, oy - im * sc + dy]; }
    // the estimate's error circle (under everything)
    if (Q.N > 0) {
      var e = Pd(W * Q.sr / Q.N, W * Q.si / Q.N), rad = W / Math.sqrt(Q.N) * sc;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
      ctx.fillStyle = rgba(C.cost, 0.07); ctx.beginPath(); ctx.arc(e[0], e[1], rad, 0, TAU); ctx.fill();
      dashed(ctx, true); ctx.strokeStyle = rgba(C.cost, 0.9); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(e[0], e[1], rad, 0, TAU); ctx.stroke(); dashed(ctx, false);
      ctx.restore();
    }
    // the sum, wide and underneath
    var p0 = P(0, 0), pS = Pd(Sr, Si), p0d = Pd(0, 0);
    if (S * sc > 2) arrow(ctx, p0d[0], p0d[1], pS[0], pS[1], C.sum, 4.4, 14);
    if (dy) dot(ctx, p0d[0], p0d[1], 4.4, C.sum);
    // the chain, head to tail
    var glow = {};
    Q.picks.slice(-14).forEach(function (pk) { if (pk[0] >= 0) { var a = clamp(1 - (now - pk[1]) / 0.4, 0, 1); if (a > (glow[pk[0]] || 0)) glow[pk[0]] = a; } });
    if (ch && ch.n) {
      var heads = ch.n <= 400, wid = ch.n <= 16 ? 2.6 : ch.n <= 80 ? 1.8 : ch.n <= 400 ? 1.2 : 0.8, hd = ch.n <= 16 ? 11 : ch.n <= 80 ? 7 : 4.5;
      cx = 0; cy = 0;
      for (var pass = 0; pass < (Q.real ? 2 : 1); pass++) {   // a vote: the plus arrows, then the minus ones over them
        cx = 0; cy = 0;
        for (k = 0; k < ch.n; k++) {
          var a = P(cx, cy); cx += ch.re[k]; cy += ch.im[k]; var b = P(cx, cy);
          var neg = Q.real && ch.re[k] < 0;
          if (Q.real && (neg ? pass === 0 : pass === 1)) continue;
          var col = neg ? C.cost : C.amp, ww = neg ? wid * 0.62 : wid;
          if (heads) arrow(ctx, a[0], a[1], b[0], b[1], col, ww, neg ? hd * 0.85 : hd); else line(ctx, a[0], a[1], b[0], b[1], col, ww);
          if (ch.n <= 16) dot(ctx, a[0], a[1], neg ? 1.8 : 2.2, neg ? C.cost : C.amp2);
        }
      }
      cx = 0; cy = 0;                                   // the arrows just sampled, lit
      for (k = 0; k < ch.n; k++) {
        var a2 = P(cx, cy); cx += ch.re[k]; cy += ch.im[k];
        if (glow[k]) { var b2 = P(cx, cy); ctx.globalAlpha = glow[k]; arrow(ctx, a2[0], a2[1], b2[0], b2[1], C.amber, wid + 1.6, hd + 2); ctx.globalAlpha = 1; }
      }
    } else {
      // too many paths to draw: show the directions of the last samples as spokes from the start
      Q.picks.forEach(function (pk) {
        var a = clamp(1 - (now - pk[1]) / 0.8, 0, 1); if (a <= 0) return;
        ctx.globalAlpha = a * 0.8; arrow(ctx, p0[0], p0[1], p0[0] + pk[2] * 34, p0[1] - pk[3] * 34, C.amber, 1.4, 6); ctx.globalAlpha = 1;
      });
      text(ctx, 'too many paths to draw:', w / 2, h - 30, 12, C.sub, 700, 'center');
      text(ctx, 'the sampler never lists them', w / 2, h - 14, 12, C.tick, 600, 'center');
    }
    dot(ctx, p0[0], p0[1], 4.4, C.sum);
    // the estimate
    if (Q.N > 0) { var e2 = Pd(W * Q.sr / Q.N, W * Q.si / Q.N); dot(ctx, e2[0], e2[1], 5.5, C.prob); ctx.strokeStyle = C.bg; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(e2[0], e2[1], 5.5, 0, TAU); ctx.stroke(); }
    // S label at its head
    if (S * sc > 12) text(ctx, 'S', pS[0] + (Sr >= 0 ? 9 : -9), pS[1] - 10, 15, C.white, 800, Sr >= 0 ? 'left' : 'right');
    var nArrows = Q.src === 'hook' ? ch.n : Q.count;
    $('chain-title').textContent = Q.src === 'hook' ? 'The video\'s ten arrows' : 'The arrows into ' + bits(Q.x, Q.sim.n);
    $('chain-note').innerHTML = (ch && ch.n ? (nArrows === 1 ? 'One path, one arrow' : group(nArrows) + ' arrows') + ', one per path, head to tail; their sum <i>S</i> in white. ' : '') +
      (Q.N ? 'The estimate (teal) sits inside its error circle, radius <i>W</i>/√<i>N</i>' + (!(S > 1e-14) ? '. Here the arrows cancel exactly, <i>S</i> = 0: the circle shrinks, but it is never smaller than <i>S</i>, so sampling can say the chance is small, never that it is zero.' : W / Math.sqrt(Q.N) > S ? ', which still holds the start: the samples can\'t yet tell <i>S</i> from zero.' : ', now smaller than <i>S</i>.') : 'Press <b>Sample</b>: each pick lights its arrow.');
  }
  // ---- the meter: W and S, N, the estimate along S with its error bar
  function drawMeter() {
    var cv = CV.meter; if (!cv.fit()) return;
    var ctx = cv.ctx, w = cv.w, h = cv.h, W = Q.W, S = Math.hypot(Q.Sr, Q.Si), sw = W > 0 ? S / W : 0, need = S > 1e-14 ? (W / S) * (W / S) : Infinity;
    var pad = 14, mx0 = pad + 26, mw = w - mx0 - pad - 54, y = 26;
    [['W', 1, C.amp, W], ['S', sw, C.sum, S]].forEach(function (r) {
      text(ctx, r[0], pad, y, 16, C.white, 800, 'left');
      rr(ctx, mx0, y - 8, mw, 16, 5); ctx.fillStyle = C.grid; ctx.fill();
      if (r[1] > 0) { var bw_ = Math.max(3, mw * r[1]); rr(ctx, mx0, y - 8, bw_, 16, Math.min(5, bw_ / 2)); ctx.fillStyle = r[2]; ctx.fill(); }
      text(ctx, sig(r[3], 3), w - pad, y, 14, C.white, 800, 'right');
      y += 30;
    });
    text(ctx, 'average sign  S / W = ' + sig(sw, 2), pad, y, 13, C.sub, 600, 'left'); y += 38;
    text(ctx, 'N = ' + group(Q.N), pad, y, 24, C.white, 800, 'left'); y += 28;
    text(ctx, isFinite(need) ? 'needed: (W/S)² ≈ ' + (need < 1e6 ? sig(need, 2) : sciL(Math.log10(need), 2)) : 'needed: (W/S)² = ∞, since S = 0', pad, y, 14, C.sub, 600, 'left');
    var reached = Q.N >= need;
    if (reached) text(ctx, '✓', w - pad, y, 16, C.prob, 800, 'right');
    y += 26;
    // the estimate's part along S, with its error bar
    var ex = 0, ey = 0;
    if (Q.N) { ex = W * Q.sr / Q.N; ey = W * Q.si / Q.N; }
    var ang = S > 1e-14 ? Math.atan2(Q.Si, Q.Sr) : 0, along = ex * Math.cos(ang) + ey * Math.sin(ang);
    var err = Q.N ? W / Math.sqrt(Q.N) : W;
    text(ctx, Q.N ? 'estimate ' + sig(along, 2) + ' ± ' + sig(err, 2) + '  (true ' + sig(S, 3) + ')' : 'estimate: no samples yet', pad, y, 12.5, C.tick, 600, 'left');
    var ay = h - 46, ax0 = pad + 8, ax1 = w - pad - 8, unit = S > 1e-14 ? S : Math.max(W / Math.sqrt(Math.max(Q.target, 10)), 1e-9);
    var lo = -1.5 * unit, hi = 3.5 * unit;
    function X(v) { return ax0 + (ax1 - ax0) * (v - lo) / (hi - lo); }
    line(ctx, ax0, ay, ax1, ay, C.tick, 1.2);
    line(ctx, X(0), ay - 6, X(0), ay + 6, C.tick, 1.4); text(ctx, '0', X(0), ay + 16, 11.5, C.tick, 600, 'center');
    if (S > 1e-14) { line(ctx, X(S), ay - 14, X(S), ay + 14, C.sum, 2); text(ctx, 'true sum', X(S), ay + 24, 12, C.sub, 600, 'center'); }
    if (Q.N) {
      var a = X(along - err), b = X(along + err), cl = function (v) { return clamp(v, ax0, ax1); };
      ctx.strokeStyle = C.cost; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cl(a), ay - 20); ctx.lineTo(cl(b), ay - 20); ctx.stroke();
      if (a < ax0) arrow(ctx, ax0 + 10, ay - 20, ax0 - 2, ay - 20, C.cost, 3, 8);
      if (b > ax1) arrow(ctx, ax1 - 10, ay - 20, ax1 + 2, ay - 20, C.cost, 3, 8);
      var ep = X(along);
      if (ep >= ax0 - 2 && ep <= ax1 + 2) dot(ctx, ep, ay - 20, 5.5, C.prob);
    }
    var nb = $('meter-note');
    nb.innerHTML = !isFinite(need) ? 'The arrows cancel exactly. The error bar shrinks as 1/√<i>N</i>, but no number of samples can tell zero from a very small number.'
      : need <= 1.0001 ? 'The arrows line up: <i>S</i> = <i>W</i>, so every sample gives the exact sum, as coins would.'
        : (reached ? 'Past (<i>W</i>/<i>S</i>)² samples, the error bar is smaller than the sum: its sign and size are now known roughly.'
          : 'Every sample counts with the full length <i>W</i>, so the error starts at <i>W</i> and shrinks as <i>W</i>/√<i>N</i>.');
  }
  // ---- the error against N, on log scales
  function drawErr() {
    var cv = CV.err; if (!cv.fit()) return;
    var ctx = cv.ctx, w = cv.w, h = cv.h, W = Q.W, S = Math.hypot(Q.Sr, Q.Si), need = S > 1e-14 ? (W / S) * (W / S) : Infinity;
    var L = 46, R = 12, T = 14, B = 34, pw = w - L - R, ph = h - T - B;
    var nmax = Math.max(Q.target, 10), lx1 = Math.log10(nmax);
    var ytop = Math.log10(W * 2), ybot = Math.min(Math.log10(W / Math.sqrt(nmax)) - 0.6, S > 1e-14 ? Math.log10(S) - 0.6 : 1e9);
    ybot = Math.max(ybot, ytop - 8);
    function X(n) { return L + pw * Math.log10(Math.max(1, n)) / lx1; } function Y(l) { return T + ph * (ytop - l) / (ytop - ybot); }
    for (var d = 0; d <= lx1 + 1e-9; d++) { var x = X(Math.pow(10, d)); line(ctx, x, T, x, T + ph, C.grid, 1); pow10(ctx, d, x, T + ph + 14, 11, C.tick, 'center'); }
    for (var e = Math.ceil(ybot); e <= Math.floor(ytop); e++) { var y = Y(e); line(ctx, L, y, L + pw, y, C.grid, 1); pow10(ctx, e, L - 6, y, 11, C.tick, 'right'); }
    text(ctx, 'samples N', L + pw / 2, h - 6, 11.5, C.tick, 600, 'center');
    // W / sqrt(N)
    dashed(ctx, true); ctx.strokeStyle = C.cost; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(X(1), Y(Math.log10(W))); ctx.lineTo(X(nmax), Y(Math.log10(W / Math.sqrt(nmax)))); ctx.stroke();
    // the size of S
    if (S > 1e-14) { ctx.strokeStyle = C.sum; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(L, Y(Math.log10(S))); ctx.lineTo(L + pw, Y(Math.log10(S))); ctx.stroke(); }
    dashed(ctx, false);
    var nl = Math.pow(10, 0.3 * lx1);                    // the label sits above its line, a third of the way along, clear of the error trace below it
    text(ctx, 'W/√N', X(nl) + 4, Y(Math.log10(W / Math.sqrt(nl))) - 12, 12, C.cost, 700, 'left');
    if (S > 1e-14) text(ctx, 'size of the sum, S', L + 6, Y(Math.log10(S)) - 9, 11.5, C.white, 700, 'left');   // at the left, where the early errors are far above it
    if (isFinite(need) && need > 1.0001 && need <= nmax) {
      var xn = X(need);
      dashed(ctx, true); line(ctx, xn, T, xn, T + ph, rgba(C.amber, 0.9), 1.4); dashed(ctx, false);
      text(ctx, '(W/S)² ≈ ' + sig(need, 2), xn + (xn > L + pw * 0.7 ? -5 : 5), T + 10, 12, C.amber, 700, xn > L + pw * 0.7 ? 'right' : 'left');
    }
    // the measured error |S_N - S|
    if (Q.hist.length) {
      ctx.strokeStyle = rgba(C.prob, 0.75); ctx.lineWidth = 1.4; ctx.beginPath();
      var started = false;
      Q.hist.forEach(function (p) { var ly = Math.log10(Math.max(p[1], Math.pow(10, ybot))), x = X(p[0]), y = Y(ly); if (started) ctx.lineTo(x, y); else { ctx.moveTo(x, y); started = true; } });
      ctx.stroke();
      var lp = Q.hist[Q.hist.length - 1]; dot(ctx, X(lp[0]), Y(Math.log10(Math.max(lp[1], Math.pow(10, ybot)))), 4.5, C.prob);
    }
    text(ctx, 'error of the estimate', L + 6, T + ph - 10, 11.5, C.prob, 700, 'left');
    $('err-note').innerHTML = isFinite(need) ? (need > nmax ? 'Here (<i>W</i>/<i>S</i>)² ≈ ' + sciL(Math.log10(need), 2, true) + ' samples: far off this chart.' :
      'The error falls as 1/√<i>N</i>: ten times more samples for a three times smaller error.') : '<i>S</i> = 0: the error line never meets the sum.';
  }

  /* =====================================================================================================
     Tab 3: the sign problem
     ===================================================================================================== */
  function signSetup() {
    var beta = 1 / F.T;
    F.ls = SOP.logSign(64, beta).ls;
    F.cyc = SOP.cycles(64, beta);
    ['0.5', '1', '2'].forEach(function (t) { if (!F.refs[t]) F.refs[t] = SOP.logSign(64, 1 / parseFloat(t)).ls; });
    signReset();
  }
  function signReset() {
    F.M = 0; F.plus = 0; F.hist = []; F.next = 1; F.last = null; F.shownAt = -1e9;
    F.u = SOP.rng(424242 + 1000 * F.N + Math.round(100 * F.T));
    F.t0 = performance.now() / 1000;
    dirty = true;
  }
  function signSample(k) {
    for (var j = 0; j < k; j++) {
      var smp = F.cyc.sample(F.N, F.u);
      F.M++; if (smp.sign > 0) F.plus++;
      if (j === k - 1) F.lastSmp = smp;
      if (F.M >= F.next) { F.hist.push([F.M, (2 * F.plus - F.M) / F.M]); F.next = Math.max(F.M + 1, Math.ceil(F.next * 1.1)); }
    }
  }
  var SRATE = 0.42;                                      // decades of samples per second
  function stepSign(now) {
    if (!F.playing || F.method === 'det') return;
    var want = Math.min(1000000, Math.floor(Math.pow(10, Math.max(0, (now - F.t0 - 1.2) * SRATE))));
    if (F.M === 0) want = Math.max(want, 1);
    if (want > F.M) signSample(Math.min(want - F.M, 40000));
    // show a new history every 0.7 s
    if (F.lastSmp && now - F.shownAt > 0.7) { F.last = makeHistory(F.lastSmp); F.shownAt = now; }
    if (F.M >= 1000000) { F.playing = false; syncSignButtons(); }
    dirty = true;
  }
  function makeHistory(smp) {                            // lay out one sampled permutation as rings of neighbours, with wiggles drawn for show
    var N = F.N, order = smp.cycles.slice(), r = Math.random, i;
    for (i = order.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
    var to = new Int32Array(N), ring = new Int32Array(N), a = 0;
    order.forEach(function (k) { for (var m = 0; m < k; m++) { to[a + m] = a + (m + 1) % k; ring[a + m] = k; } a += k; });
    var xs = [], wig = [];
    for (i = 0; i < N; i++) {
      xs.push((i + 0.5) / N + (r() - 0.5) * 0.25 / N);
      var pts = [], b = 0, nseg = 22;
      for (var s = 0; s <= nseg; s++) { pts.push(b); b += (r() - 0.5); }
      for (s = 0; s <= nseg; s++) pts[s] -= b * s / nseg;    // a bridge: zero at both ends
      wig.push(pts);
    }
    return { to: to, ring: ring, xs: xs, wig: wig, sign: smp.sign, cycles: smp.cycles };
  }
  function drawWorld(now) {
    var cv = CV.world; if (!cv.fit()) return;
    if (!F.last && F.cyc) F.last = makeHistory(F.cyc.sample(F.N, SOP.rng(7 + F.N)));   // one history to show before any sampling (and for the exact method)
    var ctx = cv.ctx, w = cv.w, h = cv.h, H = F.last, det = F.method === 'det';
    var L = 30, R = 14, T = 54, B = 46, pw = w - L - R, ph = h - T - B;
    // the trap: a faint parabola under the strands; the two time edges
    ctx.strokeStyle = rgba(C.tick, 0.5); ctx.lineWidth = 1;
    dashed(ctx, true); line(ctx, L, T, L + pw, T, C.tick, 1); line(ctx, L, T + ph, L + pw, T + ph, C.tick, 1); dashed(ctx, false);
    text(ctx, 'τ = β', L - 4, T, 11.5, C.tick, 700, 'right');
    text(ctx, '0', L - 4, T + ph, 11.5, C.tick, 700, 'right');
    ctx.strokeStyle = rgba(C.spin, 0.35); ctx.lineWidth = 1.4; ctx.beginPath();
    for (var i = 0; i <= 40; i++) { var u = i / 40, xx = L + pw * u, yy = T + ph + 30 - 24 * (1 - Math.pow(2 * u - 1, 2)); if (i) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy); }
    ctx.stroke();
    text(ctx, 'position in the trap →', L + pw / 2, h - 8, 11, C.tick, 600, 'center');
    if (!H) { text(ctx, 'press ▶ to sample', w / 2, h / 2, 13, C.tick, 600, 'center'); return; }
    var N = F.N, amp = Math.min(0.42 / N, 0.06) * pw * Math.sqrt(F.T > 0 ? 1 / F.T : 1) * 0.9, wd = N <= 8 ? 2.6 : N <= 24 ? 1.8 : 1.2;
    var fade = clamp((now - F.shownAt) / 0.2, 0, 1);
    ctx.globalAlpha = (det ? 0.35 : 1) * (0.35 + 0.65 * fade);
    for (var p = 0; p < N; p++) {
      var k = H.ring[p], col = k === 1 ? C.amp2 : (k % 2 === 0 ? C.cost : C.prob);
      var xa = L + pw * H.xs[p], xb = L + pw * H.xs[H.to[p]], pts = H.wig[p], nseg = pts.length - 1;
      ctx.strokeStyle = col; ctx.lineWidth = k === 1 ? wd * 0.8 : wd; ctx.beginPath();
      for (var s = 0; s <= nseg; s++) {
        var t = s / nseg, x = xa + (xb - xa) * t + pts[s] * amp, y = T + ph * (1 - t);
        if (s) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
      dot(ctx, xa, T + ph, N <= 16 ? 3.2 : 2, col);
    }
    ctx.globalAlpha = 1;
    // the sign of this history
    var swaps = H.cycles.filter(function (k) { return k > 1; });
    var evenRings = swaps.filter(function (k) { return k % 2 === 0; }).length;
    var sc = H.sign > 0 ? C.prob : C.cost;
    if (!det) {
      ctx.fillStyle = rgba(sc, 0.18); ctx.strokeStyle = sc; ctx.lineWidth = 2;
      rr(ctx, w - R - 58, 8, 58, 34, 17); ctx.fill(); ctx.stroke();
      text(ctx, H.sign > 0 ? '+1' : '−1', w - R - 29, 25.5, 19, C.white, 800, 'center');
      var desc = swaps.length ? (swaps.length + ' ring' + (swaps.length > 1 ? 's' : '') + ', ' + evenRings + ' even: (−1)' + supStr(evenRings)) : 'no exchanges';
      text(ctx, desc, 10, 18, 12, C.sub, 700, 'left');
      text(ctx, 'bosons +1, fermions ' + (H.sign > 0 ? '+1' : '−1'), 10, 36, 11.5, C.tick, 600, 'left');
    } else {
      text(ctx, 'a determinant adds all ' + N + '! ' + (N <= 8 ? '= ' + group(factorial(N)) : '≈ ' + sciL(lfact(N) / Math.LN10, 2)), 10, 18, 12, C.sub, 700, 'left');
      text(ctx, 'exchange patterns, signs and all: no sampling', 10, 36, 11.5, C.tick, 600, 'left');
    }
    $('world-note').innerHTML = det ? 'For free fermions the signs can be added exactly, in about <i>N</i>³ steps. The sign belongs to the method, not to nature.'
      : 'Each strand is one particle\'s path in imaginary time. A path may end where another began: an exchange. A ring of <i>k</i> particles has sign (−1)<sup><i>k</i>−1</sup>. The wiggles are drawn for show; the exchanges are sampled exactly.';
  }
  function factorial(n) { var f = 1; for (var i = 2; i <= n; i++) f *= i; return f; }
  function lfact(n) { var s = 0; for (var i = 2; i <= n; i++) s += Math.log(i); return s; }
  function drawTally() {
    var cv = CV.tally; if (!cv.fit()) return;
    var ctx = cv.ctx, w = cv.w, h = cv.h, det = F.method === 'det', ex = Math.exp(F.ls[F.N]);
    var pad = 14, y = 24, minus = F.M - F.plus, bw = w - pad * 2 - 96;
    if (!det) {
      [['+1', F.plus, C.prob], ['−1', minus, C.cost]].forEach(function (r) {
        text(ctx, r[0], pad, y, 15, r[2], 800, 'left');
        rr(ctx, pad + 34, y - 8, bw - 34, 16, 5); ctx.fillStyle = C.grid; ctx.fill();
        if (F.M) { var bw_ = Math.max(3, (bw - 34) * r[1] / F.M); rr(ctx, pad + 34, y - 8, bw_, 16, Math.min(5, bw_ / 2)); ctx.fillStyle = r[2]; ctx.fill(); }
        text(ctx, group(r[1]), w - pad, y, 14, C.white, 800, 'right');
        y += 28;
      });
      text(ctx, 'M = ' + group(F.M) + ' sampled histories', pad, y + 4, 15, C.white, 800, 'left'); y += 30;
      var est = F.M ? (F.plus - minus) / F.M : 0, er = F.M ? 1 / Math.sqrt(F.M) : 1;
      text(ctx, F.M ? 'estimate ' + fmt(est, est !== 0 && Math.abs(est) < 0.01 ? 4 : 3) + ' ± ' + sig(er, 2) : 'estimate: no samples yet', pad, y, 13, C.sub, 600, 'left'); y += 20;
      text(ctx, 'exact ⟨sign⟩ = ' + sciL(F.ls[F.N] / Math.LN10, 2), pad, y, 13, C.white, 700, 'left'); y += 14;
    } else {
      text(ctx, 'exact, no samples:', pad, y, 13, C.sub, 600, 'left'); y += 26;
      text(ctx, '⟨sign⟩ = ' + sciL(F.ls[F.N] / Math.LN10, 3), pad, y, 18, C.white, 800, 'left'); y += 30;
    }
    // the running estimate against M (log scale), with the 1/sqrt(M) band and the exact value
    var L = 40, R = 12, T = y + 14, B = 30, pw = w - L - R, ph = h - T - B, lmax = 6;
    function X(m) { return L + pw * Math.log10(Math.max(1, m)) / lmax; } function Y(v) { return T + ph * (1 - v) / 2; }
    [-1, -0.5, 0, 0.5, 1].forEach(function (v) { line(ctx, L, Y(v), L + pw, Y(v), C.grid, 1); text(ctx, fmt(v, v % 1 ? 1 : 0), L - 6, Y(v), 11, C.tick, 600, 'right'); });
    for (var d = 0; d <= lmax; d += 1) { pow10(ctx, d, X(Math.pow(10, d)), T + ph + 13, 10.5, C.tick, 'center'); }
    text(ctx, 'samples M', L + pw / 2, h - 4, 11, C.tick, 600, 'center');
    // band
    ctx.fillStyle = rgba(C.cost, 0.12); ctx.beginPath();
    for (var i = 0; i <= 60; i++) { var m = Math.pow(10, lmax * i / 60); ctx.lineTo(X(m), Y(clamp(ex + 1 / Math.sqrt(m), -1, 1))); }
    for (i = 60; i >= 0; i--) { var m2 = Math.pow(10, lmax * i / 60); ctx.lineTo(X(m2), Y(clamp(ex - 1 / Math.sqrt(m2), -1, 1))); }
    ctx.closePath(); ctx.fill();
    line(ctx, L, Y(ex), L + pw, Y(ex), C.sum, 1.8);
    if (!det && F.hist.length) {
      ctx.strokeStyle = C.prob; ctx.lineWidth = 1.6; ctx.beginPath();
      F.hist.forEach(function (p, k) { var x = X(p[0]), yy = Y(p[1]); if (k) ctx.lineTo(x, yy); else ctx.moveTo(x, yy); });
      ctx.stroke();
      var lp = F.hist[F.hist.length - 1]; dot(ctx, X(lp[0]), Y(lp[1]), 4.2, C.prob);
    }
    text(ctx, 'exact', L + pw - 2, Y(ex) + (ex > 0.7 ? 11 : -9), 11, C.white, 700, 'right');
    var rel = ex > 0 ? 1 / (ex * Math.sqrt(Math.max(F.M, 1))) : Infinity;
    $('tally-note').innerHTML = det ? 'No noise: the exact sum needs no samples.'
      : (ex > 0.2 ? 'Plus outnumbers minus, and the estimate settles on the exact value.' :
        'Plus and minus come out almost even. The estimate is noise around zero: its error is ' + (isFinite(rel) && rel < 1e6 ? sig(rel, 2) + ' times' : sciL(Math.log10(rel), 2, true) + ' times') + ' the value it estimates.');
  }
  function drawSignChart() {
    var cv = CV.sign; if (!cv.fit()) return;
    var ctx = cv.ctx, w = cv.w, h = cv.h, L = 48, R = 14, T = 16, B = 34, pw = w - L - R, ph = h - T - B;
    var lmin = Math.min(-10, F.ls[64] / Math.LN10);
    var step = lmin > -40 ? 10 : lmin > -120 ? 25 : lmin > -260 ? 50 : 100;
    lmin = -Math.ceil(-lmin / step) * step;
    function X(n) { return L + pw * (n - 1) / 63; } function Y(l) { return T + ph * l / lmin; }
    for (var e = 0; e >= lmin; e -= step) { line(ctx, L, Y(e), L + pw, Y(e), C.grid, 1); pow10(ctx, e, L - 6, Y(e), 11, C.tick, 'right'); }
    [1, 16, 32, 48, 64].forEach(function (n) { line(ctx, X(n), T + ph, X(n), T + ph + 4, C.tick, 1); text(ctx, String(n), X(n), T + ph + 14, 11, C.tick, 600, 'center'); });
    text(ctx, 'particles N', L + pw / 2, h - 6, 11.5, C.tick, 600, 'center');
    // bosons: always 1
    line(ctx, L, Y(0), L + pw, Y(0), C.prob, 2.2);
    text(ctx, 'bosons: 1', L + pw - 2, Y(0) + 11, 11.5, C.prob, 700, 'right');
    ctx.save(); ctx.beginPath(); ctx.rect(L, T - 2, pw, ph + 4); ctx.clip();
    function curve(ls, col, wd, al) {
      ctx.globalAlpha = al; ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.beginPath();
      for (var n = 1; n <= 64; n++) { var x = X(n), y = Y(ls[n] / Math.LN10); if (n > 1) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    ['0.5', '1', '2'].forEach(function (t) {
      if (Math.abs(parseFloat(t) - F.T) < 1e-9) return;
      curve(F.refs[t], C.tick, 1.2, 0.6);
      var l = F.refs[t][64] / Math.LN10; if (l >= lmin) text(ctx, t + ' ħω', X(64) - 4, Y(l) - 8, 10.5, C.tick, 600, 'right');
    });
    curve(F.ls, C.white, 2.6, 1);
    ctx.restore();
    var ln = F.ls[F.N] / Math.LN10, xn = X(F.N), yn = Y(ln);
    dot(ctx, xn, yn, 5.5, C.amber);
    text(ctx, sciL(ln, 2), xn + (F.N > 44 ? -9 : 9), yn + (F.N > 44 ? -12 : 0), 12.5, C.amber, 800, F.N > 44 ? 'right' : 'left');
    text(ctx, 'k', L + 8, Y(lmin) - 10, 12, C.white, 700, 'left');
    text(ctx, 'B', L + 8 + tw(ctx, 'k', 12, 700), Y(lmin) - 6, 9, C.white, 700, 'left');
    text(ctx, 'T = ' + fmt(F.T, 2) + ' ħω', L + 8 + tw(ctx, 'k', 12, 700) + tw(ctx, 'B', 9, 700) + 1, Y(lmin) - 10, 12, C.white, 700, 'left');
    var l2 = -2 * ln;
    $('sign-note').innerHTML = 'At <i>N</i> = ' + F.N + ' the sign is ' + sciL(ln, 2, true) + ', so a signed run needs ' + sciL(l2, 2, true) +
      ' times the samples of a sign-free one' + (l2 > 18 ? ': at a billion samples a second, ' + sciL(l2 - 9 - Math.log10(3.156e7), 2, true) + ' years.' : '.');
  }
  function syncSignButtons() {
    $('s-play').textContent = F.playing ? '❚❚ Pause' : '▶ Sample';
    $('s-play').disabled = F.method === 'det';
    document.querySelectorAll('#s-method button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.m === F.method)); });
    $('k-Np').value = F.N; $('o-Np').textContent = F.N;
    $('k-T').value = F.T; $('o-T').innerHTML = fmt(F.T, 2) + ' <i>ħω</i>';
  }

  /* =====================================================================================================
     readouts, tabs, loop
     ===================================================================================================== */
  function stats() {
    if (UI.tab === 'interf') {
      var m = SOP.mz(I.phi);
      $('st-p1').textContent = Math.round(100 * m.P1) + '%';
      $('st-p2').textContent = Math.round(100 * m.P2) + '%';
      $('st-coin').textContent = '50%';
      $('st-cross').textContent = (Math.cos(I.phi) >= 0 ? '+' : '−') + fmt(Math.abs(0.5 * Math.cos(I.phi)), 2);
      $('badge').innerHTML = '<span><i>φ</i> = <b>' + phiText(I.phi) + '</b></span><span>detector 1: <b>' + Math.round(100 * m.P1) + '%</b></span>';
      $('takeaway').innerHTML = I.mode === 'coins' ? '<b>Coins add chances:</b> a quarter plus a quarter at each detector, whatever the arms. They can\'t make a detector go dark.'
        : '<b>Arrows add, then square:</b> |<i>a</i>₁ + <i>a</i>₂|² = |<i>a</i>₁|² + |<i>a</i>₂|² + 2|<i>a</i>₁||<i>a</i>₂| cos <i>φ</i>. The last term, the interference term, can be negative. It is exactly what coins can\'t do.';
    } else if (UI.tab === 'circ') {
      var W = Q.W, S = Math.hypot(Q.Sr, Q.Si), need = S > 1e-14 ? (W / S) * (W / S) : Infinity;
      $('st-W').textContent = sig(W, 3);
      $('st-W-sub').textContent = (Q.src === 'hook' ? '10' : (Q.count <= 1e15 ? group(Q.count) : '10^' + fmt(Math.log10(Q.count), 1))) + ' arrows, added by length';
      $('st-S').textContent = sig(S, 3);
      $('st-S-sub').innerHTML = Q.src === 'hook' ? 'the white arrow' : 'chance |<i>S</i>|² = ' + sig(100 * S * S, 3) + '%';
      $('st-sw').textContent = W > 0 ? sig(S / W, 2) : '–';
      $('st-need').innerHTML = isFinite(need) ? (need < 1e6 ? sig(need, 4) : sciL(Math.log10(need), 2, true)) : '∞';
      $('st-need-sub').textContent = isFinite(need) ? 'for an error the size of S; ×100 for 10%' : 'S = 0: no number of samples is enough';
      $('badge').innerHTML = '<span><i>S</i>/<i>W</i> = <b>' + (W > 0 ? sig(S / W, 2) : '–') + '</b></span><span>(<i>W</i>/<i>S</i>)² ' + (isFinite(need) ? '≈ <b>' + (need < 1e6 ? sig(need, 2) : sciL(Math.log10(need), 2, true)) : '= <b>∞') + '</b></span>';
      $('takeaway').innerHTML = '<b>The price of cancellation:</b> sampling the paths costs about (<i>W</i>/<i>S</i>)² samples. When the arrows line up, <i>S</i> = <i>W</i> and that is one; when they cancel it explodes. For quantum circuits, this negativity sets the cost of Monte Carlo sampling (Pashayan, Wallman and Bartlett, 2015).';
    } else {
      var l = F.ls[F.N] / Math.LN10, bdf = -F.ls[F.N] / F.N;
      $('st-sg').innerHTML = sciL(l, 2, true);
      $('st-sg-sub').innerHTML = F.N + ' fermion' + (F.N > 1 ? 's' : '') + ' at <i>k</i><sub>B</sub><i>T</i> = ' + fmt(F.T, 2) + ' <i>ħω</i>';
      $('st-sn').innerHTML = sciL(-2 * l, 2, true);
      $('st-df').textContent = fmt(bdf, 2);
      $('st-df-sub').innerHTML = '−ln⟨sign⟩ / <i>N</i>: Δ<i>f</i> = ' + fmt(bdf * F.T, 2) + ' <i>ħω</i>';
      $('badge').innerHTML = '<span>⟨sign⟩ = <b>' + sciL(l, 2, true) + '</b></span><span>samples × <b>' + sciL(-2 * l, 2, true) + '</b></span>';
      $('takeaway').innerHTML = '<b>The sign problem:</b> ⟨sign⟩ = <i>Z</i><sub>F</sub>/<i>Z</i><sub>B</sub> = e<sup>−β<i>N</i>Δ<i>f</i></sup> falls exponentially with the number of particles, so the samples grow as e<sup>2β<i>N</i>Δ<i>f</i></sup>. Free fermions have a way out (a determinant). For interacting fermions no general one is known, and a fix that worked in every case would also solve NP-hard problems fast (Troyer and Wiese, 2005).';
    }
  }
  function setTab(t) {
    UI.tab = t;
    document.querySelectorAll('#tabs button').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === t)); });
    ['interf', 'circ', 'sign'].forEach(function (k) { $('tab-' + k).hidden = k !== t; $('stats-' + k).hidden = k !== t; });
    if (t === 'circ' && !Q.started && !reduceMotion && preN === 0) startSampling();
    if (t === 'sign' && F.M === 0) F.t0 = performance.now() / 1000;      // the slow start, when the tab is first seen
    dirty = true;
  }
  function syncInterf() {
    $('k-phi').value = I.phi / PI; $('o-phi').textContent = phiText(I.phi);
    $('i-play').textContent = I.playing ? '❚❚ Pause' : '▶ Turn';
    document.querySelectorAll('#i-mode button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.mode === I.mode)); });
    document.querySelectorAll('#i-photons button').forEach(function (b) { b.setAttribute('aria-pressed', String((b.dataset.ph === '1') === I.photons)); });
  }
  function resetClicks() { I.count = [0, 0]; I.clicks = []; I.photonsList = []; dirty = true; }

  function frame(ms) {
    var now = ms / 1000, dt = Math.min(0.1, now - (lastT || now)); lastT = now;
    if (UI.tab === 'interf') {
      if (I.playing && now > I.holdUntil) { I.phi = (I.phi + dt * TAU / 14) % TAU; syncInterf(); }
      stepPhotons(now);
      drawMZ(now); drawArrows(); drawCurve();
    } else if (UI.tab === 'circ') {
      stepSampler(now);
      drawCirc(); drawOut(); drawChain(now); drawMeter(); drawErr();
    } else {
      stepSign(now);
      if (!F.last && F.lastSmp) { F.last = makeHistory(F.lastSmp); F.shownAt = now; }
      drawWorld(now); drawTally(); drawSignChart();
    }
    stats();
    requestAnimationFrame(frame);
  }

  /* ---------- wiring ---------- */
  document.querySelectorAll('#tabs button').forEach(function (b) { b.addEventListener('click', function () { setTab(b.dataset.tab); }); });
  // interferometer
  $('k-phi').addEventListener('input', function () { I.phi = parseFloat(this.value) * PI; I.playing = false; resetClicks(); syncInterf(); });
  $('i-play').addEventListener('click', function () { I.playing = !I.playing; I.holdUntil = 0; syncInterf(); });
  document.querySelectorAll('#i-mode button').forEach(function (b) { b.addEventListener('click', function () { I.mode = b.dataset.mode; resetClicks(); syncInterf(); }); });
  document.querySelectorAll('#i-photons button').forEach(function (b) { b.addEventListener('click', function () { I.photons = b.dataset.ph === '1'; syncInterf(); }); });
  $('i-reset').addEventListener('click', resetClicks);
  // circuits
  document.querySelectorAll('#c-src button').forEach(function (b) {
    b.addEventListener('click', function () {
      Q.src = b.dataset.src; Q.pending = null;
      if (Q.src === 'build') { Q.circ = Q.circ && Q.circ.n ? Q.circ : SOP.sandwich(Q.n); }
      loadSource(Q.src === 'build'); if (!reduceMotion) startSampling();
    });
  });
  $('k-n').addEventListener('input', function () {
    Q.n = parseInt(this.value, 10); $('o-n').textContent = Q.n;
    if (Q.src === 'build') {                         // drop the gates on removed wires
      var gs = Q.circ.gates.filter(function (g) { return g.q.every(function (q) { return q < Q.n; }); });
      Q.circ = { n: Q.n, gates: gs };
    }
    loadSource(false);
  });
  $('k-depth').addEventListener('input', function () { Q.depth = parseInt(this.value, 10); $('o-depth').textContent = Q.depth; loadSource(false); });
  $('c-new').addEventListener('click', function () { Q.seed = (Q.seed % 9973) + 1; loadSource(false); if (!reduceMotion) startSampling(); });
  $('c-play').addEventListener('click', function () { if (Q.playing) { Q.playing = false; syncCircButtons(); } else startSampling(); });
  $('c-reset').addEventListener('click', function () { Q.playing = false; resetSampler(); syncCircButtons(); });
  $('c-target').addEventListener('change', function () { Q.target = parseInt(this.value, 10); if (Q.N < Q.target && !Q.playing && Q.N > 0) startSampling(); dirty = true; });
  document.querySelectorAll('#palette .gate-pick').forEach(function (b) { b.addEventListener('click', function () { Q.tool = b.dataset.g; Q.pending = null; syncCircControls(); }); });
  $('c-sandwich').addEventListener('click', function () { Q.src = 'build'; Q.circ = SOP.sandwich(Q.n); Q.pending = null; setCircuit(Q.circ, false); Q.x = Math.min(1, Q.sim.N - 1); pickOutput(Q.x); syncCircControls(); });
  $('c-clear').addEventListener('click', function () { Q.src = 'build'; Q.circ = { n: Q.n, gates: [] }; Q.pending = null; setCircuit(Q.circ, false); syncCircControls(); });
  CV.circ.el.addEventListener('pointermove', function (e) { circPointer(e, false); });
  CV.circ.el.addEventListener('pointerleave', function () { Q.hover = null; });
  CV.circ.el.addEventListener('click', function (e) { circPointer(e, true); });
  CV.out.el.addEventListener('pointermove', function (e) { outPointer(e, false); });
  CV.out.el.addEventListener('pointerleave', function () { if (OL) OL.hover = null; });
  CV.out.el.addEventListener('click', function (e) { outPointer(e, true); if (!reduceMotion) startSampling(); });
  // sign problem
  $('k-Np').addEventListener('input', function () { F.N = parseInt(this.value, 10); syncSignButtons(); signReset(); });
  $('k-T').addEventListener('input', function () { F.T = parseFloat(this.value); syncSignButtons(); signSetup(); });
  document.querySelectorAll('#s-method button').forEach(function (b) { b.addEventListener('click', function () { F.method = b.dataset.m; if (F.method === 'mc' && !F.playing) { F.playing = true; F.t0 = performance.now() / 1000 - (F.M ? Math.log10(F.M) / SRATE + 1.2 : 0); } syncSignButtons(); }); });
  $('s-play').addEventListener('click', function () {
    F.playing = !F.playing;
    if (F.playing) { if (F.M >= 1000000) signReset(); F.t0 = performance.now() / 1000 - (F.M ? Math.log10(F.M) / SRATE + 1.2 : 0); }
    syncSignButtons();
  });
  $('s-reset').addEventListener('click', function () { signReset(); });

  // predict-first loads
  document.querySelectorAll('.predict__load').forEach(function (b) {
    b.addEventListener('click', function () {
      var d = JSON.parse(b.dataset.load);
      if (d.tab === 'interf') { I.phi = clamp(d.phi, 0, 2) * PI; I.playing = false; I.mode = 'arrows'; resetClicks(); syncInterf(); }
      if (d.tab === 'circ') {
        Q.src = d.src; if (d.n) Q.n = d.n; if (d.depth) Q.depth = d.depth; if (d.seed) Q.seed = d.seed; Q.pending = null;
        loadSource(false);
        if (d.x != null) pickOutput(parseInt(d.x, 2));
        Q.started = true; if (!reduceMotion) startSampling();
      }
      if (d.tab === 'sign') { F.N = d.Np; F.T = d.T; F.method = 'mc'; F.playing = !reduceMotion; syncSignButtons(); signSetup(); }
      setTab(d.tab);
      $('stage').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    });
  });

  /* ---------- start ---------- */
  if (Qp.has('x') && /^[01]+$/.test(Qp.get('x'))) Q.xParam = parseInt(Qp.get('x'), 2);
  loadSource(false);
  if (Q.xParam != null && Q.sim && Q.xParam < Q.sim.N) pickOutput(Q.xParam);
  if (preN > 0) { takeSamples(preN); Q.started = true; Q.picks = []; }
  signSetup();
  if (preM > 0) { signSample(preM); F.last = makeHistory(F.lastSmp); F.shownAt = -1e9; }
  if (intro) I.holdUntil = performance.now() / 1000 + 1.6;     // hold phi = 0 a moment, then turn
  syncInterf(); syncCircControls(); syncSignButtons();
  setTab(UI.tab);
  requestAnimationFrame(frame);

  // the notebook's size on the download button
  fetch('sum_over_paths.ipynb', { method: 'HEAD' }).then(function (r) {
    var n = +r.headers.get('content-length'); if (n) $('nb-size').textContent = '.ipynb · ' + Math.round(n / 1024) + ' KB';
  }).catch(function () {});
  window.SOP_LAB = { I: I, Q: Q, F: F };              // for the outro captures
})();
