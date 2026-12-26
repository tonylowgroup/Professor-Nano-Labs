/* Cross, Repel or Split lab: page logic and drawing. The bands and their labels come from physics.js (window.CRS),
   the groups and character tables from the wallpaper groups lab (window.WP). */
(function () {
  'use strict';
  const C = window.CRS, W = window.WP, { mv, mm, inv, norm } = W;
  const $ = id => document.getElementById(id), all = (s, r) => [...(r || document).querySelectorAll(s)];
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INK = '#14232c', GREY = '#5f7382', FAINT = '#dbe4e9', SLATE = '#4d6475', EVEN = '#1f6fb4', ODD = '#b8337f', AMBER = '#a86400', CORAL = '#cf4436', TEAL = '#0c8375', VIOLET = '#5b3596';
  const COL = { 'A′': EVEN, 'A″': ODD, A: SLATE }, ARROWS = ['#1f6fb4', '#c47a12', '#0c8375', '#8a4bb0', '#b8337f', '#5f7382'];
  const FONT = (px, w = 600) => `${w} ${px}px Inter, system-ui, sans-serif`;

  // ---------- state ----------
  const HOP = 0.25;
  const fresh = () => ({
    follow: { crystal: 'square', pos: 0.13, lev: 1, op: null }, cross: { crystal: 'square', Es: -1, hop: 0, pick: 0, guess: {}, pos: null },
    break: { crystal: 'square', kind: 'stretch', amt: 0, dir: 0, guess: null }, split: { pair: 'sqG', kind: 'stretch', amt: 0, dir: 0, guess: null },
    dirac: { delta: 0, stretch: 0, dir: 0, pos: null, guess: null }, view: { follow: 'state', cross: 'hops', break: 'crystal', split: 'levels', dirac: 'cone' }, az: 0.6
  });
  let S = fresh(), mode = 'follow', anim = null, raf = 0;
  const BREAK = { square: { Es: 0.5, sps: HOP, line: 2 }, triangular: { Es: 0, sps: HOP, line: 0 } };
  const DIRS = {
    square: [[0, 'Along a side'], [45, 'Along a diagonal'], [20, 'Slanted']], triangular: [[0, 'Along a row'], [30, 'Across a row'], [15, 'Slanted']],
    honeycomb: [[0, 'Across a bond'], [90, 'Along a bond'], [15, 'Slanted']]
  };
  // the pairs of tab 4: a crystal, a point, and which two bands meet there
  const PAIRS = [
    { id: 'sqG', crystal: 'square', at: 'Γ', b: 1, name: 'Square, Γ', sub: 'p<sub>x</sub> and p<sub>y</sub>' }, { id: 'sqM', crystal: 'square', at: 'M', b: 1, name: 'Square, M', sub: 'p<sub>x</sub> and p<sub>y</sub>' },
    { id: 'trG', crystal: 'triangular', at: 'Γ', b: 1, name: 'Triangular, Γ', sub: 'p<sub>x</sub> and p<sub>y</sub>' }, { id: 'hcK', crystal: 'honeycomb', at: 'K', b: 0, name: 'Honeycomb, K', sub: 'the two sites, A and B' }
  ];

  // ---------- words ----------
  const PLAIN = { '¹': 1, '₀': 0, '₁': 1, '₂': 2, '₃': 3, '₄': 4, '₅': 5, '₆': 6, 'ᵥ': 'v', 'ₛ': 's', '²': 2, '³': 3, '⁵': 5 }, plain = t => t.replace(/./g, c => PLAIN[c]);
  const typeset = h => h.replace(/<[^>]*>|[₀-₆ᵥₛ]+|[¹²³⁵]+/g, m => (m[0] === '<' ? m : /[¹²³⁵]/.test(m) ? `<sup>${plain(m)}</sup>` : `<sub>${plain(m)}</sub>`));
  function setHTML(el, h) {
    if (el._h === h) return; el._h = h;
    const f = el.contains(document.activeElement) && document.activeElement !== el ? document.activeElement : null, key = f && Object.keys(f.dataset)[0], sel = key && `[data-${key}="${f.dataset[key]}"]`;
    el.innerHTML = typeset(h);
    if (sel) { const n = el.querySelector(sel); if (n) n.focus({ preventScroll: true }); }
  }
  const num = (x, d = 2) => { const s = x.toFixed(d); return (Number(s) === 0 ? (0).toFixed(d) : s).replace('-', '−'); };
  const gapText = g => (g < 1e-6 ? '0' : g < 0.001 ? 'below 0.001' : num(g, 3));
  const unit = m => (m.c.unit ? ' ' + m.c.unit : '');
  const nm = o => o.name.html, group = m => W.pointName(m.map(o => o.W)).sch;
  const lab = n => `<b class="irr">${n}</b>`, labs = l => l.map(lab).join(' + ');
  const stats = items => setHTML($('stats'), items.map(([a, b, c]) => `<div class="stat"><div class="stat__label">${a}</div><div class="stat__value">${b}</div><div class="stat__sub">${c}</div></div>`).join(''));
  const legend = items => setHTML($('legend'), items.map(([c, k, l]) => `<li><span class="swatch ${k}" style="color:${c}"></span><span>${l}</span></li>`).join(''));

  // ---------- models, with everything along the path ----------
  const cache = new Map();
  function memo(k, f) { if (!cache.has(k)) { if (cache.size > 160) cache.clear(); cache.set(k, f()); } return cache.get(k); }
  const NS = 60;
  function bands(id, p) {
    return memo('b' + id + JSON.stringify(p), () => {
      const m = C.build(id, p), rest = memo('r' + id, () => C.build(id, {})), P = m.c.path, lines = [], x = [0];
      for (let i = 0; i < 3; i++) { const l = C.line(m, P[i], P[i + 1]), L = norm(W.sub(rest.k(l.b), rest.k(l.a))); l.x0 = x[i]; l.L = L; x.push(x[i] + L); l.s = Array.from({ length: NS + 1 }, (q, k) => k / NS); l.e = l.s.map(l.E); lines.push(l); }
      return { m, lines, x, total: x[3], nodes: P.map((n, i) => ({ n, x: x[i], get lv() { return memo('n' + id + JSON.stringify(p) + i, () => C.levels(m, m.c.points[n])); } })) };
    });
  }
  const zone = (B, b) => memo('z' + b + B.m.id + JSON.stringify(B.m.P), () => C.touchings(B.m, b));
  const params = {
    follow: () => ({}), cross: () => ({ Es: S.cross.Es, sps: S.cross.hop }),
    break: (a = S.break.amt) => Object.assign({ Es: BREAK[S.break.crystal].Es, sps: HOP }, distort(S.break, a)), split: (a = S.split.amt) => distort(S.split, a),
    dirac: () => ({ delta: S.dirac.delta, stretch: S.dirac.stretch, dir: S.dirac.dir })
  };
  const distort = (q, a) => (q.kind === 'stretch' ? { stretch: a, dir: q.dir } : q.kind === 'polar' ? { polar: a, pdir: q.dir } : { delta: a });
  const pair = () => PAIRS.find(p => p.id === S.split.pair);
  const crystal = () => (mode === 'split' ? pair().crystal : mode === 'dirac' ? 'honeycomb' : S[mode].crystal);
  const now = () => bands(crystal(), params[mode]());
  // a place on the path, from its distance x: on a named point exactly, if it is close
  function place(B, pos) {
    const X = pos * B.total, n = B.nodes.findIndex(q => Math.abs(q.x - X) < 0.006 * B.total); if (n >= 0) return { X: B.nodes[n].x, node: B.nodes[n].n, i: Math.min(n, 2), u: B.m.c.points[B.nodes[n].n] };
    const i = B.lines.findIndex(l => X < l.x0 + l.L), l = B.lines[i], s = (X - l.x0) / l.L; return { X, node: null, i, s, l, u: C.at(l, s) };
  }

  // ---------- tab 2: the places where bands meet, and what becomes of them ----------
  const meets = () => memo('m' + S.cross.crystal + S.cross.Es, () => bands(S.cross.crystal, { Es: S.cross.Es, sps: 0 }).lines.flatMap((l, i) => C.meetings(l).filter(q => q.gap < 1e-4).map(q => Object.assign(q, { i }))));
  function follow(q, B) {   // the same meeting, now
    const l = B.lines[q.i], c = C.meetings(l).filter(r => r.same === q.same && (!q.same || (r.block === q.block && r.bands[0] === q.bands[0]))).sort((a, b) => Math.abs(a.s - q.s) - Math.abs(b.s - q.s))[0];
    if (c && (!q.same || Math.abs(c.s - q.s) < 0.35)) return c;
    const e = l.E(q.s), a = q.same ? e[q.block][q.bands[0]] : e[0][q.bands[0]], b = q.same ? e[q.block][q.bands[1]] : e[1][q.bands[1]]; return { s: q.s, E: (a + b) / 2, gap: Math.abs(a - b), gone: !q.same };
  }
  const name = l => `${l.na}–${l.nb}`;

  // ---------- canvas helpers ----------
  function size(c) {
    const r = c.parentElement.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 3), w = Math.max(200, Math.round(r.width)), h = Math.max(160, Math.round(r.height));
    if (c._w !== w || c._h !== h || c._d !== d) { c.width = w * d; c.height = h * d; c.style.width = w + 'px'; c.style.height = h + 'px'; c._w = w; c._h = h; c._d = d; }
    const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return { x, w, h };
  }
  function dot(x, q, r, fill, line, lw = 1.5) { x.beginPath(); x.arc(q[0], q[1], r, 0, 7); if (fill) { x.fillStyle = fill; x.fill(); } if (line) { x.strokeStyle = line; x.lineWidth = lw; x.stroke(); } }
  function seg(x, a, b, col, lw = 1.5, dash = []) { x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.strokeStyle = col; x.lineWidth = lw; x.setLineDash(dash); x.stroke(); x.setLineDash([]); }
  function say(x, t, q, col = GREY, px = 13, align = 'center', w = 600) { x.font = FONT(px, w); x.textAlign = align; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeText(t, q[0], q[1]); x.fillStyle = col; x.fillText(t, q[0], q[1]); }
  function arrow(x, a, b, col, lw = 2.5) { const d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d); if (L < 1.5) return; const h = Math.min(9, L * 0.6), u = [d[0] / L, d[1] / L], e = [b[0] - u[0] * h * 0.7, b[1] - u[1] * h * 0.7]; seg(x, a, e, col, lw); x.beginPath(); x.moveTo(b[0], b[1]); x.lineTo(b[0] - h * u[0] - h * 0.5 * u[1], b[1] - h * u[1] + h * 0.5 * u[0]); x.lineTo(b[0] - h * u[0] + h * 0.5 * u[1], b[1] - h * u[1] - h * 0.5 * u[0]); x.closePath(); x.fillStyle = col; x.fill(); }
  // an orbital seen from above. s: one disc. v: the direction and size of a p orbital. Teal is positive and coral negative.
  const SIGN = v => (v >= 0 ? TEAL : CORAL);
  function orbital(x, q, s, v, R, alpha = 1) {
    x.save(); x.globalAlpha = alpha * 0.85;
    if (Math.abs(s) > 0.03) dot(x, q, R * Math.sqrt(Math.min(1, Math.abs(s))), SIGN(s));
    const L = Math.hypot(...v); if (L > 0.03) { const r = R * Math.sqrt(Math.min(1, L)), a = Math.atan2(-v[1], v[0]); [1, -1].forEach(g => { x.save(); x.translate(q[0], q[1]); x.rotate(a); x.beginPath(); x.ellipse(g * r * 0.62, 0, r * 0.6, r * 0.42, 0, 0, 7); x.fillStyle = SIGN(g); x.fill(); x.restore(); }); }
    x.restore(); dot(x, q, 2.2, INK);
  }

  // ---------- the band plot ----------
  const plot = new window.NanoPlot($('bands'), { yLabel: '', margin: { l: 50, r: 16, t: 12, b: 30 }, xTickValues: [0], yTicks: 6 }), rawDraw = plot.draw.bind(plot);
  let over = null; plot.draw = l => { rawDraw(l); if (over) over(plot.ctx); };
  function range(B) {
    if (B.m.id === 'honeycomb') return [-9.4, 9.4];
    const ref = mode === 'cross' ? bands(B.m.id, { Es: S.cross.Es, sps: 0.5 }) : bands(B.m.id, mode === 'break' ? params.break(0) : {}), e = ref.lines.flatMap(l => l.e.flat(2)), a = Math.min(...e), b = Math.max(...e), d = b - a; return [a - 0.07 * d, b + 0.09 * d];
  }
  function drawBands() {
    const B = now(), yr = range(B), layers = []; plot.opts.xTickValues = B.x; plot.opts.xFormat = v => { const i = B.x.findIndex(q => Math.abs(q - v) < 1e-9); return B.nodes[i] ? B.nodes[i].n : ''; };
    plot.opts.yLabel = B.m.c.unit ? 'Energy (eV)' : 'Energy (units of the p–p σ hop)'; plot.setRange([0, B.total], yr);
    if (mode === 'cross' || mode === 'break') { const l = B.lines[mode === 'break' ? BREAK[S.break.crystal].line : (meets()[S.cross.pick] || { i: 0 }).i]; layers.push({ type: 'vband', x0: l.x0, x1: l.x0 + l.L, color: '#f3f7e9' }); }
    if (mode === 'break' && S.break.amt > 0) bands(B.m.id, params.break(0)).lines.forEach(l => l.blocks.forEach((b, q) => l.e[0][q].forEach((z, j) => layers.push({ type: 'line', x: l.s.map(s => l.x0 + s * l.L), y: l.e.map(e => e[q][j]), color: '#c6d2d9', width: 1.5, dash: [4, 4] }))));
    B.lines.forEach(l => l.blocks.forEach((b, q) => l.e[0][q].forEach((z, j) => layers.push({ type: 'line', x: l.s.map(s => l.x0 + s * l.L), y: l.e.map(e => e[q][j]), color: COL[b.label], width: 2.6 }))));
    over = c => overlay(c, B, yr); plot.draw(layers);
  }
  const P = (X, E) => [plot.px(X), plot.py(E)];
  function overlay(c, B, yr) {
    // the label of each curve, on the curve, where it is clear of the others
    B.lines.forEach(l => {
      const used = []; l.blocks.forEach((b, q) => { if (b.label === 'A') return; l.e[0][q].forEach((z, j) => {
        let best = null; for (let k = 10; k <= NS - 10; k += 2) { const y = plot.py(l.e[k][q][j]), x = plot.px(l.x0 + l.s[k] * l.L), others = l.e[k].flatMap((v, a) => v.filter((w, i) => a !== q || i !== j)).map(v => Math.abs(plot.py(v) - y)), d = Math.min(40, ...others) - 0.4 * Math.abs(k - NS / 2) - used.reduce((s, u) => s + (Math.hypot(u[0] - x, u[1] - y) < 26 ? 60 : 0), 0); if (!best || d > best.d) best = { d, x, y }; }
        if (plot.px(l.x0 + l.L) - plot.px(l.x0) > 58) { used.push([best.x, best.y]); say(c, b.label, [best.x + 3, best.y - 13], COL[b.label], 14, 'center', 700); }
      }); });
    });
    if (mode !== 'cross') B.nodes.forEach((n, i) => {   // the labels at the named points
      const side = i === 3 ? -1 : 1, items = n.lv.levels.map(v => ({ y: plot.py(v.E), t: v.names.join('+') })).sort((a, b) => a.y - b.y); for (let r = 0; r < 6; r++) for (let k = 1; k < items.length; k++) { const d = 15 - (items[k].y - items[k - 1].y); if (d > 0) { items[k].y += d / 2; items[k - 1].y -= d / 2; } }
      n.lv.levels.forEach(v => dot(c, P(n.x, v.E), v.deg > 1 ? 5 : 3, VIOLET)); items.forEach(t => say(c, t.t, [plot.px(n.x) + side * (mode === 'split' && n.n === pair().at ? 17 : 8), t.y - 9], VIOLET, 13, side > 0 ? 'left' : 'right', 700));
    });
    if (mode === 'follow') { const p = place(B, S.follow.pos), X = plot.px(p.X), lv = C.levels(B.m, p.u).levels; seg(c, [X, plot.m.t], [X, plot.h - plot.m.b], INK, 1.5); lv.forEach((v, i) => dot(c, P(p.X, v.E), i === chosen(lv) ? 7 : 5, i === chosen(lv) ? INK : '#fff', INK, 2)); }
    if (mode === 'cross') meets().forEach((q, i) => {
      const l = B.lines[q.i], r = follow(q, B); if (r.gone) return; const at = P(l.x0 + r.s * l.L, r.E), on = i === S.cross.pick, h = Math.abs(plot.py(r.E - r.gap / 2) - plot.py(r.E + r.gap / 2)) / 2;
      if (r.gap > 1e-3) { seg(c, [at[0], at[1] - h], [at[0], at[1] + h], CORAL, 3); }
      c.beginPath(); c.ellipse(at[0], at[1], 12, Math.max(12, h + 5), 0, 0, 7); c.strokeStyle = on ? INK : '#8b9ba5'; c.lineWidth = on ? 2.5 : 1.5; c.stroke();
      const y = at[1] - Math.max(12, h + 5) - 11; dot(c, [at[0], y], 9, on ? INK : '#8b9ba5'); c.fillStyle = '#fff'; c.font = FONT(12, 700); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(i + 1, at[0], y + 0.5);
    });
    if (mode === 'break') { const q = broken(B), l = B.lines[q.i], at = P(l.x0 + q.now.s * l.L, q.now.E), h = Math.abs(plot.py(0) - plot.py(q.now.gap)) / 2; if (q.now.gap > 1e-6) seg(c, [at[0], at[1] - h], [at[0], at[1] + h], CORAL, 3); c.beginPath(); c.ellipse(at[0], at[1], 13, Math.max(13, h + 6), 0, 0, 7); c.strokeStyle = q.now.gap > 1e-6 ? CORAL : INK; c.lineWidth = 2.5; c.stroke(); }
    if (mode === 'split') { const k = pair(), i = B.nodes.findIndex(n => n.n === k.at), e = B.m.E(B.m.c.points[k.at]), a = P(B.nodes[i].x, e[k.b]), b = P(B.nodes[i].x, e[k.b + 1]); if (a[1] - b[1] > 1) seg(c, a, b, CORAL, 3); c.beginPath(); c.ellipse(a[0], (a[1] + b[1]) / 2, 13, 13 + (a[1] - b[1]) / 2, 0, 0, 7); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke(); }
    if (mode === 'dirac') { const p = place(B, diracPos(B)), X = plot.px(p.X); seg(c, [X, plot.m.t], [X, plot.h - plot.m.b], INK, 1.5, [5, 4]); const e = B.m.E(p.u); e.forEach(v => dot(c, P(p.X, v), 5, '#fff', INK, 2)); }
  }
  const chosen = lv => { const b = Math.min(S.follow.lev, lv.reduce((s, v) => s + v.deg, 0) - 1); return lv.findIndex(v => b >= v.first && b < v.first + v.deg); };
  const diracPos = B => (S.dirac.pos === null ? B.x[1] / B.total : S.dirac.pos);
  // tab 3: the crossing that the lab watches, before and after
  function broken(B) {
    const c = BREAK[S.break.crystal], B0 = bands(B.m.id, params.break(0)), was = C.meetings(B0.lines[c.line]).find(q => !q.same), l = B.lines[c.line], b = was.low;
    let r = C.meetings(l).filter(q => (q.same ? q.low === b : true)).sort((x, y) => Math.abs(x.s - was.s) - Math.abs(y.s - was.s))[0];
    if (!r || Math.abs(r.s - was.s) > 0.2) { const e = B.m.E(C.at(l, was.s)); r = { s: was.s, E: (e[b] + e[b + 1]) / 2, gap: e[b + 1] - e[b] }; }
    return { i: c.line, b, was, now: r, l };
  }

  // ---------- the zone ----------
  let zv = null;
  function heat(B, b, lo, sc, w, h, d) {   // the gap between bands b and b + 1, dark where it is small
    const st = 3, nx = Math.ceil(w / st), ny = Math.ceil(h / st), cv = document.createElement('canvas'); cv.width = nx; cv.height = ny; const X = cv.getContext('2d'), im = X.createImageData(nx, ny), Bi = inv(B.m.B), g = []; let max = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = [((i + 0.5) * st - w / 2) / sc, -((j + 0.5) * st - h / 2) / sc], e = B.m.E(mv(Bi, k)), v = e[b + 1] - e[b]; g.push(v); if (v > max) max = v; }
    const A = [20, 35, 44], M = [110, 146, 38], Z = [247, 250, 238]; g.forEach((v, i) => { const t = Math.sqrt(v / max), f = t < 0.5 ? [A, M, t * 2] : [M, Z, t * 2 - 1]; for (let c = 0; c < 3; c++) im.data[4 * i + c] = f[0][c] + (f[1][c] - f[0][c]) * f[2]; im.data[4 * i + 3] = 255; });
    X.putImageData(im, 0, 0); return cv;
  }
  function drawZone() {
    const { x, w, h } = size($('zone')), B = now(), poly = W.zone(B.m.B), R = Math.max(...poly.map(norm)), sc = (Math.min(w, h) / 2 - 24) / R, q = k => [w / 2 + k[0] * sc, h / 2 - k[1] * sc], b = mode === 'break' ? broken(B).b : 0, map = mode === 'break' || mode === 'dirac';
    zv = { B, q };
    const outline = () => { x.beginPath(); poly.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...q(p))); x.closePath(); };
    if (map) { x.save(); outline(); x.clip(); x.imageSmoothingEnabled = true; const hm = memo(`h${mode}${w}x${h}${B.m.id}${JSON.stringify(B.m.P)}`, () => heat(B, b, 0, sc, w, h)); x.drawImage(hm, 0, 0, hm.width * 3, hm.height * 3); x.restore(); }
    outline(); if (!map) { x.fillStyle = '#f7faee'; x.fill(); } x.strokeStyle = '#8fa1ab'; x.lineWidth = 1.5; x.stroke();
    const pts = B.nodes.slice(0, 3).map(n => q(B.m.k(B.m.c.points[n.n]))), path = map ? '#ffffff' : GREY;
    const line = mode === 'break' ? broken(B).i : mode === 'cross' ? (meets()[S.cross.pick] || { i: 0 }).i : mode === 'follow' ? place(B, S.follow.pos).i : -1;
    if (line >= 0 && B.lines[line].mirror && !(mode === 'follow' && place(B, S.follow.pos).node)) {   // the mirror that contains the line
      const l = B.lines[line], a = B.m.k(l.a), z = B.m.k(l.b), u = W.scl(W.sub(z, a), 1 / norm(W.sub(z, a))), L = 1.6 * R; x.save(); outline(); x.clip(); seg(x, q(W.add(a, W.scl(u, -2 * L))), q(W.add(a, W.scl(u, 2 * L))), map ? '#ffd27a' : '#e0b260', 6); x.restore();
    }
    x.beginPath(); pts.concat([pts[0]]).forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.strokeStyle = path; x.lineWidth = 1.8; x.stroke();
    B.nodes.slice(0, 3).forEach((n, i) => { const p = pts[i], c = [w / 2, h / 2], d = [p[0] - c[0], p[1] - c[1]], L = Math.hypot(...d) || 1; dot(x, p, 3.5, map ? '#fff' : INK, INK, 1); say(x, n.n, i ? [p[0] + d[0] / L * 14, p[1] + d[1] / L * 12] : [p[0] - 12, p[1] + 11], INK, 14, 'center', 700); });
    if (map) {
      const B0 = bands(B.m.id, mode === 'break' ? params.break(0) : {}), moved = mode === 'break' ? S.break.amt > 0 : S.dirac.stretch > 0 || S.dirac.delta > 0, show = (Z, f) => Z.points.forEach(p => C.home(B.m, p.u).forEach(v => f(q(v.k))));
      if (moved) show(zone(B0, b), p => { x.setLineDash([3, 3]); dot(x, p, 7, null, '#fff', 1.5); x.setLineDash([]); });
      show(zone(B, b), p => { dot(x, p, 6, null, '#fff', 5); dot(x, p, 6, null, CORAL, 2.6); });
    }
    const hollow = p => dot(x, p, 5.5, '#fff', INK, 2);
    if (mode === 'follow') { const p = place(B, S.follow.pos); C.little(B.m, p.u).forEach(l => C.home(B.m, l.q).forEach(v => dot(x, q(v.k), 3.5, '#fff', '#8fa1ab', 1.5))); dot(x, q(B.m.k(p.u)), 7, INK, '#fff', 2); }
    if (mode === 'cross') meets().forEach((m, i) => { const r = follow(m, B), p = q(B.m.k(C.at(B.lines[m.i], r.s))); if (r.gone) return; if (i === S.cross.pick) dot(x, p, 7, INK, '#fff', 2); else hollow(p); });
    if (mode === 'dirac') hollow(q(B.m.k(place(B, diracPos(B)).u)));
    if (mode === 'split') dot(x, q(B.m.k(B.m.c.points[pair().at])), 7, INK, '#fff', 2);
    $('zone').setAttribute('aria-label', map ? 'Map of the gap over the Brillouin zone, with the touching points ringed' : 'The Brillouin zone and the path through it');
  }

  // ---------- the picture on the left ----------
  // the crystal: positions in the plane to positions on the canvas
  const frame = (w, h, sc) => r => [w / 2 + r[0] * sc, h / 2 - r[1] * sc];
  function sites(m, half) { const o = [], n = 5; m.c.atoms.forEach((a, j) => { for (let p = -n; p <= n; p++) for (let q = -n; q <= n; q++) { const r = mv(m.M, [a.x[0] + p, a.x[1] + q]); if (Math.abs(r[0]) < half[0] && Math.abs(r[1]) < half[1]) o.push({ r, j, f: [a.x[0] + p, a.x[1] + q] }); } }); return o; }
  const through = (x, F, a, L, col, lw, dash) => seg(x, F([-L * Math.cos(a), -L * Math.sin(a)]), F([L * Math.cos(a), L * Math.sin(a)]), col, lw, dash);
  const axis = R => Math.atan2(R[1][0], R[0][0]) / 2;   // the direction of a mirror line
  function drawState() {   // one Bloch state in real space, and a move made on it
    const { x, w, h } = size($('pic')), B = now(), p = place(B, S.follow.pos), d = C.levels(B.m, p.u), lv = d.levels[chosen(d.levels)], m = B.m, sc = Math.min(w / 5.2, h / 4.2) * (m.id === 'honeycomb' ? 1.05 : 1), F = frame(w, h, sc), V = lv.V;
    const col = Math.max(0, Math.min(V.m - 1, S.follow.lev - lv.first)); let c = V.re.map((r, i) => [r[col], V.im[i][col]]), big = c.reduce((a, z) => (Math.hypot(...z) > Math.hypot(...a) + 1e-6 ? z : a)), a = -Math.atan2(big[1], big[0]); if (m.c.orbs.length === 3 && Math.hypot(...c[0]) > 0.2) a = -Math.atan2(c[0][1], c[0][0]);
    c = c.map(z => [z[0] * Math.cos(a) - z[1] * Math.sin(a), z[0] * Math.sin(a) + z[1] * Math.cos(a)]);
    const op = S.follow.op === null ? null : m.t.els[S.follow.op], el = op && W.classify({ W: op.op.W, w: [0, 0] }, m.M), t = anim && anim.kind === 'op' ? anim.t : op ? 1 : 0;
    const go = r => (el ? W.moved(el, r, t) : r), N = m.c.orbs.length, k = 2 * Math.PI, all2 = sites(m, [w / sc / 2 + 1.6, h / sc / 2 + 1.6]);
    all2.forEach(s => m.bonds.filter(b => b.i === s.j && b.shell === 1).forEach(b => seg(x, F(go(s.r)), F(go(W.add(s.r, b.r))), '#e3eaee', 1.5)));
    all2.forEach(s => { const ph = k * (p.u[0] * s.f[0] + p.u[1] * s.f[1]), v = m.c.orbs.map((o, i) => { const z = c[s.j * N + i]; return z[0] * Math.cos(ph) - z[1] * Math.sin(ph); }), r = go(s.r), at = F(r); if (N === 1) return orbital(x, at, v[0] * Math.sqrt(2) * 0.8, [0, 0], sc * 0.27); const tip = go(W.add(s.r, [v[1], v[2]])); orbital(x, at, v[0] * 0.8, W.sub(tip, r), sc * 0.4); });
    if (el && el.kind === 'm') through(x, F, axis(el.R), 9, '#d9932b', 3); else if (!op && p.l && p.l.mirror) through(x, F, axis(p.l.mirror.R), 9, '#d9932b', 3, [8, 6]);
    if (el && el.kind === 'r') { const q = F([0, 0]); dot(x, q, 7, '#d9932b', '#fff', 2); }
  }
  function drawHops() {
    const { x, w, h } = size($('pic')), q = hopInfo(), m = q.m, small = w < 420, cx = w * 0.29, R = Math.min(w * 0.17, h * 0.3), len = m.id === 'honeycomb' ? 0.62 : 1.05, F = r => [cx + r[0] / len * R, h * 0.47 - r[1] / len * R];
    const parts = q.k.parts.filter(p => p.b.shell === 1), big = Math.max(1e-9, ...parts.map(p => Math.abs(p.t)));
    parts.forEach((p, i) => { const z = Math.abs(p.t) < 1e-9; seg(x, F([0, 0]), F(p.b.r), z ? '#d5dee3' : ARROWS[i], z ? 1.5 : 4); });
    const O = v => (m.id === 'honeycomb' ? [v[0], [0, 0]] : [v[0], [v[1], v[2]]]), sz = R * (m.id === 'triangular' ? 0.3 : 0.34);
    parts.forEach(p => orbital(x, F(p.b.r), ...O(q.b.v), sz)); orbital(x, F([0, 0]), ...O(q.a.v), sz);
    parts.forEach((p, i) => { const L = norm(p.b.r), e = W.scl(p.b.r, (L + 0.56 * len) / L); if (Math.abs(p.t) < 1e-9) say(x, '0', F(e), GREY, 13); else say(x, String(i + 1), F(e), ARROWS[i], 14, 'center', 700); });
    // the numbers as arrows, end to end
    let s = [q.k.on, 0]; const pts = [[0, 0], s.slice()]; parts.forEach(p => { s = [s[0] + p.re, s[1] + p.im]; pts.push(s.slice()); });
    const c0 = [0, 1].map(i => (Math.max(...pts.map(p => p[i])) + Math.min(...pts.map(p => p[i]))) / 2), reach = Math.max(big * 0.6, ...pts.map(p => Math.max(Math.abs(p[0] - c0[0]), Math.abs(p[1] - c0[1])))), A = Math.min(w * 0.18, h * 0.32), ox = w * 0.785, G = p => [ox + (p[0] - c0[0]) / reach * A, h * 0.47 - (p[1] - c0[1]) / reach * A];
    seg(x, [w * 0.575, h * 0.08], [w * 0.575, h * 0.86], FAINT, 1);
    parts.forEach((p, i) => { const a = G(pts[i + 1]), b = G(pts[i + 2]), par = parts.length === 2 || q.flat ? 5 * (i - (parts.length - 1) / 2) : 0; arrow(x, [a[0] + (q.vert ? par : 0), a[1] + (q.vert ? 0 : par)], [b[0] + (q.vert ? par : 0), b[1] + (q.vert ? 0 : par)], ARROWS[i], 3); });
    const tot = Math.hypot(q.k.re, q.k.im); if (tot > 1e-6) { const a = G([0, 0]), b = G(pts[pts.length - 1]); x.globalAlpha = 0.9; const o = q.flat ? 16 : 0; arrow(x, [a[0] + (q.vert ? o : 0), a[1] + (q.vert ? 0 : o)], [b[0] + (q.vert ? o : 0), b[1] + (q.vert ? 0 : o)], INK, 4); x.globalAlpha = 1; } else dot(x, G([0, 0]), 5, '#fff', INK, 2.5);
    say(x, small ? 'the hops' : 'one hop to each neighbour', [cx, h - 16], GREY, 13, 'center', 500); say(x, tot < 1e-6 ? 'sum = 0' : `sum = ${num(tot, 2)}${unit(m)}`, [ox, h - 16], tot < 1e-6 ? CORAL : INK, 15, 'center', 700);
  }
  // which two states the hop picture joins, and where
  function hopInfo() {
    const B = now(), m = B.m; if (mode === 'dirac') { const p = place(B, diracPos(B)), a = { site: 0, v: [1] }, b = { site: 1, v: [1] }; return { m, a, b, k: C.coupling(m, p.u, a, b), p }; }
    const q = meets()[S.cross.pick]; const use = Object.assign({}, m.P, { sps: S.cross.hop > 0.004 ? S.cross.hop : HOP }), m1 = bands(m.id, use).m;
    const i = q ? q.i : 0, l = B.lines[i], s = q ? follow(q, B).s : 0.5, d = W.sub(m.k(l.b), m.k(l.a)), e = W.scl(d, 1 / norm(d)), along = [0, e[0], e[1]], across = [0, -e[1], e[0]];
    let a = { site: 0, v: [1, 0, 0] }, even = 's'; if (q && !q.same) { const sol = bands(m.id, { Es: S.cross.Es, sps: 0 }).lines[i].solve(q.s)[0].V; if (Math.hypot(sol.re[0][q.bands[0]], sol.im[0][q.bands[0]]) < 0.7) { a = { site: 0, v: along }; even = 'p∥'; } }
    const b = { site: 0, v: q && !q.same ? across : along }, k = C.coupling(m1, C.at(l, s), a, b), im = k.parts.every(p => Math.abs(p.re) < 1e-9 || Math.abs(p.t) < 1e-9), re = k.parts.every(p => Math.abs(p.im) < 1e-9 || Math.abs(p.t) < 1e-9);
    return { m: m1, a, b, k, q, l, s, even, flat: im || re, vert: im && !re, preview: S.cross.hop <= 0.004 };
  }
  function drawCrystal() {
    const { x, w, h } = size($('pic')), B = now(), m = B.m, m0 = C.build(m.id, {}), sc = Math.min(w / 5, h / 3.9), F = frame(w, h, sc), half = [w / sc / 2 + 1.5, h / sc / 2 + 1.5], P0 = m.P, pol = P0.polar > 0;
    if (P0.stretch > 0) sites(m0, half).forEach(s => { x.setLineDash([3, 3]); dot(x, F(s.r), 9, null, '#b4c4cc', 1.5); x.setLineDash([]); });
    const at = sites(m, half); at.forEach(s => m.bonds.filter(b => b.i === s.j && b.shell === 1).forEach(b => seg(x, F(s.r), F(W.add(s.r, b.r)), '#cbd7dd', 3)));
    m0.ops.filter(o => W.det(o.W) < 0).forEach(o => { const k = m.ops.some(q => q.i === o.i); through(x, F, axis(o.R), 9, k ? '#d9932b' : CORAL, k ? 3 : 1.5, k ? [] : [5, 6]); });
    at.forEach(s => { const q = F(s.r); if (pol) { const f = W.scl(m.F, 1 / norm(m.F)), o = 26 * P0.polar; dot(x, q, 15, '#e3eaee', '#9fb1ba', 1.2); dot(x, [q[0] + f[0] * o, q[1] - f[1] * o], 7, SLATE); } else dot(x, q, m.id === 'honeycomb' ? 9 : 10, P0.delta > 0 ? (s.j ? '#3b7fc0' : '#d9932b') : SLATE, '#fff', 1.5); });
    const c2 = m.ops.some(o => o.name.text === 'C₂'), q = F([0, 0]); x.beginPath(); x.ellipse(q[0], q[1], 5, 9, 0, 0, 7); x.fillStyle = c2 ? '#d9932b' : '#fff'; x.fill(); x.strokeStyle = c2 ? '#fff' : CORAL; x.lineWidth = 2; x.stroke();
  }
  function drawLevels() {
    const { x, w, h } = size($('pic')), k = pair(), max = MAXV[S.split.kind], N = 40, E = Array.from({ length: N + 1 }, (q, i) => { const m = C.build(k.crystal, distort(S.split, max * i / N)), e = m.E(m.c.points[k.at]); return [e[k.b], e[k.b + 1]]; }), mid = E[0][0], span = 1.25 * Math.max(0.05, ...E.flat().map(v => Math.abs(v - mid)));
    const L = 74, Rr = w - 74, T = 22, Bt = h - 46, X = a => L + (Rr - L) * a / max, Y = e => (T + Bt) / 2 - (e - mid) / span * (Bt - T) / 2, a = S.split.amt, r = splitInfo();
    seg(x, [L, Bt], [Rr, Bt], '#a9bcc5'); [0, 0.5, 1].forEach(f => { seg(x, [X(f * max), Bt], [X(f * max), Bt + 5], '#a9bcc5'); say(x, amtText(S.split.kind, f * max), [X(f * max), Bt + 16], GREY, 12, 'center', 500); }); say(x, { stretch: 'stretch', polar: 'polar shift', delta: 'difference between A and B' }[S.split.kind], [(L + Rr) / 2, h - 10], GREY, 13, 'center', 500);
    [0, 1].forEach(j => { const pts = E.map((e, i) => [X(max * i / N), Y(e[j])]); for (const full of [0, 1]) { x.save(); if (full) { x.beginPath(); x.rect(0, 0, X(a) + 1, h); x.clip(); } x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.strokeStyle = full ? SLATE : '#cfdae0'; x.lineWidth = full ? 3 : 2; x.setLineDash(full ? [] : [4, 5]); if (full || S.split.guess || a > 0) x.stroke(); x.restore(); } });
    seg(x, [L - 26, Y(mid)], [L, Y(mid)], VIOLET, 5); say(x, r.parent.join('+'), [L - 42, Y(mid)], VIOLET, 16, 'center', 700);
    if (a > 0) { const m = now().m, e = m.E(m.c.points[k.at]); [0, 1].forEach(j => dot(x, [X(a), Y(e[k.b + j])], 6, INK, '#fff', 2)); let y = [0, 1].map(j => Y(E[N][j])); if (y[0] - y[1] < 18) { const c = (y[0] + y[1]) / 2; y = [c + 9, c - 9]; } [0, 1].forEach(j => say(x, r.lv[j] || '', [Rr + 34, y[j]], VIOLET, 16, 'center', 700)); }
  }
  function drawCone() {   // the two bands on a disc of k around K
    const { x, w, h } = size($('pic')), m = now().m, K = m.k(m.c.points.K), Bi = inv(m.B), nr = 14, na = 40, Q = 1.25, TOP = 3.4, tilt = 0.32, ca = Math.cos(S.az), sa = Math.sin(S.az), sc = Math.min(w * 0.42, h * 0.5) / Q, cy = h * 0.47, ez = (cy - 12 - Q * sc * tilt * 0.6) / TOP;
    const pr = (q, e) => { const a = q[0] * ca - q[1] * sa, b = q[0] * sa + q[1] * ca; return { p: [w / 2 + a * sc, cy - b * sc * tilt - e * ez], d: b }; }, g = [], f = [];
    for (let i = 0; i <= nr; i++) { g.push([]); for (let j = 0; j <= na; j++) { const t = 2 * Math.PI * j / na, q = [Q * i / nr * Math.cos(t), Q * i / nr * Math.sin(t)], e = m.E(mv(Bi, W.add(K, q))); g[i].push([pr(q, e[0]), pr(q, e[1]), e]); } }
    for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) for (const b of [0, 1]) { const c = [g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]]; f.push({ c: c.map(v => v[b].p), d: c.reduce((s, v) => s + v[b].d, 0) / 4, e: c.reduce((s, v) => s + v[2][b], 0) / 4, b }); }
    f.sort((a, b) => a.b - b.b || b.d - a.d); f.forEach(q => { const t = Math.min(1, Math.abs(q.e) / TOP), c = q.b ? [31 + 130 * t, 111 + 85 * t, 180 + 50 * t] : [12 + 130 * t, 131 + 75 * t, 117 + 80 * t]; x.beginPath(); q.c.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.closePath(); x.fillStyle = `rgba(${c.map(Math.round)},.93)`; x.fill(); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 0.7; x.stroke(); });
    seg(x, [w / 2, h - 26], [w / 2, h - 36], GREY, 1.5); say(x, 'K', [w / 2, h - 14], INK, 14, 'center', 700); say(x, 'drag to turn', [w - 8, h - 14], GREY, 12, 'right', 500);
  }
  const VIEWS = { state: ['The state', drawState], hops: ['Add the hops', drawHops], crystal: ['The crystal', drawCrystal], levels: ['The two levels', drawLevels], cone: ['The cone', drawCone] };
  const MODEVIEWS = { follow: ['state'], cross: ['hops'], break: ['crystal'], split: ['levels', 'crystal'], dirac: ['cone', 'hops', 'crystal'] };

  // ---------- tab 4 ----------
  const MAXV = { stretch: 0.2, polar: 0.4, delta: 2 }, amtText = (k, a) => (k === 'stretch' ? `${Math.round(a * 100)}%` : k === 'polar' ? num(a, 2) : `${num(a, 1)} eV`);
  function splitInfo() {   // the pair's irrep, its characters on the moves that are left, and what they sort into
    const k = pair(), u = C.CRYSTALS[k.crystal].points[k.at], m0 = C.build(k.crystal, {}), d0 = C.levels(m0, u), lv0 = d0.levels.find(l => l.deg === 2), m = now().m, d = C.levels(m, u, 1e-9);
    const chi = d.T.classes.map(q => { const i = d0.T.classes.findIndex(c => c.els.includes(q.els[0])); return lv0.chi[i]; }), n = C.sortOut(d.T, chi), names = C.listOf(d.T, n), e = m.E(u);
    return { k, d0, d, m, chi, into: names, parent: lv0.names, gap: e[k.b + 1] - e[k.b], lv: d.levels.flatMap(l => Array.from({ length: l.deg }, (q, i) => (l.deg === 1 ? l.names[0] : l.names.length > 1 ? l.names[i] : l.names[0]))).slice(k.b, k.b + 2) };
  }

  // ---------- the words and tables of each tab ----------
  const guess = (g, on, opts) => `<div class="seg seg--inline guess" role="group" aria-label="Your prediction">${opts.map(([v, t]) => `<button type="button" data-${g}="${v}" aria-pressed="${on === v}">${t}</button>`).join('')}</div>`;
  const verdict = (ok, t) => `<span class="verdict ${ok ? 'ok' : 'no'}">${ok ? 'Right' : 'Not this time'}.</span> ${t}`;
  const chip = (o, keep, on) => (keep ? `<button type="button" class="mv" data-op="${o.i}" aria-pressed="${!!on}">${nm(o)}</button>` : `<span class="mv mv--lost">${nm(o)}</span>`);
  const re = z => { const v = Math.abs(z[1]) < 1e-6 ? num(z[0], Math.abs(z[0] - Math.round(z[0])) < 1e-6 ? 0 : 2) : `${num(z[0], 1)}${z[1] < 0 ? '−' : '+'}${num(Math.abs(z[1]), 2)}i`; return v; };
  const UI = {
    follow() {
      const B = now(), m = B.m, p = place(B, S.follow.pos), d = C.levels(m, p.u), lv = d.levels[chosen(d.levels)], kept = d.little.map(l => l.o), l = B.lines[p.i], where = p.node ? `at ${p.node}` : `between ${l.na} and ${l.nb}`, op = S.follow.op === null ? null : m.t.els[S.follow.op];
      stats([['k', p.node || name(l), p.node ? 'a named point' : `${Math.round(p.s * 100)}% of the way`], ['Moves that keep k', `${kept.length} of ${m.ops.length}`, kept.map(nm).slice(0, 4).join(', ') + (kept.length > 4 ? ' …' : '')], ['Their group', group(kept), p.node ? 'the little group of this point' : 'the little group of the line'], ['Chosen level', labs(lv.names), `energy ${num(lv.E)}${unit(m)}${lv.deg > 1 ? ', two states' : ''}`]]);
      $('pic-title').textContent = 'The chosen state in the crystal';
      const c = op && lv.deg === 1 ? lv.chi[d.T.classes.findIndex(q => q.els.includes(S.follow.op))] : null;
      setHTML($('pic-cap'), op ? (lv.deg > 1 ? `${op.name.html} mixes the two states of the pair, or keeps each up to a sign. Compare with the starting picture.` : c && c[0] > 0.5 ? `After ${op.name.html}, the picture is the same as before: the character is +1.` : c && c[0] < -0.5 ? `After ${op.name.html}, every teal lobe is coral and every coral lobe is teal: the character is −1.` : `After ${op.name.html}, the state has a new phase.`) : 'Teal is positive and coral negative. Pick a move on the right to make it.');
      if (!p.node && l.mirror) setHTML($('info'), `<b>On this line, one mirror is left: ${nm(l.mirror)}, the one that contains the line.</b> So every state is either even (${lab('A′')}) or odd (${lab('A″')}) under it, and a band keeps that label all the way to the next named point.`);
      else setHTML($('info'), p.node ? `<b>At ${p.node}, ${kept.length} moves keep k${kept.length === m.ops.length ? ', all that the crystal has' : ''}.</b> ${d.levels.some(q => q.deg > 1) ? 'Their group has a label for two states, so a pair may share one energy here. Step off the point and watch the pair come apart.' : 'Every level here is a single state. Step off the point and see which line label each one becomes.'}` : 'No mirror contains this line.');
      const T = (n, side) => { const q = B.nodes[side], u = q.lv, mi = l.mirror, rows = [...new Set(u.levels.flatMap(v => v.names))].map(r => { const row = u.T.rows.find(z => z.name === r), ce = row.dim, cm = mi ? row.chi[u.T.classes.findIndex(z => z.els.includes(mi.i))][0] : 0, ev = (ce + cm) / 2, od = (ce - cm) / 2; return `<tr><th scope="row">${r}</th><td>${ce}</td><td>${cm > 0 ? '+' : ''}${num(cm, 0)}</td><td>${Array(Math.round(ev)).fill('<b class="ev">A′</b>').concat(Array(Math.round(od)).fill('<b class="od">A″</b>')).join(' + ')}</td></tr>`; }).join(''); return `<table class="comp"><caption>Leaving ${q.n}</caption><thead><tr><th>Label</th><th>E</th><th>${mi ? nm(mi) : ''}</th><th>On the line</th></tr></thead><tbody>${rows}</tbody></table>`; };
      setHTML($('card-title'), `Moves ${where}`);
      setHTML($('card'), `<div class="mvs">${d.little.concat([]).map(q => chip(q.o, true, S.follow.op === q.o.i)).join('')}${C.little(m, p.u).filter(q => !q.keep).map(q => chip(q.o, false)).join('')}</div><p class="how">Dashed moves send k somewhere else (the small rings in the zone).</p><h4>Along ${name(l)}, read only the two moves that are left</h4><div class="comps">${T(l.na, p.i)}${T(l.nb, p.i + 1)}</div><p class="how">The number is the character. Add the two and halve them to count the even states. Subtract and halve them for the odd ones.</p>`);
    },
    cross() {
      const B = now(), M = meets(), h = S.cross.hop, on = h > 0.004, R = M.map(q => follow(q, B)), crossed = R.map(r => r.gap < 1e-6), asked = M.map((q, i) => S.cross.guess[i]), right = asked.filter((g, i) => g && g === (M[i].same ? 'r' : 'c')).length, made = asked.filter(Boolean).length;
      stats([['s–p hop', num(h, 2), on ? 'the coupling is on' : 'off: s and p ignore each other'], ['Meetings', M.length, 'found with the hop off'], ['Still crossing', on ? crossed.filter(Boolean).length : '?', on ? 'different labels' : 'predict first'], ['Your score', on && made ? `${right} of ${made}` : '–', on ? (made ? 'predictions that were right' : 'reset the hop and try') : `${made} of ${M.length} predicted`]]);
      const q = M[S.cross.pick]; $('pic-title').textContent = 'Why: add up the hops';
      setHTML($('card-title'), 'Will they cross or repel?');
      setHTML($('card'), (M.length ? `<div class="meets">${M.map((m, i) => { const r = R[i], l = B.lines[m.i], g = S.cross.guess[i], ok = g && g === (m.same ? 'r' : 'c'); return `<div class="meet${i === S.cross.pick ? ' on' : ''}"><button type="button" class="ring" data-pick="${i}" aria-pressed="${i === S.cross.pick}" aria-label="Meeting ${i + 1}, on ${name(l)}">${i + 1}</button><div><b>${name(l)}</b> ${m.same ? '<b class="ev">A′</b> with <b class="ev">A′</b>' : '<b class="ev">A′</b> with <b class="od">A″</b>'}<div class="out">${on ? (r.gone ? 'the crossing has slid to the end of the line' : m.same ? `repel, gap ${gapText(r.gap)}` : 'cross, gap 0') + (g ? (ok ? ' <span class="verdict ok">Right</span>' : ' <span class="verdict no">Not this time</span>') : '') : ''}</div></div>${on ? '' : `<div class="seg seg--inline guess" role="group" aria-label="Prediction ${i + 1}"><button type="button" data-guess="${i}c" aria-pressed="${g === 'c'}">Cross</button><button type="button" data-guess="${i}r" aria-pressed="${g === 'r'}">Repel</button></div>`}</div>`; }).join('')}</div>` : '<p>With the s level here, no two bands meet on the path. Move it until they do.</p>') + `<p><button type="button" class="btn-play" id="hopgo">${on ? 'Turn the hop off' : 'Turn on the hop'}</button></p>`);
      if (!q) { setHTML($('pic-cap'), ''); setHTML($('info'), 'Move the s level so that its band runs through the p bands.'); return; }
      const f = hopInfo(), z = Math.hypot(f.k.re, f.k.im), l = B.lines[q.i], A = f.even === 's' ? 's' : 'p along the line', b = q.same ? 'p along the line' : 'p across the line';
      setHTML($('pic-cap'), `Meeting ${S.cross.pick + 1}. ${A === 's' ? 'An s state' : 'A p state along the line'} in the middle, and ${b === 'p along the line' ? 'p pointing along' : 'p pointing across'} the line on the neighbours. Each neighbour adds one arrow${f.preview ? `, drawn for a hop of ${HOP}` : ''}.`);
      setHTML($('info'), q.same ? `<b>Same label, so nothing stops the coupling.</b> ${nm(l.mirror)} leaves both states alone, and the arrows add up to ${num(z, 2)}. ${on ? `Where the two would have met, the levels move apart by about twice the coupling. The smallest gap is now ${gapText(R[S.cross.pick].gap)}.` : 'Turn on the hop and they must repel.'}` : `<b>Different labels, so the coupling is zero.</b> ${nm(l.mirror)} keeps ${A === 's' ? 's' : 'the first state'} and flips the sign of p across the line. The coupling must equal minus itself, and the arrows cancel. ${on ? (R[S.cross.pick].gone ? 'With a hop this strong, the crossing has slid all the way to the end of the line. It never opened.' : 'The crossing slides along the line, but it can\'t open.') : 'Turn on the hop and see.'}`);
    },
    break() {
      const B = now(), q = broken(B), m = B.m, Z = zone(B, q.b), a = S.break.amt, on = a > 0, l = B.lines[q.i], open = q.now.gap > 1e-6, c2 = m.ops.some(o => o.name.text === 'C₂'), L0 = bands(m.id, params.break(0)).lines, k = S.break.kind, g = S.break.guess, ok = g && g === (open ? 'o' : 'c');
      stats([['Gap on the line', gapText(q.now.gap), `where the crossing was, on ${name(l)}`], ['Mirror of the line', l.mirror ? 'kept' : 'broken', l.mirror ? `${nm(l.mirror)} still contains it` : `${nm(L0[q.i].mirror)} is gone`], ['Touching points', Z.points.length, 'between these two bands, in the zone'], ['Smallest gap', gapText(Z.points.length ? 0 : Z.least.gap), 'anywhere in the zone']]);
      $('pic-title').textContent = 'The crystal and its symmetry'; setHTML($('pic-cap'), `${k === 'polar' ? 'A dark dot off centre shows the way the surroundings of each atom have moved. ' : ''}Solid gold lines are mirrors that are left, and dashed red ones are broken. The mark in the middle is the half-turn, C₂: gold if it is left.`);
      setHTML($('card-title'), 'What still protects the crossing?');
      setHTML($('card'), `<p>The ringed crossing is on ${name(l)}. ${on ? '' : 'Choose a distortion on the left. Before you apply it, predict what it does on this line.'}</p>${guess('bguess', g, [['c', 'Still crosses'], ['o', 'Opens a gap']])}<p class="out">${on && g ? verdict(ok, open ? 'It opens on the line.' : 'It still crosses.') : on ? '' : 'Then move the slider.'}</p><table class="comp comp--wide"><thead><tr><th>Protector</th><th>Now</th><th>What it does</th></tr></thead><tbody><tr><th scope="row">Mirror ${nm(L0[q.i].mirror)}</th><td>${l.mirror ? '<b class="yes">kept</b>' : '<b class="lost">broken</b>'}</td><td>Holds the crossing on the line</td></tr><tr><th scope="row">C₂ with time reversal</th><td>${c2 ? '<b class="yes">kept</b>' : '<b class="lost">broken</b>'}</td><td>Lets a touching move, but not vanish alone</td></tr></tbody></table>`);
      setHTML($('info'), !on ? `<b>The crossing on ${name(l)} joins an even and an odd band.</b> It is one of ${Z.points.length - 1} touching points of these two bands that symmetry copies around the zone. The other touching is the pair at Γ.` : !open ? `<b>The mirror that contains the line is still there, so the crossing stays on it.</b> ${c2 ? '' : 'The copies of this crossing on lines that lost their mirror have opened.'}` : c2 ? `<b>The gap on the line is real, but look at the map.</b> The touching has stepped off the line. A half-turn followed by time reversal keeps every k, and while the crystal has both, these touchings can move but can't vanish one at a time.` : `<b>With the mirror and the half-turn both gone, nothing protects this touching.</b> The gap opens on the line and next to it. ${Z.points.length ? `The ${Z.points.length === 1 ? 'one touching' : Z.points.length + ' touchings'} left ${Z.points.length === 1 ? 'is' : 'are'} held by a mirror elsewhere in the zone.` : 'No touching is left anywhere.'}`);
    },
    split() {
      const r = splitInfo(), a = S.split.amt, on = a > 0, sp = r.into.length > 1, g = S.split.guess, ok = g && g === (sp ? 's' : 'p'), T = r.d.T, m = r.m, u = unit(m), kept = r.d.little.map(l => l.o);
      stats([['Pair', labs(r.parent), `at ${r.k.at}, ${group(r.d0.little.map(l => l.o))}`], ['Moves left', `${kept.length} of ${r.d0.little.length}`, `at this k: ${group(kept)}`], ['Becomes', on ? labs(r.into) : '?', on ? 'read from the characters' : 'predict first'], ['Splitting', on ? gapText(r.gap) + u : '0', on ? 'from the model' : 'nothing is distorted yet']]);
      $('pic-title').textContent = 'The pair as the crystal is distorted'; setHTML($('pic-cap'), S.view.split === 'levels' ? 'Symmetry says whether the pair must stay together. The hops decide the order and the size.' : 'Solid gold lines are mirrors that are left, and dashed red ones are broken.');
      setHTML($('card-title'), 'Predict it from the table');
      const head = T.classes.map(q => `<th>${q.html}</th>`).join('');
      setHTML($('card'), `<p>${on ? 'The distortion has taken away some of the moves at this k.' : 'Pick a distortion on the left. Will the pair stay together?'}</p>${guess('sguess', g, [['p', 'Stays a pair'], ['s', 'Splits']])}<p class="out">${on && g ? verdict(ok, sp ? 'The pair splits.' : 'It stays a pair.') : on ? '' : 'Then move the slider.'}</p>${on ? `<h4>The pair's characters, on the moves that are left</h4><div class="tab-scroll"><table class="comp"><thead><tr><th></th>${head}</tr></thead><tbody><tr class="sum"><th scope="row">${r.parent}</th>${r.chi.map(z => `<td>${re(z)}</td>`).join('')}</tr>${[...new Set(r.into)].map(n => `<tr><th scope="row">${n}</th>${T.rows.find(q => q.name === n).chi.map(z => `<td>${re(z)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="how">The lower rows are labels of the smaller group, ${group(kept)}. ${new Set(r.into).size < r.into.length ? 'The pair is twice the same row.' : 'They add up to the top row.'}</p>` : ''}`);
      const first = r.into.length > 1 && new Set(r.into).size === 1;
      setHTML($('info'), !on ? `<b>At ${r.k.at}, the two states share the label ${lab(r.parent[0])}, which needs both.</b> ${r.k.crystal === 'honeycomb' ? 'The mirrors at K swap the sites A and B.' : 'A turn takes p<sub>x</sub> into p<sub>y</sub>, so their energies must be equal.'} Predict what is left of that when the crystal is distorted.` : first ? `<b>The smaller group has no two-state label, so the pair splits,</b> into two states with the same label. Nothing in the symmetry says which orbital mixture each one is.` : `<b>${labs(r.parent)} becomes ${labs(r.into)}, so the pair is free to split.</b> ${S.split.kind === 'polar' ? 'Here the splitting grows as the square of the shift, because a shift one way and a shift the other way must give the same energies.' : r.k.crystal === 'honeycomb' && S.split.kind === 'stretch' ? 'The touching has not gone, though. It has moved away from K, as tab 5 shows.' : S.split.kind === 'delta' ? 'At K the hops cancel, so the splitting equals the difference between the two sites.' : r.k.crystal === 'triangular' && r.k.at === 'Γ' ? 'In this model the first-order effects of the stretch cancel, so the splitting starts out very small and grows as the square of the stretch.' : 'For a small stretch, the splitting grows in proportion to it.'}`);
    },
    dirac() {
      const B = now(), m = B.m, D = S.dirac, e = m.E(m.c.points.K), gK = e[1] - e[0], Z = zone(B, 0), n = Z.points.length, at = C.little(m, m.c.points.K).filter(q => q.keep).map(q => q.o), c2 = m.ops.some(o => o.name.text === 'C₂'), g = D.guess, any = D.delta > 0 || D.stretch > 0, c3v = at.length === 6;
      stats([['Gap at K', gapText(gK < 1e-6 ? 0 : gK) + (gK < 1e-6 ? '' : ' eV'), c3v ? 'the pair E' : 'K no longer needs a pair'], ['Touching points', n, any ? (n ? 'in the zone, counting copies on its edge once' : 'none left') : 'K and K′, each at three corners'], ['Smallest gap', n ? '0' : gapText(Z.least.gap) + ' eV', n ? 'graphene stays gapless' : 'an insulator'], ['Moves that keep K', at.length, `${group(at)}`]]);
      const v = S.view.dirac; $('pic-title').textContent = v === 'cone' ? 'The two bands around K' : v === 'hops' ? 'The hop from A to B, neighbour by neighbour' : 'The crystal and its symmetry';
      const p = place(B, diracPos(B));
      setHTML($('pic-cap'), v === 'cone' ? 'Energy is up. The mark shows where K is. Undistorted, the bands meet there in a cone, the Dirac cone.' : v === 'hops' ? `Drawn for k ${p.node ? 'at ' + p.node : `between ${p.l.na} and ${p.l.nb}`}. Move k with the slider under the bands. At K the three arrows are a third of a turn apart.` : 'Gold and blue atoms are the two kinds. Solid gold lines are mirrors that are left, and dashed red ones are broken. The mark in the middle is C₂.');
      setHTML($('card-title'), 'Who protects the Dirac point?');
      setHTML($('card'), `<p>Does a small stretch open a gap in graphene?</p>${guess('dguess', g, [['y', 'Yes'], ['n', 'No']])}<p class="out">${g && D.stretch > 0 && D.delta === 0 ? verdict(g === 'n', n ? 'The gap at K opens, but the bands still touch nearby.' : 'A small stretch only moves the touching. This one is large.') : g ? 'Now stretch it, with A and B alike.' : ''}</p><table class="comp comp--wide"><thead><tr><th>Protector</th><th>Now</th><th>What it does</th></tr></thead><tbody><tr><th scope="row">Turns and mirrors at K</th><td>${c3v ? '<b class="yes">kept</b>' : `<b class="lost">${at.length === 3 ? 'mirrors broken' : 'broken'}</b>`}</td><td>Pin the touching to K</td></tr><tr><th scope="row">C₂ with time reversal</th><td>${c2 ? '<b class="yes">kept</b>' : '<b class="lost">broken</b>'}</td><td>Lets a touching move, but not vanish alone</td></tr></tbody></table>`);
      setHTML($('info'), !any ? '<b>Graphene.</b> The two states at K carry the label <b class="irr">E</b>, a label for two, so the bands must touch. The hops tell the same story: the three arrows from A to its neighbours cancel at K.' : D.delta > 0 ? `<b>Two different atoms, as in boron nitride.</b> No move may swap A and B now, so C₂ is gone. ${D.stretch > 0 ? 'With C₂ gone, no touching survives.' : `K keeps only its turns, the labels are ${lab('¹E')} and ${lab('²E')}, and the gap at K equals the difference, ${num(D.delta, 1)} eV.`}` : n ? `<b>K has lost its three-fold turns, and the pair at K has split. But the bands still touch.</b> The half-turn is left, so the touching has only moved. The dashed rings show where it started.` : '<b>A gap, although the half-turn is still there.</b> The two Dirac points have met and removed each other. In this model it takes a stretch of about 23% across a bond. Along a bond, no stretch up to the end of the slider does it.');
    }
  };
  const TITLES = { follow: ['The bands, and where k is', 'Blue bands are even under the mirror of their line, and pink ones are odd. Each line has its own mirror, so a band can change colour at a named point. Drag along the plot to move k.'], cross: ['Where the bands meet', 'Each ring is a place where two bands meet when s and p are not coupled. Click one to study it.'], break: ['One crossing, and the gap over the zone', 'The dashed bands are the undistorted crystal. On the map, dark means a small gap between the two bands, and red rings are places where they touch.'], split: ['The pair in the band plot', 'The ring marks the pair. Violet names are the labels at each point.'], dirac: ['Graphene\'s two bands, and the gap over the zone', 'On the map, dark means a small gap, and red rings are places where the bands touch.'] };

  // ---------- controls ----------
  const preset = (a, v, on, n, s) => `<button type="button" class="preset" data-${a}="${v}" aria-pressed="${on}"><strong>${n}</strong><span>${s}</span></button>`;
  function slider(id, label, min, max, step, v, text, hint = '') {
    let r = $('sl-' + id); if (!r) { r = document.createElement('div'); r.id = 'sl-' + id; r.className = 'ctrl'; r.innerHTML = typeset(`<div class="ctrl__row"><label for="in-${id}">${label}</label><output for="in-${id}"></output></div><input type="range" id="in-${id}" data-sl="${id}"><div class="ctrl__hint">${hint}</div>`); $('sliders').appendChild(r); }
    const i = r.querySelector('input'); i.min = min; i.max = max; i.step = step; if (Number(i.value) !== v) i.value = v; i.setAttribute('aria-valuetext', text); r.querySelector('output').textContent = text; r.querySelector('label').innerHTML = typeset(label); r.hidden = false;
  }
  function controls() {
    const cr = (list) => `<div class="label-caps">Crystal</div><div class="presets presets--two">${list.map(([id, n, s]) => preset('crystal', id, S[mode].crystal === id, n, s)).join('')}</div>`, SQ = ['square', 'Square', 's, p<sub>x</sub>, p<sub>y</sub> on each atom'], TR = ['triangular', 'Triangular', 's, p<sub>x</sub>, p<sub>y</sub> on each atom'], HC = ['honeycomb', 'Honeycomb', 'graphene, p<sub>z</sub> on A and B'];
    setHTML($('crystal'), mode === 'follow' ? cr([SQ, TR, HC]) : mode === 'split' ? `<div class="label-caps">Pair</div><div class="presets presets--two">${PAIRS.map(p => preset('pair', p.id, p.id === S.split.pair, p.name, p.sub)).join('')}</div>` : mode === 'dirac' ? `<div class="label-caps">Start from</div><div class="presets presets--two">${preset('dset', 'g', !S.dirac.delta && !S.dirac.stretch, 'Graphene', 'A and B alike')}${preset('dset', 'b', S.dirac.delta > 0 && !S.dirac.stretch, 'Two kinds', 'as boron nitride')}${preset('dset', 's', !S.dirac.delta && Math.abs(S.dirac.stretch - 0.1) < 1e-6, 'Stretched', 'by 10%')}${preset('dset', 'x', !S.dirac.delta && Math.abs(S.dirac.stretch - 0.26) < 1e-6 && S.dirac.dir === 0, 'Too far', 'by 26%')}</div>` : cr([SQ, TR]));
    all('#sliders > *').forEach(e => { e.hidden = true; });
    const dirs = (list, on) => `<div class="ctrl__name">Direction</div><div class="chips">${list.map(([v, n]) => `<button type="button" class="chip-btn" data-dir="${v}" aria-pressed="${on === v}">${n}</button>`).join('')}</div>`; let extra = '';
    if (mode === 'cross') { slider('Es', 'Energy of the s level', -4, 3, 0.1, S.cross.Es, num(S.cross.Es, 1), 'Moves the s band through the p bands. The rings are found again.'); slider('hop', 's–p hop', 0, 0.5, 0.01, S.cross.hop, num(S.cross.hop, 2), 'How strongly s on one atom couples to p on the next.'); }
    if (mode === 'break' || mode === 'split') {
      const q = S[mode], kinds = mode === 'split' && pair().crystal === 'honeycomb' ? [['delta', 'Two kinds of atom'], ['stretch', 'Stretch']] : [['stretch', 'Stretch'], ['polar', 'Polar shift']];
      extra = `<div class="ctrl"><div class="ctrl__name">Distortion</div><div class="seg" role="group" aria-label="Distortion">${kinds.map(([k, n]) => `<button type="button" data-kind="${k}" aria-pressed="${q.kind === k}">${n}</button>`).join('')}</div></div>${q.kind === 'delta' ? '' : `<div class="ctrl">${dirs(DIRS[crystal()], q.dir)}</div>`}`;
      slider('amt', q.kind === 'stretch' ? 'Stretch' : q.kind === 'polar' ? 'Polar shift' : 'Difference between A and B', 0, MAXV[q.kind], q.kind === 'delta' ? 0.1 : 0.01, q.amt, amtText(q.kind, q.amt));
      extra += `<div class="ctrl__hint">${q.kind === 'stretch' ? 'A stretch in the plane always keeps the half-turn, C₂.' : q.kind === 'polar' ? 'The surroundings of each atom slide one way, as in a ferroelectric. That breaks the half-turn, and lets s and p mix on one atom.' : 'As in boron nitride, where one site is boron and the other nitrogen.'}</div>`;
    }
    if (mode === 'dirac') { slider('delta', 'Difference between A and B', 0, 3, 0.1, S.dirac.delta, `${num(S.dirac.delta, 1)} eV`); slider('stretch', 'Stretch the sheet', 0, 0.3, 0.01, S.dirac.stretch, `${Math.round(S.dirac.stretch * 100)}%`); extra = `<div class="ctrl">${dirs(DIRS.honeycomb, S.dirac.dir)}</div>`; }
    setHTML($('extra'), extra); $('extra').hidden = !extra; $('ctl').hidden = mode === 'follow';
  }

  // ---------- drawing it all ----------
  function render() {
    all('.mode-intro').forEach(e => { e.hidden = e.dataset.for !== mode; }); all('.tab').forEach(t => { const on = t.dataset.mode === mode; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on) $('lab').setAttribute('aria-labelledby', t.id); });
    controls(); const [t, c] = TITLES[mode]; $('b-title').textContent = t; $('b-cap').textContent = c;
    legend(mode === 'dirac' || mode === 'follow' || mode === 'split' ? [[EVEN, '', 'A′, even'], [ODD, '', 'A″, odd']].concat(mode === 'follow' ? [[VIOLET, 'swatch--stem', 'label at a named point']] : [[SLATE, '', 'no mirror on this line']]) : [[EVEN, '', 'A′, even'], [ODD, '', 'A″, odd']].concat(mode === 'break' ? [[SLATE, '', 'no mirror on this line']] : [[CORAL, '', 'gap']]));
    const kbar = mode === 'follow' || mode === 'dirac'; $('kbar').hidden = !kbar; if (kbar) { const B = now(), v = Math.round(1000 * (mode === 'follow' ? S.follow.pos : diracPos(B))), p = place(B, v / 1000); $('kpos').value = v; $('kpos').setAttribute('aria-valuetext', p.node || `${name(p.l)}, ${Math.round(p.s * 100)}%`); }
    UI[mode](); const vs = MODEVIEWS[mode]; setHTML($('views'), vs.length > 1 ? `<span class="seg seg--inline" role="group" aria-label="Picture">${vs.map(v => `<button type="button" data-view="${v}" aria-pressed="${S.view[mode] === v}">${VIEWS[v][0]}</button>`).join('')}</span>` : mode === 'follow' && S.follow.op !== null ? '<button type="button" class="btn-quiet btn-small" id="undo">Back to the start</button>' : '');
    drawAll();
  }
  function drawAll() { drawBands(); drawZone(); const v = S.view[mode]; $('pic').className = v === 'cone' ? 'pic turn' : 'pic'; $('pic').setAttribute('aria-label', VIEWS[v][0]); VIEWS[v][1](); }
  function run(kind, ms, step, done) { cancelAnimationFrame(raf); if (still) { anim = null; step(1); if (done) done(); return render(); } const t0 = performance.now(); anim = { kind, t: 0 }; const f = t => { const s = Math.min(1, Math.max(0, (t - t0) / ms)), e = s < 0.5 ? 2 * s * s : 1 - 2 * (1 - s) * (1 - s); anim = { kind, t: e }; step(e); if (s < 1) { if (kind === 'op') drawState(); else render(); raf = requestAnimationFrame(f); } else { anim = null; if (done) done(); render(); } }; raf = requestAnimationFrame(f); }
  const stop = () => { cancelAnimationFrame(raf); anim = null; };
  const setHop = to => { const a = S.cross.hop; run('hop', 1400, e => { S.cross.hop = Math.round((a + (to - a) * e) * 1000) / 1000; }); };

  // ---------- events ----------
  const QS = {
    q1: () => { mode = 'follow'; S.follow = { crystal: 'square', pos: 0, lev: 1, op: null }; }, q2: () => { mode = 'follow'; S.follow = { crystal: 'honeycomb', pos: 0.2, lev: 0, op: null }; },
    q3: () => { mode = 'cross'; S.cross = fresh().cross; }, q4: () => { mode = 'cross'; S.cross = Object.assign(fresh().cross, { Es: 2.8 }); S.cross.pick = Math.max(0, meets().findIndex(q => !q.same)); },
    q5: () => { mode = 'break'; S.break = Object.assign(fresh().break, { dir: 45 }); }, q6: () => { mode = 'break'; S.break = Object.assign(fresh().break, { kind: 'polar' }); },
    q7: () => { mode = 'split'; S.split = Object.assign(fresh().split, { dir: 45 }); }, q8: () => { mode = 'dirac'; S.dirac = fresh().dirac; S.view.dirac = 'cone'; }, q9: () => { mode = 'dirac'; S.dirac = Object.assign(fresh().dirac, { stretch: 0.15 }); S.view.dirac = 'cone'; }
  };
  document.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.q) { stop(); QS[d.q](); render(); $('experiments').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); $('tab-' + mode).focus({ preventScroll: true }); return; }
    if (d.mode) { stop(); mode = d.mode; return render(); }
    if (!b.closest('#lab')) return;
    if (b.id === 'reset') { stop(); const f = fresh(); S[mode] = f[mode]; S.view[mode] = f.view[mode]; S.az = f.az; return render(); }
    if (b.id === 'hopgo') return setHop(S.cross.hop > 0.004 ? 0 : HOP);
    if (b.id === 'undo') { stop(); S.follow.op = null; return render(); }
    if (d.op !== undefined) { S.follow.op = Number(d.op); render(); return run('op', 900, () => {}); }
    stop();
    if (d.crystal) { S[mode].crystal = d.crystal; if (mode === 'follow') Object.assign(S.follow, { op: null, lev: d.crystal === 'honeycomb' ? 0 : 1 }); if (mode === 'cross') Object.assign(S.cross, { pick: 0, guess: {}, hop: 0 }); if (mode === 'break') Object.assign(S.break, { dir: DIRS[d.crystal][0][0], amt: 0, guess: null }); }
    else if (d.pair) { const was = pair().crystal; S.split.pair = d.pair; Object.assign(S.split, { amt: 0, guess: null }); if (pair().crystal !== was) Object.assign(S.split, { kind: pair().crystal === 'honeycomb' ? 'delta' : 'stretch', dir: 0 }); }
    else if (d.dset) Object.assign(S.dirac, { g: { delta: 0, stretch: 0 }, b: { delta: 1.5, stretch: 0 }, s: { delta: 0, stretch: 0.1 }, x: { delta: 0, stretch: 0.26, dir: 0 } }[d.dset]);
    else if (d.kind) { S[mode].kind = d.kind; S[mode].amt = 0; S[mode].guess = null; } else if (d.dir !== undefined) { S[mode].dir = Number(d.dir); if (mode !== 'dirac') { S[mode].amt = 0; S[mode].guess = null; } }
    else if (d.view) S.view[mode] = d.view; else if (d.pick !== undefined) S.cross.pick = Number(d.pick);
    else if (d.guess) { S.cross.guess[d.guess.slice(0, -1)] = d.guess.slice(-1); S.cross.pick = Number(d.guess.slice(0, -1)); } else if (d.bguess) S.break.guess = d.bguess; else if (d.sguess) S.split.guess = d.sguess; else if (d.dguess) S.dirac.guess = d.dguess; else return;
    render();
  });
  document.addEventListener('input', ev => {
    const t = ev.target; stop();
    if (t.id === 'kpos') { S[mode].pos = Number(t.value) / 1000; if (mode === 'follow') S.follow.op = null; return render(); }
    const v = Number(t.value); switch (t.dataset.sl) { case 'Es': S.cross.Es = v; Object.assign(S.cross, { guess: {}, pick: 0 }); break; case 'hop': S.cross.hop = v; break; case 'amt': S[mode].amt = v; break; case 'delta': S.dirac.delta = v; break; case 'stretch': S.dirac.stretch = v; break; default: return; } render();
  });
  all('.tab').forEach((t, i, a) => t.addEventListener('keydown', e => { const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: a.length - 1 }[e.key]; if (k === undefined) return; e.preventDefault(); const n = a[(k + a.length) % a.length]; stop(); mode = n.dataset.mode; render(); n.focus(); }));
  const drag = (c, f, ok) => { let on = false; const p = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }; c.addEventListener('pointerdown', e => { if (!ok()) return; on = true; c.setPointerCapture(e.pointerId); f(p(e), true); }); c.addEventListener('pointermove', e => { if (on) f(p(e), false); }); ['pointerup', 'pointercancel'].forEach(n => c.addEventListener(n, () => { on = false; })); };
  drag($('bands'), (q, first) => {
    const B = now(), X = Math.max(0, Math.min(1, (q[0] - plot.m.l) / (plot.w - plot.m.l - plot.m.r)));
    if (mode === 'cross') { if (!first) return; const near = meets().map((m, i) => { const r = follow(m, B), l = B.lines[m.i], p = P(l.x0 + r.s * l.L, r.E); return [Math.hypot(p[0] - q[0], p[1] - q[1]), i]; }).sort((a, b) => a[0] - b[0])[0]; if (near && near[0] < 45) { S.cross.pick = near[1]; render(); } return; }
    stop(); if (mode === 'dirac') S.dirac.pos = X; else { S.follow.pos = X; S.follow.op = null; if (first) { const e = B.m.E(place(B, X).u), d = e.map(v => Math.abs(plot.py(v) - q[1])); S.follow.lev = d.indexOf(Math.min(...d)); } } render();
  }, () => mode === 'follow' || mode === 'cross' || mode === 'dirac');
  let last = 0; drag($('pic'), (q, first) => { if (!first) { S.az += (q[0] - last) * 0.01; drawCone(); } last = q[0]; }, () => mode === 'dirac' && S.view.dirac === 'cone');
  if ('ResizeObserver' in window) { const ro = new ResizeObserver(() => { if (!anim) drawAll(); }); ['zone', 'pic'].forEach(i => ro.observe($(i).parentElement)); }
  render(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => drawAll());
  window.CRS_LAB = { state: () => S, mode: () => mode, meets, follow, now, splitInfo, broken };
})();
