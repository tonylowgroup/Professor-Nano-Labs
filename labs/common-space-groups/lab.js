/* Common space groups lab: page logic and 3D drawing. Symmetry in physics.js (window.CG) and the space groups lab's
   physics.js (window.SG); crystals in crystals.js (window.CG_DATA). */
(function () {
  'use strict';
  const G = window.SG, C = window.CG, D = window.CG_DATA, { add, sub, scl, dot, cross, norm, mv, mm, inv3, det3 } = G;
  const $ = id => document.getElementById(id), all = (s, r) => [...(r || document).querySelectorAll(s)];
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INK = '#14232c', GREY = '#5f7382', FAINT = '#dbe4e9', SLATE = '#4d6475', GOLD = '#c98a1e', ORANGE = '#b35900', BLUE = '#1f6fb4', GREEN = '#2e7d32', TEAL = '#0c8375', CORAL = '#cf4436', BRAND = '#557214', PURPLE = '#6a3fa8';
  const ELCOL = Object.assign({}, window.CG_COLORS, { Na: '#8e44ad', Cl: '#2e9d4f', Cs: '#1f8a8a', Si: '#7d8c96', C: '#4a4f55', Ga: '#c77d2e', As: '#7b3fa0', Ca: '#3b8fd1', F: '#79c043', Sr: '#2f9e8f', Ti: '#9aa3ab', O: '#d0342c', B: '#e58fa8', N: '#2f5fd0', Mo: '#5c8fa8', S: '#e2b714', Bi: '#a05c9e', Se: '#d9822b', P: '#e07b39', Cu: '#c4713b', Fe: '#a8562f', Mn: '#8a6bbf', Mg: '#5e9f3a', W: '#5c7fa8', Al: '#8fa3b0', Au: '#d9a521', Ba: '#2f9e8f', Pb: '#56636c', Zr: '#5fa3a8' });
  const rgbOf = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), unlike = (a, b) => norm(sub(rgbOf(a), rgbOf(b)));
  const SPARE = ['#2a4d7a', '#e2b714', '#2e9d4f', '#d977a8', '#8a6bbf', '#1f8a8a', '#c4713b'];
  // the colours of one crystal: each element keeps its usual one, unless an earlier element of the crystal already looks like it
  const paletteOf = c => memo('pal' + c.id, () => { const els = [...new Set(c.atoms.map(a => a.el))], m = {}; els.forEach(e => { let q = ELCOL[e] || GREY; const near = v => Math.min(999, ...Object.values(m).map(u => unlike(u, v)), ...els.filter(o => !(o in m) && o !== e).map(o => unlike(ELCOL[o] || GREY, v))); if (Object.values(m).some(u => unlike(u, q) < 62)) q = SPARE.slice().sort((a, b) => (near(b) > 95) - (near(a) > 95))[0]; m[e] = q; }); return m; });
  const FONT = (px, w = 600) => `${w} ${px}px Inter, system-ui, sans-serif`;
  // the colours of the classes of moves in the big tables, and of the teams in the subgroup picture
  const HUES = ['#5f7382', '#b35900', '#0c8375', '#1f6fb4', '#8a6bbf', '#c2689b', '#7d9a22', '#cf4436', '#2f9bb0', '#c98a1e', '#35548c', '#7c5a3c'];
  const TEAMS = ['#0c8375', '#3b7fc0', '#d977a8', '#d0533f', '#8a6bbf', '#8a9a2b', '#d9b52b', '#8b6a4f', '#5fb4c9', '#27506b', '#e0a78f', '#9aa7b0'];

  // ---------- state ----------
  const PRESETS = [['diamond', 'Silicon', 227], ['gaas', 'GaAs', 216], ['srtio3', 'Perovskite', 221], ['graphite', 'Graphite', 194]];
  const SPOT = [0.31, 0.12, 0.2];
  const fresh = () => ({ n: 227, cr: 'diamond', op: 1, draw: 'crystal', x: SPOT.slice(), dc: 'ferro', v: { ferro: { push: 8, stretch: 0, dir: '001' }, silicon: { diff: 0, stretch: 0, dir: '001' }, bain: { bain: 0, diff: 0 }, tilt: { turn: 0, stretch: 0, dir: 'opp' } }, bop: 1, cell: [1, 7], step: 0, pick: [0], k: [0, 1, 0], kop: 1, set: 'Common', bare: false });
  let S = fresh(), mode = 'ops', p = 0, raf = 0, show = 'one';
  const cache = new Map(), memo = (k, f) => { if (!cache.has(k)) { if (cache.size > 300) cache.clear(); cache.set(k, f()); } return cache.get(k); };

  // ---------- words ----------
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const UNI = { '1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾', '1/6': '⅙', '5/6': '⅚', '1/8': '⅛', '3/8': '⅜', '5/8': '⅝', '7/8': '⅞' };
  const num = x => { if (Math.abs(x) < 1e-6) return '0'; const s = x < 0 ? '−' : '', a = Math.abs(x), w = Math.floor(a + 1e-6), f = G.frac(a - w); return Math.abs(a - w) < 1e-6 ? s + w : UNI[f] ? s + (w || '') + UNI[f] : s + (/\//.test(f) ? (w ? a.toFixed(2) : f) : a.toFixed(2)); };
  const pt = v => `(${v.map(num).join(', ')})`;
  const PLAIN = { '₀': 0, '₁': 1, '₂': 2, '₃': 3, '₄': 4, '₅': 5, '₆': 6, '₇': 7, '₈': 8, '₉': 9, 'ᵥ': 'v', 'ₛ': 's', 'ₕ': 'h', 'ₔ': 'd', 'ᵢ': 'i' }, plain = t => t.replace(/./g, c => PLAIN[c]);
  const DOWN = /[₀-₉ᵥₛₕₔᵢ]+/g;
  const typeset = h => h.replace(/<[^>]*>|[₀-₉ᵥₛₕₔᵢ]+/g, m => (m[0] === '<' ? m : `<sub>${plain(m)}</sub>`));
  const sgHTML = n => G.group(n).html, sgText = n => G.group(n).text;
  // symbols inside a drawing: subscripts lowered, overbars drawn as lines
  function svgset(t) {
    let up = 0; const go = (to, h, small, bar) => { const d = to - up; up = to; return `<tspan${d ? ` dy="${d}"` : ''}${small ? ' font-size=".72em"' : ''}${bar ? ' text-decoration="overline"' : ''}>${h}</tspan>`; };
    return t.replace(/([₀-₉ᵥₛₕₔᵢ]+)|-(\d)|([^₀-₉ᵥₛₕₔᵢ-]+)/g, (m, a, b) => (a ? go(4, plain(a), true) : b ? go(0, b, false, true) : go(0, m)));
  }
  const menu = o => (o.name.text + (o.name.whereText ? ' ' + o.name.whereText : '')).replace('_d', 'd');
  const speak = t => t.replace(/-(\d)/g, ' $1-bar ').replace(DOWN, m => plain(m));
  const nm = o => o.name.html, full = o => `${o.name.html}${o.name.where ? ' ' + o.name.where : ''}`;
  const TURN = { 2: 'half-turn', 3: 'third of a turn', 4: 'quarter-turn', 6: 'sixth of a turn' };
  const screw = e => (e.screw ? `${Math.abs(+e.kind)}<sub>${e.screw}</sub> screw` : '');
  function short(o) {
    const e = o.el, w = o.name.where; if (e.kind === '1') return 'leave it alone'; if (e.kind === 't') return 'slide'; if (e.kind === '-1') return 'inversion';
    if (e.kind === 'm') return `${w} ${e.letter === 'm' ? 'mirror' : e.letter === 'g' || mode === 'break' ? 'glide' : e.letter + ' glide'}`;
    return `${w} ${e.det < 0 ? '' : e.screw ? screw(e) : 'axis'}`;
  }
  // is there any point that some move leaves alone?
  const merges = n => C.moves(n).some(o => o.el.kind !== '1' && !(o.el.tin && norm(o.el.tin) > 1e-6));
  const BOND = '#8496a1', RIM = '#a3b5bf';
  // a crystal's move that needs a slide, and the same move with the slide left out: no longer a symmetry
  const slidesToo = o => !!o && o.el.kind !== 't' && o.el.kind !== '1' && !!o.el.slide && norm(o.el.slide) > 1e-6;
  const without = o => Object.assign({}, o, { state: 'lost', bare: true, el: Object.assign({}, o.el, { slide: [0, 0, 0], tin: [0, 0, 0], screw: 0, letter: o.el.kind === 'm' ? 'm' : o.el.letter }) });
  const kindWord = e => (e.kind === '1' ? 'identity' : e.kind === 't' ? 'slide' : e.kind === '-1' ? 'inversion' : e.kind === 'm' ? (e.letter === 'm' ? 'mirror' : 'glide') : e.det < 0 ? 'turn-and-reflect' : e.screw ? 'screw' : 'turn');
  const degs = e => { const a = Math.round((e.det < 0 ? e.sang : e.ang) * 180 / Math.PI); return a; };
  function sentence(o) {
    const e = o.el, w = o.name.where;
    if (e.kind === '1') return 'Leave the crystal alone. Every group contains this move, called the identity.';
    if (e.kind === 't') return 'Slide the whole crystal, without turning it.';
    if (e.kind === '-1') return 'Send every atom straight through the marked point to the same distance on the other side.';
    if (e.kind === 'm') return e.letter === 'm' ? `Reflect the whole crystal in the marked plane, ${w}.` : `Reflect the whole crystal in the marked plane, ${w}, then slide it along that plane.`;
    const a = degs(e), t = Math.abs(a) === 180 ? 'by 180°' : `by ${Math.abs(a)}° ${a > 0 ? 'anticlockwise' : 'clockwise'}`;
    if (e.det < 0) return `Turn the whole crystal ${t} about the ${w} axis, then reflect it in the plane across that axis.`;
    return `Turn the whole crystal ${t} about the ${w} axis${e.screw ? ', then slide it along that axis' : ''}.`;
  }
  function setHTML(el, h) {
    if (el._h === h) return; el._h = h;
    const f = el.contains(document.activeElement) && document.activeElement !== el ? document.activeElement : null, key = f && Object.keys(f.dataset)[0], sel = key && `[data-${key}="${f.dataset[key]}"]`;
    el.innerHTML = el instanceof SVGElement ? h : typeset(h);
    if (sel) { const n = el.querySelector(sel); if (n) n.focus({ preventScroll: true }); }
  }
  const stats = items => setHTML($('stats'), items.map(([a, b, c]) => `<div class="stat"><div class="stat__label">${a}</div><div class="stat__value">${b}</div><div class="stat__sub">${c}</div></div>`).join(''));
  const legend = items => setHTML($('st-legend'), items.map(([c, k, l]) => `<li><span class="swatch ${k}" style="color:${c}"></span><span>${l}</span></li>`).join(''));

  // ---------- a small 3D renderer on a plain canvas ----------
  const VIEW = { crystal: [-0.5, 0.36], hex: [0.18, 0.3], k: [-1.15, 0.35] }, cv = $('stage'), view = { yaw: VIEW.crystal[0], pitch: VIEW.crystal[1] };
  function size(c) {
    const r = c.parentElement.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 3), w = Math.max(200, Math.round(r.width)), h = Math.max(160, Math.round(r.height));
    if (c._w !== w || c._h !== h || c._d !== d) { c.width = w * d; c.height = h * d; c.style.width = w + 'px'; c.style.height = h + 'px'; c._w = w; c._h = h; c._d = d; }
    const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return { x, w, h, d };
  }
  // the camera: P(point) gives [screen x, screen y, depth (larger is farther), pixels per unit]
  function camera(centre, w, h, sc, oy = 0) {
    const ca = Math.cos(view.yaw), sa = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
    const P = r => { const d = sub(r, centre), x1 = ca * d[0] - sa * d[1], y1 = sa * d[0] + ca * d[1]; return [w / 2 + x1 * sc, h / 2 + oy - (sp * y1 + cp * d[2]) * sc, cp * y1 - sp * d[2], sc]; };
    P.right = [ca, -sa, 0]; P.up = [sp * sa, sp * ca, cp]; P.into = [cp * sa, cp * ca, -sp]; P.sc = sc; return P;
  }
  function fit(centre, pts, w, h, pad) {
    const P = camera(centre, 0, 0, 1); let ex = 0, ey = 0; pts.forEach(q => { const s = P(q); ex = Math.max(ex, Math.abs(s[0])); ey = Math.max(ey, Math.abs(s[1])); });
    return Math.min((w / 2 - 22) / (ex + pad), (h / 2 - 20) / (ey + pad));
  }
  const sprites = new Map();
  const shade = (hex, a) => { const v = parseInt(hex.slice(1), 16), t = a > 0 ? 255 : 0, f = Math.abs(a); return '#' + [v >> 16, (v >> 8) & 255, v & 255].map(c => Math.round(c + (t - c) * f).toString(16).padStart(2, '0')).join(''); };
  const alpha = (hex, a) => { const v = parseInt(hex.slice(1), 16); return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${a})`; };
  function sprite(col, ring, r, d) {
    const rr = Math.round(r * 2) / 2, key = `${col}|${ring}|${rr}|${d}`; let s = sprites.get(key); if (s) return s;
    const m = rr + 3, c = document.createElement('canvas'); c.width = c.height = Math.ceil(2 * m * d); const x = c.getContext('2d'); x.scale(d, d);
    const g = x.createRadialGradient(m - rr * 0.35, m - rr * 0.35, rr * 0.1, m, m, rr); g.addColorStop(0, shade(col, 0.7)); g.addColorStop(0.4, col); g.addColorStop(1, shade(col, -0.4));
    x.fillStyle = g; x.beginPath(); x.arc(m, m, rr, 0, 7); x.fill(); if (ring) { x.strokeStyle = ring; x.lineWidth = 2.5; x.stroke(); }
    if (sprites.size > 900) sprites.clear(); s = { c, m: c.width / d / 2 }; sprites.set(key, s); return s;
  }
  // items: ball { p, r, col, ring, a }, seg { a, b, col, w, dash, al }, poly { pts, fill, line, w, dash }, text { p, text, col }
  function paint(x, items, P, d) {
    items.forEach(i => { i.z = (i.p ? P(i.p)[2] : i.q ? P(scl(add(i.q, i.r2), 0.5))[2] : i.pts.reduce((s, q) => s + P(q)[2], 0) / i.pts.length) + (i.bias || 0) + (i.text ? -1e6 : 0); });
    items.sort((a, b) => b.z - a.z);
    for (const i of items) {
      x.globalAlpha = i.al === undefined ? 1 : i.al;
      if (i.text) { const q = P(i.p); x.font = FONT(i.size || 14, 700); x.textAlign = 'center'; x.textBaseline = 'middle'; const X = Math.max(12, Math.min(P.w - 12, q[0] + (i.dx || 0))), Y = Math.max(10, Math.min(P.h - 10, q[1] + (i.dy || 0))); x.lineWidth = 4; x.strokeStyle = 'rgba(255,255,255,.92)'; x.strokeText(i.text, X, Y); x.fillStyle = i.col || INK; x.fillText(i.text, X, Y); }
      else if (i.p) {
        const q = P(i.p), r = Math.max(2, i.px || i.r * q[3]);
        if (i.flat) { x.beginPath(); x.arc(q[0], q[1], r, 0, 7); if (i.col) { x.fillStyle = i.col; x.fill(); } if (i.ring) { x.strokeStyle = i.ring; x.lineWidth = i.w || 2.5; x.stroke(); } }
        else { const s = sprite(i.col, i.ring || '', r, d); x.drawImage(s.c, q[0] - s.m, q[1] - s.m, 2 * s.m, 2 * s.m); }
        if (i.dot) { x.beginPath(); x.arc(q[0], q[1], r * 0.36, 0, 7); x.fillStyle = i.dot; x.fill(); }
      } else if (i.q) { const a = P(i.q), b = P(i.r2); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.strokeStyle = i.col; x.lineWidth = i.w || 1.5; x.setLineDash(i.dash || []); x.lineCap = i.dash ? 'butt' : 'round'; x.stroke(); x.setLineDash([]); }
      else { x.beginPath(); i.pts.forEach((v, k) => { const q = P(v); x[k ? 'lineTo' : 'moveTo'](q[0], q[1]); }); x.closePath(); if (i.fill) { x.fillStyle = i.fill; x.fill(); } if (i.line) { x.strokeStyle = i.line; x.lineWidth = i.w || 1.5; x.setLineDash(i.dash || []); x.lineJoin = 'round'; x.stroke(); x.setLineDash([]); } }
    }
    x.globalAlpha = 1;
  }
  const seg = (q, r2, col, w, more) => Object.assign({ q, r2, col, w }, more), cut = (a, b, n, col, w, more) => Array.from({ length: n }, (_, i) => seg(add(a, scl(sub(b, a), i / n)), add(a, scl(sub(b, a), (i + 1) / n)), col, w, more));
  function arrow3(P, a, b, col, w = 3, more) { const d = sub(b, a), L = norm(d); if (L < 1e-6) return []; const u = scl(d, 1 / L); let s = cross(u, P.into); s = norm(s) > 1e-3 ? scl(s, 1 / norm(s)) : P.right; const h = Math.min(11 / P.sc, 0.45 * L), k = sub(b, scl(u, h)); return [seg(a, k, col, w, more), Object.assign({ pts: [b, add(k, scl(s, h * 0.55)), sub(k, scl(s, h * 0.55))], fill: col, bias: -0.02 }, more)]; }
  const CORN = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 0, 1], [0, 1, 1], [1, 1, 1]], EDGE = [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5], [2, 4], [2, 6], [3, 5], [3, 6], [4, 7], [5, 7], [6, 7]];
  // the corners and the middle of a block of N cells that starts at the point `at`
  const ZERO = [0, 0, 0], box = (N, at = ZERO) => CORN.map(c => c.map((x, i) => at[i] + x * N[i])), middle = s => s.N.map((v, i) => (s.at || ZERO)[i] + v / 2);
  // crystals whose block starts at an atom, not at the origin of the group, so that it looks as it does in books
  const START = { diamond: [1 / 8, 1 / 8, 1 / 8], anatase: [0, -1 / 4, 1 / 8], graphite: [0, 0, 1 / 4], hbn: [0, 0, 1 / 4], mg: [1 / 3, -1 / 3, 1 / 4], g183: [0, 0, 0.019] };

  // ---------- what the stage shows ----------
  // a block of the crystal: whole cells side by side when the cell is long and thin, with the atoms on its faces drawn on every face
  const crystalOf = () => D.crystal(S.cr);
  function block() {
    if (mode === 'break') return broken().scene;
    const c = crystalOf(), g = G.group(S.n);
    if (S.draw !== 'crystal' && mode === 'ops') return memo(['one', S.n, S.x.map(v => v.toFixed(5)), S.draw].join(), oneAtom);
    return memo('cr' + S.cr, () => {
      const Mr = G.cellMatrix(...c.cell), long = Math.max(...c.cell.slice(0, 3)), N = c.cell.slice(0, 3).map(e => Math.max(1, Math.min(3, Math.round(long / e / 1.7)))), colour = paletteOf(c), base = G.expand(g, c.atoms).map(a => Object.assign(a, { col: colour[a.el] }));
      if (c.cell[5] === 120 && N[0] === 1 && base.length <= 6 || c.id === 'fese' || c.id === 'g2') N[0] = N[1] = 2;
      while (N[0] > 1 && N[0] * N[1] * base.length > 50) { N[0]--; N[1] = Math.min(N[1], N[0]); }
      while (N[0] * N[1] * N[2] > 1 && N[0] * N[1] * N[2] * base.length > 100) N[N.indexOf(Math.max(...N))]--;
      const top = Math.max(...[0, 1, 2].map(i => N[i] * c.cell[i])), M = Mr.map(r => r.map(v => v / top));
      const from = START[c.id] || ZERO, small = ['O', 'F', 'N', 'B', 'C', 'H'], own = c.pairs;   // own: this crystal says which elements to join, and up to what distance
      const s = tile(base.map(a => ({ f: a.f, kind: a.el, col: a.col })), N, from), cutD = own ? 1 / top : c.bond / top, near = (a, b) => own.get([a.kind, b.kind].sort().join('-')) || 0; let dmin = 9;
      s.bonds = joins(s.atoms, M, cutD, own ? near : (a, b) => base.length < 3 || a.kind !== b.kind || a.kind === c.like || new Set(base.map(q => q.el)).size === 1); s.bonds.forEach(b => { if (s.atoms[b.i].kind !== 'H' && s.atoms[b.j].kind !== 'H') dmin = Math.min(dmin, b.d); });
      if (!s.bonds.length) joins(s.atoms, M, 1, () => true).forEach(b => { dmin = Math.min(dmin, b.d); });
      const r = Math.min(0.42 * dmin, Math.max(0.014, 0.25 * Math.min(dmin, 0.42))); s.atoms.forEach(a => { a.r = r * (a.kind === 'H' ? 0.6 : small.includes(a.kind) ? 0.8 : 1); });
      return Object.assign(s, { M, N, at: from, cv: g.cv, base, g });
    });
  }
  function tile(base, N, at = ZERO) {
    const atoms = []; base.forEach((a, id) => { const o = [0, 1, 2].map(i => { const l = []; for (let k = -2; k <= N[i] + 1; k++) { const v = a.f[i] + k; if (v > at[i] - 1e-6 && v < at[i] + N[i] + 1e-6) l.push(v); } return l; }); o[0].forEach(x => o[1].forEach(y => o[2].forEach(z => atoms.push(Object.assign({}, a, { f: [x, y, z], id }))))); });
    return { atoms };
  }
  // ok(a, b): 0 to leave a pair of atoms apart, or what to multiply the greatest distance by
  function joins(atoms, M, max, ok) { const R = atoms.map(a => mv(M, a.f)), out = []; for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const f = +ok(atoms[i], atoms[j]); if (!f) continue; const d = norm(sub(R[i], R[j])); if (d < max * f && d > 1e-4) out.push({ i, j, d }); } return out; }
  // the cell of the group, one atom, and every copy of it
  const cellFor = () => { const c = crystalOf(), Mr = G.cellMatrix(...c.cell), a = c.cell[0], b = c.cell[1], cc = c.cell[2], k = Math.min(1.6 * Math.max(a, b), Math.max(cc, 0.6 * Math.max(a, b))) / cc, M = Mr.map(r => [r[0], r[1], r[2] * k]), top = Math.max(...[0, 1, 2].map(i => Math.hypot(M[0][i], M[1][i], M[2][i]))); return M.map(r => r.map(v => v / top)); };
  function oneAtom() {
    const g = G.group(S.n), M = cellFor(), orb = []; let gap = 9;
    g.all.forEach(o => { const f = C.mod1(add(mv(o.W, S.x), o.w)), q = orb.find(a => C.isInt(sub(a.f, f), 1e-4)); if (q) q.ops.push(o); else orb.push({ f, ops: [o], kind: 'A', col: SLATE }); });
    orb.slice(0, 1).forEach(a => { orb.forEach(b => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const d = norm(mv(M, add(sub(b.f, a.f), [i, j, k]))); if (d > 1e-5) gap = Math.min(gap, d); } }); });
    const s = tile(orb, [1, 1, 1]), r = Math.max(0.022, Math.min(0.07, 0.42 * gap)); s.atoms.forEach(a => { a.r = r; });
    s.bonds = orb.length <= 8 ? joins(s.atoms, M, gap * 1.01, () => true) : [];
    return Object.assign(s, { M, N: [1, 1, 1], cv: g.cv, base: orb, g, orb, gap });
  }
  // the moves of the group, drawn in the crystal on show, each by its copy nearest the middle of the block
  const listFor = b => C.moves(S.n, b.M, middle(b));
  // the crystal of the breaking tab: its own symmetry, and what became of each move of the undistorted one
  const distort = () => D.DISTORT.find(c => c.id === S.dc);
  const rest0 = v => Object.fromEntries(Object.keys(v).map(k => [k, k === 'dir' ? v.dir : 0]));
  function broken(id = S.dc, v = S.v[id]) {
    const c = D.DISTORT.find(q => q.id === id);
    return memo('br' + id + JSON.stringify(v), () => {
      const b0 = c.build(rest0(v)), b = c.build(v), d0 = memo('d0' + id, () => C.detect(b0.M, b0.atoms)), d = C.detect(b.M, b.atoms), mid = [0.5, 0.5, 0.5], by = new Map(d.ops.map(o => [C.wkey(o.W), o])), old = new Set();
      const kid = o => { const op = C.simplest(o, d.cv, b.M, mid); return { op, el: C.rigid(op, d.cv, b.M) }; };
      const list = d0.ops.map(o => {
        const op = C.simplest(o, d0.cv, b0.M, mid), el = C.rigid(op, d0.cv, b0.M), name = C.opName(el, 'cubic', 'm-3m'), q = by.get(C.wkey(o.W)); old.add(C.wkey(o.W));
        if (q) { const k = kid(q); return Object.assign(k, { name, was: el, state: norm(k.el.tin || [0, 0, 0]) > norm(el.tin || [0, 0, 0]) + 1e-6 ? 'changed' : 'kept' }); }
        return { op, name, was: el, state: 'lost', el: Object.assign({}, el, { c: mv(b.M, el.x0), slide: mv(b.M, el.tin || [0, 0, 0]) }) };
      });
      // moves that only the distorted crystal has: named by the axes of the new cubic cell, turned by 45 degrees about c
      const Q = [[1, -1, 0], [1, 1, 0], [0, 0, 1]], Qi = inv3(Q);
      d.ops.forEach(o => { if (old.has(C.wkey(o.W))) return; const k = kid(o), n = C.rigid({ W: mm(mm(Qi, o.W), Q), w: [0, 0, 0] }, [[0, 0, 0]], mm(b.M, Q)); list.push(Object.assign(k, { name: C.opName(n, 'cubic', 'm-3m'), was: k.el, state: 'new' })); });
      const grew = Math.round(d.vol / d0.vol * 100) / 100, lat = (d.cv.length < d0.cv.length);
      if (lat) { const w = d0.cv.find(t => !C.inLat(t, d.cv)); if (w) { const el = { kind: 't', slide: mv(b.M, w), tin: w, det: 1 }; list.push({ op: { W: C.E3, w }, el, name: { html: `{E|${pt(w).replace(/ /g, '')}}`, text: 'slide', where: '', rank: 999 }, was: el, state: 'lost' }); } }
      const base = o => o.name.html.replace(/<sup>.*?<\/sup>/, ''), order = { new: 0, kept: 1, changed: 2, lost: 3 }; list.sort((a, q) => order[a.state] - order[q.state] || a.name.rank - q.name.rank || (base(a) < base(q) ? -1 : base(a) > base(q) ? 1 : 0) || (a.name.whereText < q.name.whereText ? -1 : a.name.whereText > q.name.whereText ? 1 : 0) || (a.name.html < q.name.html ? -1 : 1));
      const s = tile(b.atoms, [1, 1, 1]); s.bonds = b.bond ? joins(s.atoms, b.M, b.bond, (x, y) => (b.pair ? b.pair.includes(x.kind) && b.pair.includes(y.kind) && x.kind !== y.kind : true)) : [];
      return { list, sg: d.sg, grew, d, d0, from: d0.sg, scene: Object.assign(s, { M: b.M, N: [1, 1, 1], cv: d.cv, base: b.atoms, polys: b.polys }) };
    });
  }
  function moveList() { return mode === 'break' ? broken().list : listFor(block()); }
  const slides = () => { const g = G.group(S.n), b = block(); return g.cv.slice(1).concat([[1, 0, 0], [0, 1, 0], [0, 0, 1]]).map(w => ({ op: { W: C.E3, w }, el: { kind: 't', slide: mv(b.M, w), tin: w, det: 1 }, name: { html: 'E', where: '', whereText: '', text: 'E' }, slide: true })); };
  function current() {
    if (mode === 'break') { const l = broken().list; return l[Math.min(S.bop, l.length - 1)]; }
    if (mode === 'mult') { const l = moveList(), [i, j] = S.cell; return S.step ? { op: l[i].op, el: Object.assign({}, l[i].el, { pre: l[j].el }), name: l[i].name } : l[j]; }
    const l = moveList().concat(slides()), o = l[Math.min(S.op, l.length - 1)]; return S.bare && S.draw === 'crystal' && slidesToo(o) ? without(o) : o;
  }

  // ---------- drawing the stage ----------
  let hits = [], P0 = null;
  // the part of a plane inside the block
  function clipPlane(n, d, V) {
    const pts = []; EDGE.forEach(([i, j]) => { const a = V[i], b = V[j], fa = dot(n, a) - d, fb = dot(n, b) - d; if (Math.abs(fa) < 1e-7) pts.push(a); if (Math.abs(fb) < 1e-7) pts.push(b); if (fa * fb < -1e-12) pts.push(add(a, scl(sub(b, a), fa / (fa - fb)))); });
    return pts.filter((q, i) => pts.findIndex(r => norm(sub(q, r)) < 1e-5) === i);
  }
  function ring3(pts, nu) { const c = scl(pts.reduce(add, [0, 0, 0]), 1 / pts.length); let a = sub(pts[0], c); a = scl(a, 1 / norm(a)); const b = cross(nu, a); return pts.slice().sort((q, r) => Math.atan2(dot(sub(q, c), b), dot(sub(q, c), a)) - Math.atan2(dot(sub(r, c), b), dot(sub(r, c), a))); }
  const elCol = e => (e.kind === 'm' ? (e.letter === 'm' ? BLUE : GREEN) : ORANGE);
  function element(e, s, col, faint) {   // the axis, plane or centre of a move
    if (e.kind === '1' || e.kind === 't') return [];
    const mid = mv(s.M, middle(s)), size_ = 0.62 * Math.max(...box(s.N, s.at).map(c => norm(sub(mv(s.M, c), mid)))), al = faint ? 0.5 : 1, out = [];
    if (e.kind === 'm') {
      let q = clipPlane(e.n, dot(e.n, e.x0), box(s.N, s.at)).map(f => mv(s.M, f)).map(f => sub(f, scl(e.nu, dot(sub(f, e.c), e.nu))));
      if (q.length < 3) { const c = sub(mid, scl(e.nu, dot(sub(mid, e.c), e.nu))); let a = cross(e.nu, Math.abs(e.nu[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]); a = scl(a, size_ / norm(a)); const b = cross(e.nu, a); q = [add(c, add(a, b)), add(c, sub(a, b)), sub(c, add(a, b)), sub(c, sub(a, b))]; }
      const c = scl(q.reduce(add, [0, 0, 0]), 1 / q.length); q = ring3(q.map(r => add(c, scl(sub(r, c), 1.06))), e.nu);
      // cut into a fan, so that atoms in front of the plane and behind it are drawn in the right order
      q.forEach((a, i) => { const b = q[(i + 1) % q.length]; out.push({ pts: [c, a, b], fill: alpha(col, faint ? 0.07 : 0.15) }); out.push(seg(a, b, col, faint ? 1.2 : 2.4, { al, dash: e.letter === 'm' ? null : [8, 5] })); });
      return out;
    }
    if (e.axis) { const c = add(e.c, scl(e.axis, dot(sub(mid, e.c), e.axis))), L = size_ * 1.5; out.push(...cut(sub(c, scl(e.axis, L)), add(c, scl(e.axis, L)), 14, col, faint ? 1.8 : 3.4, { al, dash: e.screw ? [7, 4] : null })); }
    if (e.kind === '-1' || e.det < 0) out.push({ p: e.c, px: faint ? 4 : 6, flat: true, col: '#fff', ring: col, w: 3, bias: -0.3, al });
    return out;
  }
  // a small handed object for the drag view: a hub with three unequal arms
  const ARMS = [[1, 0, 0], [0, 0.72, 0], [0, 0, 0.5]], ACOL = ['#c2372f', '#2e7d32', '#1f6fb4'];
  function drawStage() {
    const z = size(cv), { x, w, h, d } = z, s = block(), M = s.M, cur = current(), el = cur.el, going = (p > 0.001 && el.kind !== '1') || !!el.pre, mid = mv(M, middle(s)), from = s.at || ZERO, items = [], at = r => C.moved(el, r, p);
    const corners = box(s.N, from).map(c => mv(M, c)), endp = r => C.moved(el, r, 1), WAY = [0.15, 0.3, 0.45, 0.75, 1];
    // room for the moved block: made gradually at the start of a move, and kept fixed while two moves are played
    const l2 = mode === 'mult' ? moveList() : null, reach = l2 ? corners.flatMap(r => { const a = C.moved(l2[S.cell[1]].el, r, 1); return WAY.flatMap(u => [C.moved(l2[S.cell[1]].el, r, u), C.moved(l2[S.cell[0]].el, a, u)]); }) : corners.flatMap(r => WAY.map(u => C.moved(el, r, u))), pad = Math.max(0.05, ...s.atoms.map(a => a.r)), wide = corners.concat(reach), eye = camera(mid, 0, 0, 1), seen_ = wide.map(eye), span = i => { const l = seen_.map(q => q[i]); return (Math.min(...l) + Math.max(...l)) / 2; }, mid1 = add(mid, add(scl(eye.right, span(0)), scl(eye.up, -span(1)))), s0 = fit(mid, corners, w, h, pad), s1 = fit(mid1, wide, w, h, pad), u = l2 ? 1 : Math.min(1, 4 * p), ease = u * u * (3 - 2 * u), sc = s0 + (s1 - s0) * ease, P = camera(add(mid, scl(sub(mid1, mid), ease)), w, h, sc); P.w = w; P.h = h; P0 = P;
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    const frame = (N, f, col, lw, more, n = 4) => { const V = box(N, from).map(c => f(mv(M, c))); EDGE.forEach(([i, j]) => items.push(...cut(V[i], V[j], n, col, lw, more))); };
    if (Math.max(...s.N) > 1) frame(s.N, r => r, '#cfdae0', 1);
    frame([1, 1, 1], r => r, RIM, 1.4);
    // in a crowded block the far atoms are paler, so that the near ones stand out
    const far = corners.map(c => P(c)[2]), z0 = Math.min(...far), z1 = Math.max(...far), haze = s.atoms.length > 60 ? (col, r) => shade(col, 0.6 * Math.round(6 * Math.max(0, Math.min(1, (P(r)[2] - z0) / (z1 - z0)))) / 6) : col => col;
    const lost = cur.state === 'lost', fade = going ? 0.2 : 1, flags = mode === 'ops' && S.draw === 'flags';
    const body = (f, al, ringed) => {
      s.atoms.forEach((a, i) => {
        const r = f(mv(M, a.f)); if (flags) return arms(a, f, al);
        items.push({ p: r, r: a.r, col: haze(a.col, r), al, dot: S.draw === 'atom' && mode === 'ops' && a.ops.length === 1 && det3(a.ops[0].W) < 0 ? '#fff' : null });
      });
      s.bonds.forEach(b => { const a = s.atoms[b.i], c = s.atoms[b.j], q = mv(M, a.f), v = sub(mv(M, c.f), q), L = norm(v); items.push(seg(f(add(q, scl(v, 0.9 * a.r / L))), f(add(q, scl(v, 1 - 0.9 * c.r / L))), haze(BOND, f(q)), 3.6, { al }));  });
      (s.polys || []).forEach(t => items.push({ pts: t.map(q => f(mv(M, q))), fill: 'rgba(217,147,43,.13)', line: 'rgba(160,100,20,.42)', w: 1, al }));
    };
    const arms = (a, f, al) => a.ops.forEach(o => { const W = mm(mm(M, o.W), inv3(M)), r0 = mv(M, a.f), L = Math.max(0.035, Math.min(0.11, 0.55 * s.gap)), z = Math.max(0.5, Math.min(1, L / 0.075)), flip = det3(o.W) < 0; ARMS.forEach((v, k) => { const e = f(add(r0, scl(mv(W, v), L))); items.push(seg(f(r0), e, '#5b6b75', 2, { al })); items.push({ p: e, r: (0.017 - 0.002 * k) * z, col: ACOL[k], al }); }); items.push({ p: f(r0), r: 0.021 * z, col: flip ? GOLD : SLATE, al }); });
    body(r => r, fade);
    if (going) {
      // copies of the crystal's own atoms just outside the block, where the moved ones land
      if (!lost) s.atoms.forEach(a => { const r = mv(M, a.f), e = mv(inv3(M), endp(r)); if (e.some((v, i) => v < from[i] - 1e-4 || v > from[i] + s.N[i] + 1e-4)) items.push({ p: endp(r), r: a.r, col: a.col, al: 0.16 }); });
      body(at, 1);
      frame(s.N, at, BRAND, 2, { dash: [6, 4] });
    }
    // the chosen move's own element, and the others of its class
    if (show === 'class' && mode !== 'mult' && !cur.slide) { const l = moveList(), fam = q => q.name.html.replace(/<sup>.*?<\/sup>/, ''); l.forEach(q => { if (q !== cur && fam(q) === fam(cur) && (mode !== 'break' || q.state !== 'lost')) items.push(...element(q.el, s, elCol(q.el), true)); }); }
    if (show !== 'none' || mode === 'mult') items.push(...element(el, s, lost ? CORAL : elCol(el)));
    if (el.slide && norm(el.slide) > 1e-6 && el.kind !== '1') { const c = el.kind === 't' ? [0, 0, 0] : el.kind === 'm' ? sub(mid, scl(el.nu, dot(sub(mid, el.c), el.nu))) : add(el.c, scl(el.axis, dot(sub(mid, el.c), el.axis))), a = el.kind === 't' ? c : sub(c, scl(el.slide, 0.5)); items.push(...arrow3(P, a, add(a, el.slide), lost ? CORAL : INK, 4, { bias: -0.5 })); }
    // a flag on the block, so that a move leaves a trace even when the crystal looks the same
    const F = [[1, 0, 0.5], [1, 0, 0.94], [0.62, 0, 0.72]].map(c => mv(M, c.map((v, i) => from[i] + v * s.N[i]))), flip = q => { const R = q.pre ? det3(q.pre.R || C.E3) : 1; return R * ((q.det < 0 && p > 0.5) ? -1 : 1) < 0; };
    const flag = (f, col, al) => { items.push(Object.assign({ pts: F.map(f), fill: alpha(col, al * 0.85), line: col, w: 1.5, bias: -0.01, al })); };
    if (going || mode === 'mult') { if (going) { flag(r => r, SLATE, 0.35); flag(at, flip(el) ? GOLD : ORANGE, 1); } else flag(r => r, ORANGE, 1); }
    // atoms of a broken move that land on nothing
    let miss = 0, seen = 0;
    if (lost && p > 0.999) { const Mi = inv3(M), done = new Set(); s.atoms.forEach(a => { const r = endp(mv(M, a.f)), f = mv(Mi, r), hit = s.base.some(b => b.kind === a.kind && C.isInt(sub(f, b.f), 2e-3)); if (!hit) items.push({ p: r, px: a.r * sc + 5, flat: true, ring: CORAL, w: 3, bias: -0.6 }); if (!done.has(a.id)) { done.add(a.id); seen++; if (!hit) miss++; } }); }
    // labels of the cell axes
    [['a', [1, 0, 0]], ['b', [0, 1, 0]], ['c', [0, 0, 1]]].forEach(([t, f]) => { const o = P(mv(M, from)), q = P(mv(M, add(from, f))), c = P(mid), h = [(o[0] + q[0]) / 2 - c[0], (o[1] + q[1]) / 2 - c[1]], L = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, v = [(q[1] - o[1]) / L, -(q[0] - o[0]) / L], side = v[0] * h[0] + v[1] * h[1] < 0 ? -1 : 1, far = 12 + 0.6 * pad * sc; items.push({ p: mv(M, add(from, scl(f, 0.5))), text: t, col: BRAND, size: 15, dx: v[0] * side * far, dy: v[1] * side * far }); });
    if (mode === 'ops' && S.draw !== 'crystal' && !going) { const a = s.atoms.find(q => C.isInt(sub(q.f, S.x), 1e-4)); if (a) items.push({ p: mv(M, a.f), px: a.r * sc + 5, flat: true, ring: BRAND, w: 2.5, bias: -0.4 }); }
    paint(x, items, P, d);
    if (!going || p > 0.999) hits = s.atoms.map(a => ({ a, q: P(mv(M, a.f)) }));
    // the steps, in words
    const e2 = el, two = C.twoStep(e2);
    if (going && p < 1 && (two || mode === 'mult')) { const t1 = e2.kind === 'm' ? 'reflect' : `turn ${Math.abs(degs(e2))}°`, t2 = e2.det < 0 && e2.axis ? 'reflect across the axis' : 'slide'; x.font = FONT(14, 700); x.textAlign = 'left'; x.textBaseline = 'top'; const l = two ? (p < 0.6 ? `1. ${t1}` : `2. ${t2}`) : kindWord(e2); x.lineWidth = 4; x.strokeStyle = '#fff'; const tx = (mode === 'mult' ? `${S.step ? 'Second' : 'First'} move: ` : '') + l; x.strokeText(tx, 12, 10); x.fillStyle = INK; x.fillText(tx, 12, 10); }
    return { miss, seen };
  }

  // ---------- tab 1, second picture: the crystal seen along the move's own axis, or edge-on to its plane ----------
  function along() {
    const s = block(), el = current().el.pre ? null : current().el, M = s.M; let d, up, c = mv(M, middle(s)), what;
    const unit = v => scl(v, 1 / norm(v)), L = v => mv(M, v);
    if (el && el.axis) { d = scl(el.axis, -1); c = add(el.c, scl(el.axis, dot(sub(c, el.c), el.axis))); what = 'axis'; }
    else if (el && el.kind === 'm') {
      const inp = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const v = [i, j, k]; if ((i || j || k) && dot(el.n, v) === 0) inp.push(L(v)); }
      const sl = norm(el.slide) > 1e-6 ? unit(el.slide) : null; inp.sort((a, b) => (sl ? Math.abs(dot(unit(a), sl)) - Math.abs(dot(unit(b), sl)) : 0) || norm(a) - norm(b)); d = sl ? unit(cross(el.nu, sl)) : unit(inp[0]); c = sub(c, scl(el.nu, dot(sub(c, el.c), el.nu))); up = unit(cross(d, el.nu)); if (up[2] < -1e-6) { up = scl(up, -1); } what = 'plane';
    } else { d = scl(unit(L([0, 0, 1])), -1); if (el && el.kind === '-1') c = el.c; what = 'point'; }
    if (!up) { const t = [L([0, 0, 1]), L([0, 1, 0])].find(v => norm(cross(unit(v), d)) > 0.3); up = unit(sub(t, scl(d, dot(t, d)))); if (what !== 'plane' && Math.abs(d[2]) > 0.95) { const a = L([1, 0, 0]), r = unit(sub(a, scl(d, dot(a, d)))); up = cross(d, r).map(v => -v); } }
    return { d, up, right: unit(cross(d, up)), c, el, what, s };
  }
  function drawAlong() {
    const { x, w, h, d: dpr } = size($('second')), A = along(), { s, el } = A, M = s.M, Mi = inv3(M), vol = Math.abs(det3(M)), half = 1.25 * Math.cbrt(vol) * (s.base.length < 3 ? 1.5 : s.base.length > 20 ? 0.85 : 1.1), sc = Math.min(w, h) / 2 / half, hw = w / 2 / sc, hh = h / 2 / sc;
    // one repeat of the crystal along the line of sight
    let per = null; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) s.cv.forEach(c => { const v = mv(M, add(c, [i, j, k])), q = dot(v, A.d); if (q > 1e-6 && norm(sub(v, scl(A.d, q))) < 1e-4 && (!per || q < per)) per = q; }); per = Math.min(per || 0.6, 1.8);
    const R = Math.hypot(hw, hh, per) + 0.1, reach = [0, 1, 2].map(i => Math.ceil(norm(Mi[i]) * R) + 1), cc = mv(Mi, A.c).map(Math.floor), rBall = Math.min(0.16, Math.max(...s.atoms.map(a => a.r)));
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    const rr = new Map(s.atoms.map(a => [a.id, a.r]));
    // which atoms are in sight does not change while the move is played
    const list = memo(['al', S.n, S.cr, S.draw, S.draw === 'crystal' ? '' : S.x, S.op, S.bare, w, h].join(), () => {
      const l = [], ex = norm(M.map(r => r[0])), ey = norm(M.map(r => r[1])), ez = norm(M.map(r => r[2]));
      for (let i = -reach[0]; i <= reach[0]; i++) for (let j = -reach[1]; j <= reach[1]; j++) for (let k = -reach[2]; k <= reach[2]; k++) {
        const o = sub(mv(M, add([0.5, 0.5, 0.5], add(cc, [i, j, k]))), A.c), far = (ex + ey + ez) / 2; if (Math.abs(dot(o, A.d)) > per / 2 + far || Math.abs(dot(o, A.right)) > hw + far || Math.abs(dot(o, A.up)) > hh + far) continue;
        s.base.forEach((a, id) => {
          const r = sub(mv(M, add(a.f, add(cc, [i, j, k]))), A.c), z = dot(r, A.d); if (z < -per / 2 + 1e-5 || z > per / 2 + 1e-5) return; const X = dot(r, A.right), Y = dot(r, A.up); if (Math.abs(X) > hw + 0.1 || Math.abs(Y) > hh + 0.1) return;
          l.push({ X, Y, z, a, r: add(r, A.c), rad: rr.get(id) || rBall });
        });
      }
      return l.sort((a, b) => b.z - a.z);
    });
    const at = (X, Y) => [w / 2 + X * sc, h / 2 - Y * sc], zs = [...new Set(list.map(q => q.z.toFixed(3)))].length;
    list.forEach(q => { const o = at(q.X, q.Y), f = zs > 1 ? 0.62 * (q.z + per / 2) / per : 0, sp = sprite(shade(q.a.col || SLATE, f), '', Math.max(3, q.rad * sc * 0.95), dpr); x.drawImage(sp.c, o[0] - sp.m, o[1] - sp.m, 2 * sp.m, 2 * sp.m); });
    if (el && el.kind === 'm') { const o = at(0, 0); x.beginPath(); x.moveTo(o[0], 0); x.lineTo(o[0], h); x.strokeStyle = elCol(el); x.lineWidth = 3; x.setLineDash(el.letter === 'm' ? [] : [9, 6]); x.stroke(); x.setLineDash([]); }
    if (el && el.kind !== '1' && el.kind !== 't' && p > 0.001) list.forEach(q => { if (Math.hypot(q.X, q.Y) > half * 0.8) return; const r = sub(C.moved(el, q.r, p), A.c), o = at(dot(r, A.right), dot(r, A.up)); x.beginPath(); x.arc(o[0], o[1], Math.max(4, q.rad * sc) + 2, 0, 7); x.strokeStyle = INK; x.lineWidth = 1.8; x.stroke(); });
    if (el && (el.axis || el.kind === '-1')) { const n = el.axis ? Math.abs(+el.kind) : 1; symbol(x, at(0, 0), el.det < 0 && el.axis ? { 3: 6, 4: 4, 6: 3 }[n] : n, 11, ORANGE, el); }
    return { per, zs, what: A.what };
  }
  function symbol(x, q, n, r, col, el) {   // the shapes the International Tables use, open in the middle for a turn-and-reflect
    x.beginPath(); if (n === 1) x.arc(q[0], q[1], 7, 0, 7); else if (n === 2) x.ellipse(q[0], q[1], r * 0.55, r, 0, 0, 7); else for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n - Math.PI / 2 + (n === 4 ? Math.PI / 4 : 0); x[i ? 'lineTo' : 'moveTo'](q[0] + r * Math.cos(a), q[1] + r * Math.sin(a)); }
    x.closePath(); x.strokeStyle = '#fff'; x.lineWidth = 5; x.stroke(); x.fillStyle = n === 1 ? '#fff' : col; x.fill(); if (n === 1) { x.strokeStyle = col; x.lineWidth = 3; x.stroke(); } else if (el && el.det < 0) { x.beginPath(); x.arc(q[0], q[1], r * 0.32, 0, 7); x.fillStyle = '#fff'; x.fill(); }
  }

  // ---------- the multiplication table ----------
  const tab = () => C.table(S.n), prod = (i = S.cell[0], j = S.cell[1]) => C.product(moveList(), tab().cells, i, j);
  const soft = h => shade(h, 0.72);
  // the name of a class: its power is left out, unless another class would then have the same name
  const clsName = (t, k) => { const base = q => t.els[t.classes[q][0]].name.html.replace(/<sup>.*?<\/sup>/, ''), b = base(k), n = t.classes[k].length; return (n > 1 ? n : '') + (t.classes.some((_, q) => q !== k && base(q) === b) ? t.els[t.classes[k][0]].name.html : b); };
  let tg = null; const hoverText = (j, i) => { const t = tab(); return `${full(t.els[j])}, then ${full(t.els[i])}: <b>${full(t.els[t.cells[i][j]])}</b>`; };
  function drawTable() {
    const t = tab(), N = t.els.length, opt = k => t.els.map((e, i) => `<option value="${i}"${i === k ? ' selected' : ''}>${menu(e)}</option>`).join('');
    const o = $('oplist'); if (!$('mcanvas')) { o._h = null; o.innerHTML = '<div class="picks"><label>First <select id="sel-b"></select></label><label>then <select id="sel-a"></select></label></div><div class="mbox"><canvas id="mcanvas" role="img"></canvas></div><p class="mult-now" id="mhover"></p><p class="mult-cap" id="mcap"></p><ul class="mult-key" id="mkey"></ul>'; }
    if (o.dataset.n !== String(S.n)) { o.dataset.n = S.n; $('sel-a').innerHTML = opt(S.cell[0]); $('sel-b').innerHTML = opt(S.cell[1]); } $('sel-a').value = S.cell[0]; $('sel-b').value = S.cell[1];
    const c = $('mcanvas'), bx = c.parentElement, W = Math.max(180, Math.min(bx.clientWidth, 440)); bx.style.height = W + 'px'; const { x, w } = size(c), head = N > 16 ? 12 : Math.min(38, w / (N + 1)), u = (Math.min(w, W) - head) / N; tg = { head, u, N };
    const name = (e, X, Y, col, on) => { if (u < 24) return; const m = e.name.html.match(/^(.)(?:<sub>(.*?)<\/sub>)?(′|″)?(?:<sup>(.*?)<\/sup>)?/), px = Math.min(15, u * 0.42); x.fillStyle = col; x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = FONT(px, on ? 800 : 600); const a = x.measureText(m[1]).width; x.font = FONT(px * 0.7, on ? 800 : 600); const b = Math.max(x.measureText(m[2] || '').width, x.measureText((m[3] || '') + (m[4] || '')).width), X0 = X - (a + b) / 2; x.fillText(m[2] || '', X0 + a, Y + px * 0.32); x.fillText((m[3] || '') + (m[4] || ''), X0 + a, Y - px * 0.34); x.font = FONT(px, on ? 800 : 600); x.fillText(m[1], X0, Y); };
    const [r, q] = S.cell, gap = u > 14 ? 1 : 0.5;
    t.els.forEach((e, i) => { const Y = head + i * u, on = i === r, col = HUES[t.cls[i] % 12]; x.fillStyle = on ? col : soft(col); x.fillRect(0, Y + gap, head - 2, u - 2 * gap); name(e, (head - 2) / 2, Y + u / 2, on ? '#fff' : INK, on); const oj = i === q; x.fillStyle = oj ? col : soft(col); x.fillRect(head + i * u + gap, 0, u - 2 * gap, head - 2); name(e, head + (i + 0.5) * u, (head - 2) / 2, oj ? '#fff' : INK, oj); });
    t.cells.forEach((row, i) => row.forEach((k, j) => { const on = i === r && j === q, col = HUES[t.cls[k] % 12]; x.fillStyle = on ? col : u < 24 ? shade(col, 0.42) : soft(col); x.fillRect(head + j * u + gap, head + i * u + gap, u - 2 * gap, u - 2 * gap); name(t.els[k], head + (j + 0.5) * u, head + (i + 0.5) * u, on ? '#fff' : INK, on); }));
    x.strokeStyle = INK; x.lineWidth = 2; x.strokeRect(head + q * u, head + r * u, u, u); x.strokeStyle = 'rgba(20,35,44,.35)'; x.lineWidth = 1; x.strokeRect(head, head + r * u, N * u, u); x.strokeRect(head + q * u, head, u, N * u);
    c.setAttribute('aria-label', `Multiplication table of the ${N} point operations of ${speak(sgText(S.n))}. Use the two menus above it to choose the moves.`);
    setHTML($('mcap'), `Click a cell: its column is the first move and its row the second.${u < 24 ? ' Each colour is one class of moves:' : ''}`);
    setHTML($('mkey'), u < 24 ? t.classes.map((cl, i) => `<li><i style="background:${shade(HUES[i % 12], 0.42)}"></i><span>${clsName(t, i)}</span></li>`).join('') : ''); setHTML($('mhover'), hoverText(q, r));
  }
  // a flagged solid with the shape of the cell: at the start, after the first move, and after both
  function drawSteps() {
    const { x, w, h, d } = size($('second')), g = G.group(S.n), t = moveList(), a = t[S.cell[0]].el, b = t[S.cell[1]].el, hex = Math.abs(g.M[0][1]) > 1e-6, n3 = w / 3; let V, faces;
    if (hex) { const q = [0, 1, 2, 3, 4, 5].map(k => [Math.cos(k * Math.PI / 3), Math.sin(k * Math.PI / 3)]); V = q.map(v => [v[0], v[1], -0.6]).concat(q.map(v => [v[0], v[1], 0.6])); faces = [[0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11], ...[0, 1, 2, 3, 4, 5].map(i => [i, (i + 1) % 6, (i + 1) % 6 + 6, i + 6])]; }
    else { const M = block().M, l = [0, 1, 2].map(i => Math.hypot(M[0][i], M[1][i], M[2][i])), top = Math.min(...l), m = M.map(r => r.map((v, i) => v / l[i] * Math.max(0.75, Math.min(1.35, l[i] / top)) * 1.25)); V = CORN.map(c => mv(m, c.map(v => v - 0.5))); faces = [[0, 1, 4, 2], [3, 5, 7, 6], [0, 1, 5, 3], [2, 4, 7, 6], [0, 2, 6, 3], [1, 4, 7, 5]]; }
    const front = faces[hex ? 6 : 2].map(i => V[i]), mix = (f, u, v) => add(f[0], add(scl(sub(f[1], f[0]), u), scl(sub(f[f.length - 1], f[0]), v)));
    // hexagonal faces have no square corner: plant the flag on the front side instead
    const F = hex ? [mix(front, 0.15, 0.1), mix(front, 0.15, 0.9), mix(front, 0.85, 0.65), mix(front, 0.15, 0.45)] : [mix(front, 0.2, 0.12), mix(front, 0.2, 0.88), mix(front, 0.8, 0.68), mix(front, 0.2, 0.48)];
    const Rs = [C.E3, b.R, mm(a.R, b.R)], sc = Math.min(n3 * 0.36, h * 0.24);
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    Rs.forEach((R, k) => {
      const P = camera([0, 0, 0], n3, h, sc, -h * 0.08); P.w = n3; P.h = h; const T = v => mv(R, v); x.save(); x.translate(n3 * k, 0); const items = [];
      faces.forEach(f => { const pts = f.map(i => T(V[i])), c = scl(pts.reduce(add, [0, 0, 0]), 1 / pts.length); items.push({ pts, fill: dot(c, P.into) < 0 ? 'rgba(85,114,20,.10)' : 'rgba(85,114,20,.03)', line: SLATE, w: 1.5 }); });
      const back = dot(T(scl(front.reduce(add, [0, 0, 0]), 1 / 4)), P.into) > 0, col = det3(R) < 0 ? GOLD : ORANGE; items.push({ pts: [F[1], F[2], F[3]].map(T), fill: back ? alpha(col, 0.4) : col, bias: back ? 0 : -1 }, Object.assign(seg(T(F[0]), T(F[1]), INK, 3), { al: back ? 0.4 : 1, bias: back ? 0 : -1 }));
      paint(x, items, P, d); x.restore();
      if (k) { const X = n3 * k, Y = h * 0.42; x.strokeStyle = x.fillStyle = GREY; x.lineWidth = 2; x.beginPath(); x.moveTo(X - 10, Y); x.lineTo(X + 4, Y); x.stroke(); x.beginPath(); x.moveTo(X + 11, Y); x.lineTo(X + 2, Y - 5); x.lineTo(X + 2, Y + 5); x.fill(); }
    });
    setHTML($('steps'), `<span>Start</span><span>after ${full(t[S.cell[1]])}</span><span>then ${full(t[S.cell[0]])}</span>`);
  }

  // ---------- subgroups ----------
  const subs = () => C.subgroups(S.n), famOf = set => { const s = subs(), q = s.all.get(set.join()); return q && s.fams[q.fam]; };
  const picked = () => { const t = tab(), set = S.pick, fullSet = memo('cl' + S.n + set, () => C.closure(t, set)), has = new Set(set), out = []; if (fullSet.length !== set.length) for (const i of set) for (const j of set) { const c = t.cells[i][j]; if (!has.has(c) && !out.some(q => q.c === c)) out.push({ i, j, c }); } return { t, set, full: fullSet, out, closed: fullSet.length === set.length, fam: famOf(fullSet) }; };
  // a set in the fewest words: whole classes by their size, single moves by name
  function listing(set, t) { const base = e => e.name.html.replace(/<sup>.*?<\/sup>/, ''), m = new Map(); set.forEach(i => { const b = base(t.els[i]); if (!m.has(b)) m.set(b, []); m.get(b).push(t.els[i]); }); return '{' + [...m].map(([b, l]) => (l.length === 1 ? nm(l[0]) : l.length + b)).join(', ') + '}'; }
  function drawPicks() {
    const q = picked(), t = q.t, has = new Set(q.set), bad = new Set(q.out.map(o => o.c)); $('oplist').dataset.n = '';
    setHTML($('oplist'), '<p class="mult-cap">Click moves to pick or drop them. Click a heading for its whole class.</p>' + t.classes.map((cl, k) => { const on = cl.every(i => has.has(i)); return `<div class="cls"><button type="button" class="cls-h" data-cls="${k}" aria-pressed="${on}"${k ? '' : ' disabled'}>${clsName(t, k)}</button><div class="cls-l">${cl.map(i => `<button type="button" data-pick="${i}" class="${bad.has(i) ? 'out' : ''}" aria-pressed="${has.has(i)}"${i ? '' : ' disabled'}>${nm(t.els[i])}${t.els[i].name.where ? `<small>${t.els[i].name.where}</small>` : ''}</button>`).join('')}</div></div>`; }).join(''));
  }
  // one point on a ball and all its copies under the point group; a subgroup keeps every team of copies to itself
  function drawTeams() {
    const { x, w, h, d } = size(cv), q = picked(), t = q.t, g = t.g, l = t.els.map(e => C.rigid({ W: e.op.W, w: [0, 0, 0] }, [[0, 0, 0]], g.M)), team = q.closed ? C.teams(t, q.set) : t.els.map((e, i) => (q.set.includes(i) ? 0 : -1));
    const az = (g.system === 'cubic' ? 26 : Math.abs(g.M[0][1]) > 1e-6 ? 8 : 17) * Math.PI / 180, elv = (g.system === 'cubic' ? 14 : 30) * Math.PI / 180, v0 = [Math.cos(elv) * Math.cos(az), Math.cos(elv) * Math.sin(az), Math.sin(elv)], sc = Math.min(w, h) * 0.38, P = camera([0, 0, 0], w, h, sc), items = []; P.w = w; P.h = h; hits = [];
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); const gr = x.createRadialGradient(w / 2 - sc * 0.35, h / 2 - sc * 0.4, sc * 0.1, w / 2, h / 2, sc); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#e6edf0'); x.beginPath(); x.arc(w / 2, h / 2, sc, 0, 7); x.fillStyle = gr; x.fill(); x.strokeStyle = '#b9c8d0'; x.lineWidth = 1.5; x.stroke();
    if (q.closed) q.set.forEach(i => { const e = l[i], kid = t.els[i].el; if (e.kind === 'm') { let a = cross(e.nu, Math.abs(e.nu[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]); a = scl(a, 1 / norm(a)); const b = cross(e.nu, a), r = k => add(scl(a, Math.cos(k * Math.PI / 30)), scl(b, Math.sin(k * Math.PI / 30))); for (let k = 0; k < 60; k++) { const m = r(k + 0.5), back = dot(m, P.into) > 0; items.push(seg(r(k), r(k + 1), kid.letter === 'm' ? BLUE : GREEN, 2, { al: back ? 0.22 : 0.85 })); } } });
    if (q.closed) { const best = new Map(); q.set.forEach(i => { const e = l[i]; if (!e.axis) return; const k = t.els[i].name.whereText, n = Math.abs(+e.kind); if (!best.has(k) || best.get(k).n < n) best.set(k, { n, e, i }); }); best.forEach(({ n, e }) => [1, -1].forEach(s => { const r = scl(e.axis, s); items.push(...cut(scl(r, 0.0), scl(r, 1.0), 4, ORANGE, 2, { al: 0.35 })); items.push(seg(r, scl(r, 1.13), ORANGE, 3, { al: dot(r, P.into) > 0.05 ? 0.4 : 1 })); items.push({ p: r, sym: n, al: dot(r, P.into) > 0.05 ? 0.35 : 1, px: 7, flat: true, col: ORANGE }); })); }
    t.els.forEach((e, i) => { const r = mv(l[i].R, v0), back = dot(r, P.into) > 0; items.push({ p: r, px: t.els.length > 24 ? 9 : 11, col: team[i] < 0 ? '#ccd6dc' : TEAMS[team[i] % 12], al: back ? 0.38 : 1, dot: det3(e.op.W) < 0 ? '#fff' : null }); });
    // rotation axes get their usual shapes, drawn last on the near side
    const syms = items.filter(i => i.sym), rest = items.filter(i => !i.sym); paint(x, rest, P, d); syms.forEach(i => { const q2 = P(i.p); x.globalAlpha = i.al; symbol(x, q2, i.sym, 8, ORANGE); x.globalAlpha = 1; });
  }
  let shown = '';
  function centreMap() { const bx = $('pa-box'), g = $('map').querySelector('.on'), key = S.n + ':' + S.pick; if (key === shown || bx.scrollWidth <= bx.clientWidth) return; shown = key; if (g) { const a = g.getBoundingClientRect(), b = bx.getBoundingClientRect(); bx.scrollLeft += a.left + a.width / 2 - b.left - b.width / 2; } else bx.scrollLeft = (bx.scrollWidth - bx.clientWidth) / 2; }
  function drawMap() {
    const s = subs(), q = picked(), F = s.fams, svg = $('map'), sizes = [...new Set(F.map(f => f.order))], widest = Math.max(...sizes.map(o => F.filter(f => f.order === o).length)), W = $('pa-box').clientWidth < 600 ? Math.min(780, Math.max(340, 50 + 96 * widest)) : 780, rh = 72, H = 20 + rh * sizes.length, pos = [], rows = [];
    sizes.forEach((o, r) => { const l = F.filter(f => f.order === o), bw = Math.min(88, (W - 50) / l.length - 6), step = Math.min(150, (W - 50) / l.length); rows.push({ y: 24 + r * rh + 14, bw, step, xs: l.map((f, i) => (pos[f.id] = [50 + (W - 50) / 2 + (i - (l.length - 1) / 2) * step, 24 + r * rh + 14, bw])[0]) }); });
    // a line that passes other rows goes through the gaps between their boxes, so that it never seems to stop at one
    const route = (a, c) => { const via = rows.filter(q => q.y > a[1] && q.y < c[1]).map(q => { const x = a[0] + (c[0] - a[0]) * (q.y - a[1]) / (c[1] - a[1]), b = q.xs.find(v => Math.abs(v - x) < q.bw / 2 + 3), g = b === undefined ? x : b + (x < b ? -1 : 1) * Math.max(q.step, q.bw + 8) / 2; return `L${g.toFixed(1)} ${q.y - 23}V${q.y + 23}`; }); return `M${a[0].toFixed(1)} ${a[1] + 22}${via.join('')}L${c[0].toFixed(1)} ${c[1] - 22}`; };
    const on = q.closed && q.fam ? q.fam.id : -1, up = new Set(), down = new Set(); const go = (id, set, next) => next(id).forEach(j => { if (!set.has(j)) { set.add(j); go(j, set, next); } }); if (on >= 0) { go(on, down, id => F[id].below); go(on, up, id => F.filter(f => f.below.includes(id)).map(f => f.id)); }
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); $('pa-box').style.height = 'auto'; svg.style.height = 'auto'; svg.style.minWidth = `${Math.round(W * 0.846)}px`;
    const lines = []; F.forEach(f => f.below.forEach(b => { const a = pos[f.id], c = pos[b], hot = (f.id === on && down.has(b)) || (b === on && up.has(f.id)); lines.push([hot, `<path d="${route(a, c)}"${hot ? ' class="hot"' : ''}/>`]); })); lines.sort((a, b) => a[0] - b[0]);
    svg.setAttribute('aria-label', `Map of the ${s.total} subgroups of ${speak(sgText(S.n))}, in ${F.length} families`);
    setHTML(svg, sizes.map((o, r) => `<text class="size" x="4" y="${24 + r * rh + 19}">${o}</text>`).join('') + lines.map(l => l[1]).join('') + F.map(f => { const a = pos[f.id], m = f.members.length; return `<g role="button" tabindex="0" data-fam="${f.id}" class="${f.id === on ? 'on' : down.has(f.id) ? 'in' : on >= 0 && !up.has(f.id) ? 'off' : ''}" aria-pressed="${f.id === on}" aria-label="${plain(f.pg.sch.replace(/[^₀-₉ᵥₛₕₔᵢ]/g, '')) ? f.pg.sch[0] + plain(f.pg.sch.slice(1)) : f.pg.sch}, ${f.order} moves, ${speak(G.group(f.sg).text)}${m > 1 ? `, ${m} of them` : ''}"><rect x="${a[0] - a[2] / 2}" y="${a[1] - 22}" width="${a[2]}" height="44" rx="8"/><text x="${a[0]}" y="${a[1] - 6}">${svgset(f.pg.sch)}</text><text class="sym" x="${a[0]}" y="${a[1] + 15}">${svgset(G.group(f.sg).text)}</text>${m > 1 ? `<text class="many" x="${a[0] + a[2] / 2 - 3}" y="${a[1] - 10}">${m}</text>` : ''}</g>`; }).join(''));
  }
  // where else in the lab the same moves are left: a distortion, or a k point
  function links(fam) {
    const out = []; if (!fam || fam.order === tab().els.length) return out;
    D.DISTORT.filter(c => c.from === S.n && c.tree.nodes[fam.sg] && c.id !== 'tilt').forEach(c => { const v = settingsFor(c, fam.sg); if (v) out.push({ label: `Distort ${c.name === 'Iron' ? 'iron' : c.name.toLowerCase()} to get it`, dc: c.id, v }); });
    const sp = kGeo().sp; sp.points.forEach(q => { const f = famOf(C.little(S.n, q.k).filter(o => o.keep).map(o => o.i)); if (f && f.id === fam.id) out.push({ label: `Go to ${q.name}, which keeps it`, k: q.k }); });
    return out.slice(0, 3);
  }

  // ---------- distortions ----------
  function settingsFor(c, sg) {
    const mid = s => (s.id === 'bain' ? 50 : Math.round(0.6 * s.max / s.step) * s.step), dirs = c.choice ? c.choice.options.map(o => o[0]) : [undefined], lv = c.sliders.map(s => (s.id === 'bain' ? [0, mid(s), 100] : [0, mid(s)]));
    for (const a of lv[0]) for (const b of lv[1]) for (const d of dirs) { const v = { [c.sliders[0].id]: a, [c.sliders[1].id]: b }; if (d) v.dir = d; if (broken(c.id, v).sg === sg) return v; } return null;
  }
  function drawTree() {
    const b = broken(), t = distort().tree, svg = $('tree'), rows = Math.max(...Object.values(t.nodes).map(q => q[1])), cols = Math.max(...Object.values(t.nodes).map(q => q[0])), at = n => [46 + 268 / cols * t.nodes[n][0], 26 + 248 / rows * t.nodes[n][1]];
    svg.setAttribute('viewBox', '0 0 360 300'); svg.setAttribute('aria-label', `The groups this crystal can fall to. It is now ${speak(sgText(b.sg))}.`);
    setHTML(svg, t.edges.map(([a, c]) => { const q = at(a), r = at(c); return `<line x1="${q[0]}" y1="${q[1]}" x2="${r[0]}" y2="${r[1]}"/>`; }).join('') + t.edges.map(([a, c, l]) => { const q = at(a), r = at(c); return l ? `<text class="lab" x="${q[0] * 0.42 + r[0] * 0.58}" y="${q[1] * 0.42 + r[1] * 0.58 + 4}">${l}</text>` : ''; }).join('') + Object.keys(t.nodes).map(n => { const a = at(n), o = +n === b.sg; return `<g class="${o ? 'on' : ''}" role="button" tabindex="0" data-tree="${n}" aria-pressed="${o}" aria-label="Distort the crystal to ${speak(sgText(+n))}"><rect x="${a[0] - 40}" y="${a[1] - 18}" width="80" height="36" rx="9"/><text x="${a[0]}" y="${a[1] + 5}">${svgset(sgText(+n))}</text></g>`; }).join(''));
  }

  // ---------- k-space ----------
  function kGeo() { return memo('k' + S.n + S.cr, () => { const g = G.group(S.n), c = crystalOf(), M = G.cellMatrix(...c.cell), B0 = C.recip(M), f0 = C.zone(B0, g.cv), top = Math.max(...f0.flatMap(f => f.pts.map(norm))), B = B0.map(r => r.map(v => v / top)), faces = f0.map(f => ({ n: f.n, h: f.h, pts: f.pts.map(q => scl(q, 1 / top)) })), sp = C.special(S.n, M), by = Object.fromEntries(sp.points.map(q => [q.name, q.k])), segs = sp.path.slice(1).map((b, i) => ({ a: sp.path[i], b, ka: by[sp.path[i]], kb: by[b], len: norm(mv(B, sub(by[b], by[sp.path[i]]))) })); let t = 0; const total = segs.reduce((q, s) => q + s.len, 0); segs.forEach(s => { s.t0 = t / total; t += s.len; s.t1 = t / total; }); return { g, B, faces, sp, by, segs }; }); }
  // how many bands share an energy at a named point or along a stretch of the walk; a k with no symmetry of its own has single ones
  const levels = (key, k) => memo(['lv', S.n, S.cr, key].join(), () => C.levels(S.n, k));
  function levelsAt(name) { if (name) return levels(name, kGeo().by[name]); const v = onPath(kGeo()), i = v === null ? -1 : kGeo().segs.findIndex(q => v > q.t0 && v < q.t1); return i < 0 ? [1] : segLevels(i); }
  const segLevels = i => { const q = kGeo().segs[i]; return levels('seg' + i, add(q.ka, scl(sub(q.kb, q.ka), 0.3713))); };
  function kScene() {
    const q = kGeo(), list = C.little(S.n, S.k), keep = list.filter(o => o.keep), t = tab(), cv_ = q.g.cv, star = C.star(S.n, S.k), pg = C.pointName(keep.map(o => t.els[o.i].op.W)), hit = q.sp.points.find(s => norm(sub(s.k, S.k)) < 1e-6) || q.sp.points.find(s => star.some(r => C.inRecip(sub(r, s.k), cv_)));
    return Object.assign({ list, keep, star, pg, t, name: hit ? hit.name : null, levels: levelsAt(hit ? hit.name : null), stick: C.sticks(S.n, S.k), flat: keep.every(o => norm(o.G) < 1e-6) }, q);
  }
  // points without a letter are named by their coordinates: spaced out in the pictures, in brackets on the buttons and in the text
  const kParts = t => t.match(/−?(³⁄₂|[01½])/g), kShow = t => (kParts(t) ? kParts(t).join(' ') : t), kSay = t => (kParts(t) ? `k = (${kParts(t).join(', ')})` : t);
  const kLabel = s => (s.name ? s.name : s.keep.length === 1 ? 'General' : 'On a line or plane'), bz = (s, r) => mv(s.B, r);
  const inZone = (s, k) => { const r = mv(s.B, k); return s.faces.every(f => dot(r, f.n) <= dot(f.pts[0], f.n) + 1e-6); };
  function onEdge(s, k) { const r = mv(s.B, k); return s.faces.some(f => Math.abs(dot(r, f.n) - dot(f.pts[0], f.n)) < 1e-5); }
  function drawZone() {
    const { x, w, h, d } = size(cv), s = kScene(), sc = fit([0, 0, 0], s.faces.flatMap(f => f.pts), w, h, 0.12), P = camera([0, 0, 0], w, h, sc), items = [], cur = s.list[Math.min(S.kop, s.list.length - 1)], e = s.t.els[cur.i]; P.w = w; P.h = h; P0 = P;
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    s.faces.forEach(f => { const front = dot(f.n, P.into) < 0; items.push({ pts: f.pts, fill: front ? 'rgba(31,111,180,.07)' : 'rgba(31,111,180,.035)', bias: front ? -3 : 3 }); f.pts.forEach((q, i) => items.push(seg(q, f.pts[(i + 1) % f.pts.length], BLUE, front ? 2 : 1.2, { al: front ? 0.85 : 0.28, bias: front ? -3 : 3 }))); });
    // the names of the points, and whether a spot is free of them
    const names = s.sp.points.map(q => { const r = bz(s, q.k), u = norm(r) > 1e-6 ? P(scl(r, 1.0001)) : null, o = P([0, 0, 0]), v = u ? [u[0] - o[0], u[1] - o[1]] : [-1, 1], L = Math.hypot(...v) || 1, t = kShow(q.name), half = t.length > 1 ? 4 * t.length : 7, at = P(r); return { p: r, t, half, dx: v[0] / L * (half + 10), dy: v[1] / L * 17, at }; });
    names.forEach((q, i) => { const hit = dy => names.slice(0, i).some(o => Math.abs(o.at[0] + o.dx - q.at[0] - q.dx) < o.half + q.half && Math.abs(o.at[1] + o.dy - q.at[1] - dy) < 15), dy = [0, 16, -16].map(v => q.dy + v).find(v => !hit(v)); if (dy !== undefined) q.dy = dy; });
    const clear = (c, half) => names.every(q => (Math.abs(c[0] - q.at[0] - q.dx) > half + q.half + 3 || Math.abs(c[1] - q.at[1] - q.dy) > 16) && Math.hypot(c[0] - q.at[0], c[1] - q.at[1]) > half + 6);
    [['a*', [1, 0, 0]], ['b*', [0, 1, 0]], ['c*', [0, 0, 1]]].forEach(([t, v]) => { let r = bz(s, v); const n = norm(r); r = scl(r, 1 / n); let L = 9; s.faces.forEach(f => { const q = dot(r, f.n); if (q > 1e-6) L = Math.min(L, dot(f.pts[0], f.n) / q); }); items.push(seg([0, 0, 0], scl(r, L + 0.1), '#9fb1ba', 1.2, { dash: [3, 4] })); const far = [0.2, 0.36, 0.52].find(u => clear(P(scl(r, L + u)), 9)); if (far) items.push({ p: scl(r, L + far), text: t, col: GREY, size: 13 }); });
    s.segs.forEach(q => items.push(...cut(bz(s, q.ka), bz(s, q.kb), 4, GOLD, 3, { al: 0.85 })));
    names.forEach(q => items.push({ p: q.p, px: 5, flat: true, col: INK, bias: -4 }, { p: q.p, text: q.t, size: q.t.length > 1 ? 13 : 16, dx: q.dx, dy: q.dy }));
    // the element of the chosen move, through the centre
    const E = C.rigid({ W: e.op.W, w: [0, 0, 0] }, [[0, 0, 0]], G.cellMatrix(...crystalOf().cell)), col = cur.keep ? TEAL : CORAL;
    if (E.axis) items.push(...cut(scl(E.axis, -1.02), scl(E.axis, 1.02), 12, ORANGE, 2.5)); if (E.kind === 'm') { let a = cross(E.nu, Math.abs(E.nu[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]); a = scl(a, 1 / norm(a)); const b = cross(E.nu, a), q = Array.from({ length: 36 }, (_, i) => { const r = add(scl(a, Math.cos(i * Math.PI / 18)), scl(b, Math.sin(i * Math.PI / 18))); let L = 9; s.faces.forEach(f => { const c = dot(r, f.n); if (c > 1e-6) L = Math.min(L, dot(f.pts[0], f.n) / c); }); return scl(r, L); }); items.push({ pts: q, fill: alpha(BLUE, 0.16), line: BLUE, w: 1.5, al: 0.9 }); }
    const k = bz(s, S.k); s.star.forEach(q => { if (norm(sub(q, S.k)) > 1e-6) items.push({ p: bz(s, q), px: 7, flat: true, col: '#fff', ring: '#8a6bbf', bias: -5, al: dot(bz(s, q), P.into) > 0.05 ? 0.55 : 1 }); });
    const to = bz(s, cur.q); if (norm(sub(to, k)) > 1e-6) { if (cur.keep) items.push(...cut(to, k, 6, TEAL, 2.5, { dash: [7, 5], bias: -5 }), Object.assign({ p: scl(add(to, k), 0.5), text: 'G', col: TEAL, size: 15 }, (([dx, dy]) => ({ dx, dy }))([[13, -11], [-13, 11], [13, 11], [-13, -11]].find(o => { const c = P(scl(add(to, k), 0.5)); return clear([c[0] + o[0], c[1] + o[1]], 7); }) || [13, -11]))); items.push({ p: to, px: 8, flat: true, col: '#fff', ring: col, w: 4, bias: -6 }); }
    if (norm(k) > 1e-6) items.push(...arrow3(P, [0, 0, 0], k, PURPLE, 3.5, { bias: -1 })); items.push({ p: k, px: 9, flat: true, col: PURPLE, ring: '#fff', bias: -7 });
    paint(x, items, P, d); hits = s.sp.points.map(q => ({ k: q.k, q: P(bz(s, q.k)) }));
  }
  // where k is on the walk, from 0 to 1, or null
  function onPath(s) { for (const q of s.segs) { const d = sub(q.kb, q.ka), t = dot(sub(S.k, q.ka), d) / dot(d, d); if (t > -1e-6 && t < 1 + 1e-6 && norm(sub(S.k, add(q.ka, scl(d, t)))) < 1e-6) { const v = q.t0 + (q.t1 - q.t0) * t; if (S.walk === undefined || Math.abs(v - S.walk) < 2e-3) return v; } } return S.walk !== undefined ? (S.walk = undefined, onPath(s)) : null; }
  function kAt(v) { const s = kGeo(), snap = [0, ...s.segs.map(q => q.t1)].find(q => Math.abs(q - v) < 0.008), u = snap === undefined ? v : snap, q = s.segs.find(r => u <= r.t1 + 1e-9) || s.segs[s.segs.length - 1], t = Math.max(0, Math.min(1, (u - q.t0) / (q.t1 - q.t0))); S.walk = u; S.k = add(q.ka, scl(sub(q.kb, q.ka), t)); }
  let strip = null;
  function drawStrip() {
    const { x, w, h } = size($('second')), s = kGeo(), t = tab(), cur = onPath(s), n = t.els.length, L = 34, R = w - 16, T = 42, B = h - 44, X = v => L + (R - L) * v, Y = o => B - (B - T) * Math.log(o) / Math.log(Math.max(2, n));
    const pts = memo('st' + S.n + S.cr, () => { const at = (k, lv) => { const l = C.little(S.n, k).filter(o => o.keep), g = C.pointName(l.map(o => t.els[o.i].op.W)); return { o: l.length, sch: g.sch, stick: lv[0] > 1 }; }; return { p: s.sp.path.map((q, i) => Object.assign(at(s.by[q], levels(q, s.by[q])), { name: q, v: i ? s.segs[i - 1].t1 : 0 })), s: s.segs.map((q, i) => Object.assign(at(add(q.ka, scl(sub(q.kb, q.ka), 0.3713)), segLevels(i)), { a: q.t0, b: q.t1 })) }; });
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); const sizes = [...new Set([1, n, ...pts.p.map(q => q.o), ...pts.s.map(q => q.o)])];
    x.textBaseline = 'middle'; sizes.forEach(o => { x.strokeStyle = '#e8eef1'; x.lineWidth = 1; x.beginPath(); x.moveTo(L, Y(o)); x.lineTo(R, Y(o)); x.stroke(); x.font = FONT(12); x.fillStyle = GREY; x.textAlign = 'right'; x.fillText(o, L - 8, Y(o)); });
    pts.p.forEach(q => { x.strokeStyle = '#cdd9df'; x.beginPath(); x.moveTo(X(q.v), T - 8); x.lineTo(X(q.v), B); x.stroke(); });
    const sub_ = (t2, X0, Y0, px, col) => { const m = t2.match(/^(\D)([₀-₉ᵥₛₕₔᵢ]*)$/); x.font = FONT(px, 700); const a = x.measureText(m[1]).width; x.font = FONT(px * 0.72, 700); const dn = plain(m[2]), b = x.measureText(dn).width; x.textAlign = 'left'; x.fillStyle = col; x.lineWidth = 3.5; x.strokeStyle = '#fff'; const l = X0 - (a + b) / 2; x.strokeText(dn, l + a, Y0 + 4); x.fillText(dn, l + a, Y0 + 4); x.font = FONT(px, 700); x.strokeText(m[1], l, Y0); x.fillText(m[1], l, Y0); };
    pts.s.forEach(q => { x.strokeStyle = q.stick ? ORANGE : TEAL; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(X(q.a) + 9, Y(q.o)); x.lineTo(X(q.b) - 9, Y(q.o)); x.stroke(); x.lineCap = 'butt'; });
    pts.p.forEach(q => { x.beginPath(); x.arc(X(q.v), Y(q.o), 6, 0, 7); x.fillStyle = q.stick ? ORANGE : TEAL; x.fill(); });
    let last = -99, drop = false; pts.p.forEach(q => { const wide = q.name.length > 1; x.font = FONT(wide ? 12.5 : 15, 700); x.textAlign = 'center'; x.fillStyle = INK; const t2 = kShow(q.name), tw = x.measureText(t2).width, Xp = Math.min(w - tw / 2 - 2, X(q.v)), low = Xp - tw / 2 < last + 5 && !drop; x.fillText(t2, Xp, B + 16 + (low ? 15 : 0)); drop = low; last = Xp + tw / 2; });
    if (cur !== null) { x.strokeStyle = PURPLE; x.lineWidth = 2; x.beginPath(); x.moveTo(X(cur), T - 12); x.lineTo(X(cur), B); x.stroke(); const l = C.little(S.n, S.k).filter(o => o.keep).length; x.beginPath(); x.arc(X(cur), Y(l), 7, 0, 7); x.fillStyle = PURPLE; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); }
    pts.s.forEach((q, i) => { if (X(q.b) - X(q.a) > 26 && !(q.o === 1 && (pts.p[i].o === 1 || pts.p[i + 1].o === 1))) sub_(q.sch, (X(q.a) + X(q.b)) / 2, Y(q.o) + (q.o === 1 ? -14 : 15), 12.5, INK); });
    let px0 = -99, py0 = 0, up = 0; pts.p.forEach(q => { const xx = Math.max(L + 8, Math.min(R - 10, X(q.v))), yy = Y(q.o); up = xx - px0 < 30 && Math.abs(yy - py0) < 14 && !up ? 15 : 0; sub_(q.sch, xx, yy - 16 - up, 13, INK); px0 = xx; py0 = yy; });
    strip = { L, R }; return pts;
  }

  // ---------- everything around the pictures ----------
  const HEAD = [['E', o => o.name.html === 'E'], ['Turns', o => o.el.det > 0 && o.el.axis], ['Inversion', o => o.el.kind === '-1'], ['Turn and reflect', o => o.el.det < 0 && o.el.axis], ['Mirrors and glides', o => o.el.kind === 'm']];
  const opBtn = (o, i, on, cls) => `<button type="button" class="op-btn ${cls || ''}" data-i="${i}" aria-pressed="${on}" tabindex="${on ? 0 : -1}"><b>${nm(o)}</b><span>${short(o)}</span></button>`;
  function listOps() {
    $('oplist').dataset.n = ''; let h = ''; const sec = (t, l) => (l.length ? `<h4>${t}</h4>${l.join('')}` : '');
    if (mode === 'ops') {
      const l = moveList(), sl = slides(); h = HEAD.map(([t, f]) => sec(t === 'E' ? 'Identity' : t, l.map((o, i) => (f(o) ? opBtn(o, i, i === S.op) : '')).filter(Boolean))).join('') + sec('Slides', sl.map((o, i) => `<button type="button" class="op-btn" data-i="${l.length + i}" aria-pressed="${l.length + i === S.op}" tabindex="${l.length + i === S.op ? 0 : -1}"><b>t</b><span>slide by ${pt(o.op.w)}</span></button>`));
    } else if (mode === 'break') {
      const b = broken(); h = [['new', 'New symmetries'], ['kept', 'Still symmetries'], ['changed', 'Now need a slide'], ['lost', 'Broken']].map(([k, t]) => sec(t, b.list.map((o, i) => (o.state === k ? opBtn(o, i, i === S.bop, 'is-' + k) : '')).filter(Boolean))).join('');
    } else {
      const s = kScene(); h = [[true, 'Survive at this k'], [false, 'Move k somewhere else']].map(([k, t]) => sec(t, s.list.map((o, i) => { const e = s.t.els[o.i]; return o.keep === k ? `<button type="button" class="op-btn ${k ? '' : 'is-lost'}" data-i="${i}" aria-pressed="${i === S.kop}" tabindex="${i === S.kop ? 0 : -1}"><b>${nm(e)}</b><span>${e.name.where || (e.name.html === 'E' ? 'identity' : 'inversion')}</span></button>` : ''; }).filter(Boolean))).join('');
    }
    setHTML($('oplist'), h); if (!$('oplist').querySelector('.op-btn[tabindex="0"]')) { const b = $('oplist').querySelector('.op-btn'); if (b) b.tabIndex = 0; }
  }
  const mat3 = (W, w) => `<div class="mat">${W.map((r, i) => r.map(v => `<span>${num(v)}</span>`).join('') + `<span></span><span>${num(w[i])}</span>`).join('')}</div>`;
  const text = o => o.W.map((r, i) => { let s = ''; r.forEach((v, k) => { if (Math.abs(v) < 1e-6) return; const a = Math.abs(v); s += (v < 0 ? '−' : s ? '+' : '') + (Math.abs(a - 1) < 1e-6 ? '' : num(a)) + 'xyz'[k]; }); const w = o.w[i]; return s + (Math.abs(w) > 1e-6 ? (w < 0 ? '' : '+') + num(w) : ''); }).join(', ');
  const seitz = o => (norm(o.op.w) < 1e-6 ? full(o) : `{${nm(o)}|${pt(o.op.w).replace(/ /g, '')}}`);
  // in a centred lattice the same reflection comes with several slides, and each has its own letter
  const alsoGlide = o => { const cv_ = G.group(S.n).cv, e = o.el; if (mode !== 'ops' || cv_.length < 2 || e.kind !== 'm' || e.letter === 'm') return []; const l = cv_.slice(1).map(c => C.rigid({ W: o.op.W, w: C.mod1(add(o.op.w, c)) }, [[0, 0, 0]], block().M).letter); return [...new Set(l)].filter(q => 'abcn'.includes(q) && q !== e.letter).sort(); };
  function opCard(o, extra, matrix = true) {
    const e = o.el, l = [`<p>${sentence(o)}</p>`]; setHTML($('pb-title'), `The move you picked: ${e.kind === 't' ? (mode === 'ops' ? `the slide t = ${pt(o.op.w)}` : 'a slide') : full(o) + (o.bare ? ', without its slide' : '')}`);
    if (e.kind === '-1') l.push(`<p>The point is at ${pt(e.x0)}, in units of a, b and c.</p>`); else if (e.axis && e.where) l.push(`<p>The axis is the line ${G.group && e.where.split(';')[0].replace(/-/g, '−').replace(/\d+\/\d+/g, m => UNI[m] || m).replace(/,/g, ', ')}.</p>`);
    if (e.kind === 't' || (e.slide && norm(e.slide) > 1e-6 && e.kind !== '1')) l.push(`<p>The slide is ${pt(e.tin)} in units of a, b and c.</p>`);
    if (extra) l.push(`<p>${extra}</p>`);
    if (matrix) l.push(`<p style="margin-bottom:4px">As a matrix and a shift, in cell coordinates:</p>${mat3(o.op.W, o.op.w)}<p>It sends (x, y, z) to <code>${text(o.op)}</code>.${e.sym && mode !== 'break' && e.kind !== 't' && e.kind !== '1' ? ` ${e.screw ? `The International Tables call this a ${screw(e)}.` : e.kind === 'm' && e.letter !== 'm' ? `The International Tables call this a glide of type ${e.letter}.${(l2 => (l2.length ? ` Follow it with a slide of the lattice, and the same reflection is also a glide of type ${l2.join(' and ')}.` : ''))(alsoGlide(o))}` : `The International Tables write this move as ${e.sym.replace(/^-(\d)/, '<span class="ovl">$1</span>').replace(/[⁺⁻]/, m => `<sup>${m === '⁺' ? '+' : '−'}</sup>`)}.`}` : ''}</p>`);
    setHTML($('opcard'), l.join(''));
  }
  const count_ = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const slideNeeded = l => l.filter(o => o.el.tin && norm(o.el.tin) > 1e-6).length;
  function kinds(l) { const has = f => l.some(f), out = []; if (has(o => o.el.axis && !o.el.screw)) out.push([ORANGE, '', 'axis']); return out; }
  function panels(res) {
    const g = G.group(S.n), pgOf = n => C.pointName(G.group(n).reps.map(r => r.W));
    if (mode === 'ops') {
      const l = moveList(), pg = pgOf(S.n), s = block(), need = slideNeeded(l), c = current(), cr = crystalOf(), info = D.group(S.n);
      if (S.draw === 'crystal') {
        const count = {}; s.base.forEach(a => { count[a.el] = (count[a.el] || 0) + 1; }); const prim = s.base.length / g.cv.length;
        stats([['Group', g.html, `number ${g.n} of 230`], ['Point group', pg.sch, `${count_(l.length, 'operation')}, also written ${pgHTML(pg.hm)}`], ['Must slide', need ? `${need} of ${l.length}` : 'None', need ? 'screws and glides' : 'every move works without one'], ['Atoms', prim, `in the smallest cell${g.cv.length > 1 ? `, ${s.base.length} in the one drawn` : ''}`]]);
        $('st-title').innerHTML = typeset(`${cr.name}, ${g.html}`); $('st-cap').textContent = 'Pick a move. The whole crystal makes it. Drag the picture to turn it.';
        $('bare').hidden = !(c.bare || slidesToo(c)); $('bare').setAttribute('aria-pressed', !!c.bare);
        legend(Object.entries(paletteOf(cr)).map(([e, q]) => [q, 'swatch--stem', e]).concat(s.bonds.length ? [[BOND, '', 'bond']] : [], [[RIM, '', 'edge of the cell']], c.el.axis || c.el.kind === 'm' ? [[c.bare ? CORAL : elCol(c.el), '', c.el.kind === 'm' ? kindWord(c.el) + ' plane' : 'axis']] : [], c.bare ? [[CORAL, 'swatch--ring', 'atom that misses']] : [], [[BRAND, 'swatch--dash', 'the block, moving'], [ORANGE, 'swatch--stem', 'flag on the block (gold: mirror-reversed)']]));
        setHTML($('info'), c.bare ? (p > 0.999 ? `<b>${res && res.miss ? res.miss : 'Some'} of the ${res ? res.seen : ''} atoms in the cell miss.</b> Without its slide, this ${c.el.kind === 'm' ? 'reflection' : 'turn'} is not a symmetry of the crystal.` : `The slide is left out. Watch where the atoms land after the ${c.el.kind === 'm' ? 'reflection' : 'turn'} alone.`) : p > 0.999 ? (c.el.kind === '1' ? 'Nothing moved, so nothing changed.' : '<b>Every atom has landed on an atom of the same kind.</b> The crystal looks exactly as it did before, so this move is one of its symmetries.') : p > 0.001 ? 'The faint crystal is where it started. The solid one is moving.' : cr.why ? `<b>${cr.name}:</b> ${cr.why}${cr.note ? ` <i>${cr.note}</i>` : ''}` : `<b>Why you meet ${g.html}:</b> ${info.why}`);
      } else {
        const st = C.stabiliser(g, S.x), sp = C.pointName(st.map(o => o.W)), thing = S.draw === 'flags' ? 'shape' : 'atom', tot = g.all.length, m = tot / st.length;
        stats([['Group', g.html, `number ${g.n} of 230`], ['Point group', pg.sch, count_(l.length, 'operation')], ['Copies per cell', m, st.length === 1 ? (g.cv.length > 1 ? `${count_(l.length, 'operation')} × ${g.cv.length} lattice points` : 'one for every operation') : `${tot} copies, merged in ${st.length}s`], ['Site symmetry', sp.sch, st.length === 1 ? 'nothing special here' : `${st.length} moves leave it in place`]]);
        $('st-title').innerHTML = typeset(`${g.html}: one ${S.draw === 'flags' ? 'shape' : 'atom'} and its copies`); $('st-cap').textContent = coarse ? `Drag the ringed ${thing} and the others follow. Swipe sideways to turn the picture.` : `Drag any ${thing} and the others follow. Drag the background to turn the picture.`;
        legend(S.draw === 'flags' ? [[SLATE, 'swatch--stem', 'copy'], [GOLD, 'swatch--stem', 'mirror-image copy'], [BRAND, 'swatch--ring', 'the first one']] : [[SLATE, 'swatch--stem', 'atom'], ...(st.length === 1 && g.reps.some(r => r.det < 0) ? [[SLATE, 'swatch--ring', 'white dot: mirror-image copy']] : []), [BRAND, 'swatch--ring', 'the first one']]);
        setHTML($('info'), p > 0.999 ? `<b>Every ${thing} has landed on ${thing === 'atom' ? 'an atom' : 'a shape'}.</b>` : st.length > 1 ? `The ${thing} is at ${pt(S.x)}, a special position: ${st.length} moves leave it where it is, so its copies land on top of each other. Drag it off and they come apart.` : `The ${thing} is at a general position, ${pt(S.x.map(v => Math.round(v * 100) / 100))}. ${g.all.length === g.cv.length ? 'This group has no axis, mirror or centre, so copies never merge.' : merges(S.n) ? 'Drag it onto an axis, a mirror or a centre and copies merge. It snaps when it is near one.' : 'Every move of this group slides, so copies never merge.'}${tot > 48 ? ` With ${m} copies the cell is crowded. A smaller group, such as Pmm2 or P4mm, shows the idea more clearly.` : ''}`);
        $('bare').hidden = true;
      }
      const w = along().what; $('pa-title').textContent = w === 'axis' ? 'Seen along the axis' : w === 'plane' ? 'Seen edge-on to the plane' : 'Seen along c'; $('pa-cap').textContent = w === 'plane' ? 'The plane is the line down the middle. Paler atoms are farther away. Rings show the moving atoms.' : 'Paler atoms are farther away. Rings show the moving atoms.';
      $('second').setAttribute('aria-label', 'The crystal seen along the chosen axis or plane'); cv.setAttribute('aria-label', S.draw === 'crystal' ? `${cr.name}, a crystal with symmetry ${speak(g.text)}. Arrow keys turn it.` : `One atom and its copies in ${speak(g.text)}. Arrow keys turn the picture.`);
      const e = c.el; if (c.bare) opCard(c, 'The slide is left out here, so this is not a move of the group. Play it, and red rings mark the atoms that miss.', false); else opCard(c, e.kind === 't' ? 'Slides like this one come with every crystal. The point group leaves them out.' : e.screw ? `No copy of this turn works without a slide. It is a screw: after ${Math.abs(+e.kind)} of them, the crystal has moved along the axis by whole lattice steps.` : e.kind === 'm' && e.letter !== 'm' ? 'No copy of this reflection works without a slide. Made twice, it is a slide by a whole lattice step.' : '');
    } else if (mode === 'mult') {
      const l = moveList(), t = tab(), [i, j] = S.cell, A = l[i], B = l[j], q = prod(), K = l[q.k], back = t.cells[j][i], ex = norm(q.extra) > 1e-6, N = l.length;
      stats([['Group', g.html, `number ${g.n} of 230`], ['Moves', N, `point group ${pgOf(S.n).sch}`], ['Order matters?', t.abelian ? 'No' : 'Yes', t.abelian ? 'every pair commutes, up to slides' : 'some pairs do not commute'], ['This cell', `${nm(A)} ${nm(B)} = ${nm(K)}`, `${full(B)} first, then ${full(A)}`]]);
      $('st-title').innerHTML = typeset(`${crystalOf().name}: two moves in a row`); $('st-cap').textContent = 'The flag shows where the block has gone. It turns gold when it is mirror-reversed.';
      legend([[ORANGE, 'swatch--stem', 'flag'], [GOLD, 'swatch--stem', 'flag, mirror-reversed']]);
      setHTML($('info'), `<b>${full(A)} · ${full(B)} = ${full(K)}.</b> As in the lectures, the move on the right happens first. ${back === q.k ? 'In the other order you get the same move' + (t.abelian ? '.' : ', so these two commute.') : `In the other order you get ${full(l[back])}, a different move.`}`);
      $('pa-title').textContent = 'The same two moves on a flagged block'; $('pa-cap').textContent = 'Slides are left out. Drag the picture above to turn this one too.'; $('second').setAttribute('aria-label', `A flagged block at the start, after ${B.name.text}, and then after ${A.name.text}`); cv.setAttribute('aria-label', `The crystal making ${B.name.text} and then ${A.name.text}`);
      setHTML($('pb-title'), 'Check it with matrices'); const m = W => `<span class="mat3">${W.flat().map(v => `<span>${num(v)}</span>`).join('')}</span>`, slid = norm(A.op.w) + norm(B.op.w) > 1e-6;
      setHTML($('opcard'), `<p class="prod">${m(A.op.W)} ${m(B.op.W)} = ${m(q.W)}</p><p>These are ${full(A)}, ${full(B)} and ${full(K)}, in cell coordinates.</p>${slid ? `<p>With the shifts, {R₁|t₁}{R₂|t₂} = {R₁R₂|R₁t₂+t₁} gives {${nm(K)}|${pt(q.w).replace(/ /g, '')}}.${ex ? ` The listed copy of ${full(K)} differs from this by a lattice slide, ${pt(q.extra)}.` : ''}</p>` : ''}<p>Every row and every column of the table holds each move exactly once.</p>`);
    } else if (mode === 'break') {
      const b = broken(), c = distort(), n0 = b.d0.ops.length, k = b.list.filter(o => (o.state === 'kept' || o.state === 'changed')).length, nw = b.list.filter(o => o.state === 'new').length, same = b.sg === b.from && k === n0, vols = Math.round(b.d.vol / b.d0.vol);
      stats([['Group', sgHTML(b.sg), same ? 'undistorted' : `was ${sgHTML(b.from)}`], ['Point group', pgOf(b.sg).sch, same ? 'all of it' : `was ${pgOf(b.from).sch}`], ['Moves left', `${k} of ${n0}`, nw ? `and ${nw} new ones` : k === n0 ? 'none broken' : `${n0 - k} broken`], ['Smallest cell', vols > 1 ? (vols === 2 ? 'doubled' : `${vols} times bigger`) : 'same', vols > 1 ? 'some slides are lost' : 'no slides lost']]);
      $('st-title').innerHTML = typeset(`${c.name}: ${sgHTML(b.sg)}`); $('st-cap').textContent = 'Pick a move and see whether the distorted crystal still has it. Drag the picture to turn it.';
      const cur = current(), kd = [...new Map(b.scene.base.map(a => [a.kind, a])).values()], names = c.id === 'silicon' ? (kd.length > 1 ? ['one kind', 'the other kind'] : ['silicon']) : c.id === 'bain' ? (kd.length > 1 ? ['iron', 'the other kind'] : ['iron']) : c.id === 'ferro' ? ['barium', 'titanium', 'oxygen'] : ['strontium', 'titanium', 'oxygen'];
      legend(kd.map((a, i) => [a.col, 'swatch--stem', names[i]]).concat(cur.state === 'lost' ? [[CORAL, '', 'broken move']] : [], p > 0.001 ? [[ORANGE, 'swatch--stem', 'flag on the block (gold: mirror-reversed)']] : []));
      const word = kindWord(cur.el); setHTML($('info'), cur.state === 'lost' && p > 0.999 ? `<b>${res && res.miss ? res.miss : 'Some'} of the ${res ? res.seen : ''} atoms in the cell miss.</b> The ${word} is no longer a symmetry.` : cur.state !== 'lost' && p > 0.999 ? `<b>Every atom has landed on an atom of the same kind.</b> This ${word} is ${cur.state === 'new' ? 'a new' : 'still a'} symmetry.` : c.say[b.sg]);
      $('pa-title').textContent = 'How the symmetry falls'; $('pa-cap').textContent = 'Each step down loses operations. The filled box is your crystal now. Click another to go there.'; cv.setAttribute('aria-label', `${c.name}, symmetry ${speak(sgText(b.sg))}`);
      opCard(cur, cur.state === 'lost' ? 'The distorted crystal does not have this move. Play it to see the atoms miss.' : cur.state === 'changed' ? 'Before the distortion this worked without a slide. Now it needs one.' : cur.state === 'new' ? 'The undistorted crystal did not have this move. Its name uses the axes of the new cube, which is turned by 45° about c.' : '', cur.state !== 'lost');
    } else if (mode === 'k') {
      const s = kScene(), N = s.list.length, K = s.keep.length, cur = s.list[Math.min(S.kop, N - 1)], e = s.t.els[cur.i], big = s.pg.big, plainK = s.flat || g.symmorphic, both = s.star.some(q => C.inRecip(add(q, S.k), g.cv));   // both: some move of the crystal sends k to -k
      stats([['Point', s.name ? kSay(s.name).replace('k = ', '') : K === 1 ? 'General' : 'In between', `k = ${pt(S.k)}`], ['Survive', `${K} of ${N}`, `${g.html} has point group ${pgOf(S.n).sch}`], ['Little co-group', s.pg.sch, K === 1 ? 'only the identity' : `also written ${pgHTML(s.pg.hm)}`], ['Points like <span class="sym">k</span>', s.star.length, s.star.length === 1 ? (both ? 'k stands alone' : 'and one more, −k, by time reversal') : `with equal energies: ${N} ÷ ${K}${both ? '' : ', and as many again at −k'}`]]);
      $('st-title').innerHTML = typeset(`Brillouin zone: ${crystalOf().name}`); $('st-cap').textContent = 'Click a named point, or walk along the gold path. Drag to turn the zone.';
      legend([[PURPLE, 'swatch--stem', 'k'], ['#8a6bbf', 'swatch--ring', 'where moves of the crystal send k: same energies'], [GOLD, '', 'the walk'], [cur.keep ? TEAL : CORAL, 'swatch--ring', 'where the move sends k']]);
      const st = s.stick, lv = s.levels, least = lv[0], NUM = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 6: 'six' }, IN = { 2: 'in pairs', 3: 'in threes', 4: 'in fours', 6: 'in sixes' }, say = s.name === 'Γ' ? 'Γ is k = 0. Every operation leaves it alone, so the whole point group survives.' : K === N ? N === 1 ? 'This group has only the identity, so every k is like every other. The picture still repeats from one zone to the next.' : `Every operation survives at ${s.name ? kSay(s.name) : 'this k'}, just as at Γ. The images of k differ from it only by reciprocal lattice vectors.` : K === 1 ? 'Nothing survives but the identity. At a k like this, the turns and reflections of the crystal alone never force two bands to meet.' : `${K} operations survive. A Bloch state here is labelled by an irrep of the little group, and the label tells you how it changes under each of them.`;
setHTML($('info'), say + (least > 1 ? ` <b>Here all bands stick together, ${lv.length === 1 ? IN[least] : 'at least in pairs'}.</b> The card below says why.` : ''));
      const pts = drawStrip(); $('pa-title').textContent = 'Symmetry along the walk'; $('pa-cap').textContent = `How many operations survive at each k. Click to go there.${pts.p.concat(pts.s).some(q => q.stick) ? ' Orange: bands stuck together.' : ''}`;
      $('second').setAttribute('aria-label', 'Number of surviving operations along the path: ' + pts.p.map(q => `${kSay(q.name)} ${q.o}`).join(', ')); cv.setAttribute('aria-label', `Brillouin zone, k at ${s.name ? kSay(s.name).replace('k = ', '') : pt(S.k)}, ${K} of ${N} operations survive.`);
      setHTML($('pb-title'), `The operation you picked: ${full(e)}`);
      const Gv = cur.G.map(num), normal = C.plain(S.n, S.k), mate = plainK && !st ? C.pairs(S.n, S.k) : null, most = lv[lv.length - 1], deg = big === 1 ? 'one, so on their own they force no bands to meet' : `${NUM[big]}, so up to ${NUM[big]} bands can be forced to share one energy`;
      const share = lv.length === 1 ? (least === 1 ? 'every energy belongs to a single band' : `every energy is shared by ${NUM[least]} bands`) : `an energy can belong to ${lv.slice(0, -1).map(q => NUM[q]).join(', ')} or ${NUM[most]} bands`;
      const sent = o => C.inRecip(add(s.list[o].q, S.k), g.cv), self = plainK && mate === null && most > big ? s.list.map((_, i) => i).filter(i => sent(i) && Math.abs(+s.t.els[i].el.kind) === 4)[0] : undefined;
      const joined = plainK && mate === 0 ? 'irreps that are complex conjugates of each other share one energy' : null, pairsUp = normal && (most > big || (/^T[ₕ]?$/.test(s.pg.sch) && lv.includes(2)));
      const adds = !pairsUp ? '' : self !== undefined ? ` Time reversal adds something here. ${full(s.t.els[self])} sends k to −k, and time reversal brings it back. Made twice, the pair is C₂, so an irrep that changes sign under C₂ is joined to a second copy of itself.` : joined ? ` Time reversal adds something here: ${joined}.` : mate ? ` Time reversal adds something here: combined with ${full(s.t.els[mate])}, it makes two different irreps share one energy.` : ` Time reversal adds something here: it gives ${least > 1 ? 'every irrep' : 'some irreps'} a partner of the same energy.`;
      const twice = st && st.R.filter(v => Math.abs(v) > 1e-6).length === 1 && Math.abs(Math.abs(st.R.find(v => Math.abs(v) > 1e-6)) - 1) < 1e-6 ? `slides the crystal by one whole cell along ${'abc'[st.R.findIndex(v => Math.abs(v) > 1e-6)]}` : st ? `is the lattice slide ${pt(st.R)}` : '';
      const why = st ? `${full(s.t.els[st.i])} is a ${kindWord(s.t.els[st.i].el)} in this group. Made twice, it ${twice}, and at this k that slide multiplies every wave by −1. Now follow the move with time reversal. The pair keeps k, and made twice it also gives −1. That cannot happen to a single band, so every band here has a partner.${most > 2 ? ' The other moves can join pairs together.' : ''}` : K === 1 ? '' : normal ? `The largest irrep of ${s.pg.sch} has dimension ${deg}.${adds}` : `At this k the slides bring in extra phases, so the point group's own table of irreps is not enough.${least > 1 ? ' With those phases every irrep has dimension two or more, so no state here can stand alone, even without time reversal.' : ''}`;
      setHTML($('opcard'), `<p>${cur.keep ? (norm(cur.G) < 1e-6 ? 'It leaves k exactly where it is, so it <b>survives</b>.' : `It moves k by a reciprocal lattice vector, G = (${Gv.join(', ')}). That is the same k, so it <b>survives</b>.`) : `It sends k to ${pt(cur.q)}, a different point, so it <b>does not survive</b>. The two points still have the same energies.`}</p><p><b>Bands that must meet:</b> without spin, ${share} at this k. ${why}</p><p>k is given in units of a*, b* and c*, for the cell drawn in the other tabs. Slides are left out of the list, because only the turning or reflecting part moves k.</p>`);
      setHTML($('kpoints'), s.sp.points.map(q => `<button type="button" class="chip-btn" data-k="${q.name}" aria-pressed="${q.name === s.name}">${kSay(q.name).replace('k = ', '')}</button>`).join('') + `<button type="button" class="chip-btn" data-k="any" aria-pressed="${!s.name && K === 1}">A general k</button>`);
    }
  }
  const pgHTML = hm => hm.replace(/-(\d)/g, '<span class="ovl">$1</span>');
  function subPanels() {
    const g = G.group(S.n), q = picked(), { t, set, out, closed, fam } = q, N = t.els.length, n = set.length, s = subs(), all_ = listing(set, t);
    stats([['Moves picked', `${n} of ${N}`, closed ? 'E is always in' : 'and the set is not closed'], ['A subgroup?', closed ? 'Yes' : 'Not yet', closed ? `point group ${fam.pg.sch}` : `${q.full.length - n} more needed`], ['Group left', closed ? sgHTML(fam.sg) : '–', closed ? (n === N ? 'the whole group' : `what is left of ${g.html}`) : 'needs a subgroup'], ['Teams', closed ? N / n : '–', closed ? `of copies: ${N} ÷ ${n}` : 'needs a subgroup']]);
    $('st-title').innerHTML = typeset(`Subgroups of ${g.html}`); $('st-cap').textContent = closed ? 'A dot on a ball and all its copies. The picked moves keep each colour on its own colour.' : 'A dot on a ball and all its copies. The green ones are made by the picked moves.';
    legend((closed ? [] : [[TEAL, 'swatch--stem', 'made by a picked move'], ['#ccd6dc', 'swatch--stem', 'made by another move'], [CORAL, 'swatch--box swatch--fill', 'list: a product that is missing']]).concat(closed && set.some(i => t.els[i].el.axis) ? [[ORANGE, 'swatch--stem', 'axis']] : [], closed && set.some(i => t.els[i].el.letter === 'm') ? [[BLUE, '', 'mirror']] : [], closed && set.some(i => t.els[i].el.kind === 'm' && t.els[i].el.letter !== 'm') ? [[GREEN, '', 'glide']] : [], closed && n < N ? [[TEAMS[0], 'swatch--stem', N / n > 12 ? 'one team (the 12 colours repeat)' : 'one colour: one team']] : [], [[GREY, 'swatch--ring', 'white dot: mirror image']]));
    setHTML($('info'), closed ? (n === N ? N === 1 ? '<b>E is the whole group.</b> Only the slides are left, so there is nothing smaller to find.' : `<b>All ${N} moves: the whole group.</b> Drop a move, or click a box in the map below.` : n === 1 ? '<b>E alone is a subgroup, the smallest one.</b> Pick a few more moves.' : `<b>${all_} is a subgroup.</b> Multiply any two of its moves and you get another of them.`) : `<b>Not a subgroup yet.</b> ${full(t.els[out[0].i])} · ${full(t.els[out[0].j])} = ${full(t.els[out[0].c])}, which you have not picked. The moves of a crystal must contain every product.`);
    $('pa-title').textContent = s.total === 1 ? 'The only subgroup' : `All ${s.total} subgroups, in ${s.fams.length} ${s.fams.length === 1 ? 'family' : 'families'}`; $('pa-cap').textContent = 'Click a box to pick its moves. The lower name is the space group left. A small number counts the equivalent copies, for example one for each cube axis. The numbers at the left count the moves.' + ($('pa-box').scrollWidth > $('pa-box').clientWidth + 2 ? ' Swipe the map sideways to see the rest.' : '');
    cv.setAttribute('aria-label', closed ? `A ball with ${N} copies of one dot, coloured in ${N / n} teams` : `A ball with ${N} copies of one dot`);
    setHTML($('pb-title'), closed ? (n === N ? `The whole group, ${fam.pg.sch}` : `The subgroup ${fam.pg.sch}`) : 'What is missing'); const go = closed ? links(fam) : [], m = closed ? fam.members.length : 1;
    setHTML($('opcard'), closed ? `<p><b>${all_}</b></p>${n < N ? `<p>A distortion that leaves exactly these moves, and every lattice slide, turns ${g.html} into <b>${sgHTML(fam.sg)}</b>, number ${fam.sg}.</p>` : ''}<p>Every team has ${n} cop${n === 1 ? 'y' : 'ies'}, so ${n} must divide ${N}: ${N} ÷ ${n} = ${N / n}.</p>${m > 1 ? `<p>There are ${m} subgroups like this one, pointing along different directions. A move of the crystal turns each into the next.</p>` : ''}${go.length ? `<p style="margin-bottom:6px">See it elsewhere in this lab:</p><div class="chips">${go.map((o, i) => `<button type="button" class="chip-btn" data-go="${i}">${o.label}</button>`).join('')}</div>` : ''}`
      : `<p>These products are not in your set:</p><p>${out.slice(0, 4).map(o => `${full(t.els[o.i])} · ${full(t.els[o.j])} = <b>${full(t.els[o.c])}</b>`).join('<br>')}</p><p>Keep adding what is missing and you reach ${q.full.length === N ? `<b>all ${N} moves</b>. The few you picked are enough to build the whole group.` : `the subgroup <b>${fam.pg.sch}</b>, with ${q.full.length} moves.`}</p><button type="button" class="chip-btn" data-close>Add what is missing</button>`);
  }
  // the list of groups: the common ones by family, or all the groups of a crystal system, or whatever matches the search box
  const SETS = [['Common', 'Most common'], ['cubic', 'Cubic'], ['hexagonal', 'Hexagonal'], ['trigonal', 'Trigonal'], ['tetragonal', 'Tetragonal'], ['orthorhombic', 'Orthorhombic'], ['monoclinic', 'Monoclinic'], ['triclinic', 'Triclinic']];
  const flat = t => plainText(t).toLowerCase().replace(/[\s,()]/g, ''), plainText = t => t.replace(/−/g, '-').replace(/[₀-₉]/g, c => c.charCodeAt(0) - 0x2080);
  const inSet = (n, set) => (set === 'Common' ? !!D.group(n).set : G.group(n).system === set);
  // other names people type for the crystals and lattices
  const ALIAS = { nacl: 'nacl', halite: 'nacl', salt: 'nacl', mgo: 'nacl', zincblende: 'gaas', sphalerite: 'gaas', zns: 'gaas', inas: 'gaas', halfheusler: 'gaas', si: 'diamond', ge: 'diamond', germanium: 'diamond', diamondstructure: 'diamond', bto: 'g38', sto: 'srtio3', ybco: 'g47',
    zno: 'gan', wurtzite: 'gan', corundum: 'al2o3', ruby: 'al2o3', calcite: 'al2o3', hcp: 'mg', graphene: 'graphite', hbn: 'hbn', cu: 'cu', ag: 'cu', au: 'cu', al: 'cu', gold: 'cu', silver: 'cu', aluminium: 'cu', aluminum: 'cu', fe: 'fe', w: 'fe', na: 'fe', tungsten: 'fe', sodium: 'fe', nbas: 'g109', tise2: 'tis2', bi2te3: 'bi2se3', bi2sr2cacu2o8: 'g37', bscco: 'g37', ndfeb: 'nd2fe14b', kdp: 'g43', kh2po4: 'g43', magnetite: 'spinel', fe3o4: 'spinel', olivine: 62, 'p21/n': 14, 'p21/a': 14, 'p21/b': 14, 'p2/n': 13, 'p2/a': 13, 'i2/a': 15, 'a2/a': 15, 'i2/m': 12, pbnm: 62, pnam: 62, pcmn: 62, pmcn: 62, abm2: 39, aba2: 41, cmca: 64, cmma: 67, ccca: 68 };
  // other words for a topic, as the captions of the crystals have it
  const TOPIC = { cuprate: 'copper oxide', cuprates: 'copper oxide', 'charge density wave': 'charge-density wave', cdw: 'charge-density wave', 'heavy fermion': 'heavy-fermion', 'spin peierls': 'spin-peierls', 'half-heusler': 'halfheusler', 'half heusler': 'halfheusler' };
  const has = (n, f) => G.group(n).reps.some(f), fixed = n => { const l = G.group(n).reps; return [0, 1, 2].some(i => { const v = [0, 0, 0]; l.forEach(o => [0, 1, 2].forEach(k => { v[k] += o.W[k][i]; })); return norm(v) > 1e-6; }); };
  // words that stand for a whole set of groups
  const KINDS = { fcc: n => G.group(n).system === 'cubic' && G.group(n).cen === 'F', bcc: n => G.group(n).system === 'cubic' && G.group(n).cen === 'I', centrosymmetric: n => has(n, o => [0, 1, 2].every(i => o.W[i][i] === -1) && det3(o.W) < 0), noncentrosymmetric: n => !KINDS.centrosymmetric(n), chiral: n => !has(n, o => det3(o.W) < 0), polar: fixed, symmorphic: n => G.group(n).symmorphic };
  // the groups that match, best first, each with the crystal that matched
  function found(q0) {
    const q = TOPIC[q0.trim().toLowerCase()] || q0, t = flat(q.replace(/[_#{}$]/g, '').replace(/^\s*(no\.?|number|group|sg)\s*(?=\d)/i, '')), bare = t.replace(/-/g, ''), nums = D.GROUPS.map(g => g.n); if (!t) return null;
    const plainly = l => l.map(n => ({ n, id: D.group(n).ids[0] }));
    if (/^\d+$/.test(t) && +t >= 1 && +t <= 230) return plainly([+t].concat(nums.filter(m => m !== +t && String(m).startsWith(t))));
    if (SETS.some(([id]) => id === t)) return plainly(nums.filter(n => G.group(n).system === t)); if (KINDS[t]) return plainly(nums.filter(KINDS[t]));
    const symbol = n => flat(G.group(n).text), pg = memo('pgs', () => nums.map(n => { const p = C.pointName(G.group(n).reps.map(o => o.W)); return [(p.sch[0] + plain(p.sch.slice(1))).toLowerCase(), flat(p.hm)]; })), same = nums.filter(n => pg[n - 1].includes(t));
    if (same.length) return plainly(nums.filter(n => symbol(n) === t && !same.includes(n)).concat(same.sort((a, b) => (symbol(b) === t) - (symbol(a) === t) || a - b)));
    const words = plainText(q.trim()).toLowerCase(), parts = x => (' ' + plainText(x || '').toLowerCase()).split(/[^\p{L}\p{N}-]+/u).join(' ') + ' ', says = (x, w) => parts(x).includes(' ' + w + (w.length < 4 ? ' ' : '')), other = ALIAS[t], bits = id => plainText(D.crystal(id).name).toLowerCase().split(/[\s,]+/);
    const hit = g => {
      const s = symbol(g.n), b = s.replace(/-/g, ''), rank = s === t ? 0 : b === bare ? 1 : b.startsWith(bare) && bare.length > 1 ? 2 : 9; if (rank < 9) return [rank, g.ids[0]];
      if (other === g.n) return [1, g.ids[0]];
      const names = g.ids.map(id => [id, flat(D.crystal(id).name)]), id = g.ids.find(i => i === other) || (names.find(n => n[1] === t || bits(n[0]).includes(t)) || [])[0]; if (id) return [id === other ? 2.5 : 3, id];
      const part = t.length > 1 && names.find(n => n[1].includes(t)); if (part) return [4, part[0]];
      if (words.length < 3) return null; const told = g.ids.find(i => says(D.crystal(i).why, words)); return told ? [5, told] : says(g.why, words) ? [5, g.ids[0]] : null;
    };
    const l = D.GROUPS.map(g => [hit(g), g.n]).filter(r => r[0]).sort((a, b) => a[0][0] - b[0][0] || a[1] - b[1]).map(r => ({ n: r[1], id: r[0][1] }));
    return !l.length && /[a-z]{4,}s$/i.test(words) ? found(words.slice(0, -1)) : l;
  }
  function pickers() {
    const chip = (n, id, name) => `<button type="button" class="chip-btn chip-btn--n" data-n="${n}"${id ? ` data-id="${id}"` : ''} aria-pressed="${n === S.n && (!id || !name || id === S.cr)}" title="${D.group(n).ids.map(i => D.crystal(i).name).join(', ')}"><small>${n}</small> ${sgHTML(n)}${name ? `<em>${D.crystal(id).name}</em>` : ''}</button>`, chips = l => `<div class="chips">${l.map(n => chip(n)).join('')}</div>`;
    const q = $('find').value.trim(), l = q ? found(q) : null; $('sets').hidden = !!l;
    setHTML($('sets'), SETS.map(([id, t]) => `<button type="button" class="chip-btn" data-set="${id}" aria-pressed="${id === S.set}">${t}</button>`).join(''));
    const list = l ? (l.length ? `<p class="ctrl__hint">${l.length === 1 ? 'One group matches' : l.length + ' groups match'}. Press Enter to open the first.</p><div class="chips">${l.map(o => chip(o.n, o.id, l.length <= 24)).join('')}</div>` : '<p class="ctrl__hint">No group or crystal matches. Try a number from 1 to 230, a symbol such as Pnma, a formula such as VO2, or a word such as Weyl.</p>')
      : S.set === 'Common' ? [...new Set(D.COMMON.map(g => g.set))].map(t => `<div class="lat-row"><span>${t === 'Lower' ? 'Lower symmetry' : t}</span>${chips(D.COMMON.filter(g => g.set === t).map(g => g.n))}</div>`).join('') : chips(D.GROUPS.filter(g => inSet(g.n, S.set)).map(g => g.n));
    setHTML($('groups'), list);
    const key = S.set + q + S.n; if ($('groups').dataset.at !== key) { $('groups').dataset.at = key; const on = $('groups').querySelector('[aria-pressed="true"]'), bx = $('groups'); if (on && bx.scrollHeight > bx.clientHeight) bx.scrollTop = on.offsetTop - bx.clientHeight / 2; }
  }
  function controls() {
    all('[data-modes]').forEach(e => { e.hidden = !e.dataset.modes.split(' ').includes(mode); }); all('.mode-intro').forEach(e => { e.hidden = e.dataset.for !== mode; });
    all('.tab').forEach(t => { const on = t.dataset.mode === mode; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on) $('lab').setAttribute('aria-labelledby', t.id); });
    all('.hop [data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode)); $('hop-name').textContent = mode === 'break' ? distort().name : crystalOf().name;
    setHTML($('presets'), PRESETS.map(([id, name, n]) => `<button type="button" class="preset" data-preset="${id}" aria-pressed="${S.cr === id}"><strong>${name}</strong><span>${sgHTML(n)}</span></button>`).join(''));
    pickers();
    const cr = crystalOf(), ids = D.group(S.n).ids; setHTML($('materials'), ids.map(id => `<button type="button" class="chip-btn" data-cr="${id}" aria-pressed="${id === S.cr}">${D.crystal(id).name}</button>`).join(''));
    setHTML($('source'), !cr.src ? '' : typeof cr.src === 'string' ? `Calculated cell, starting from a measured structure: <a href="https://next-gen.materialsproject.org/materials/${cr.src}" target="_blank" rel="noopener">${cr.src}</a>, Materials Project.` : `${cr.src[3] || 'Measured'} structure: ${cr.src[2] ? `<a href="https://doi.org/${cr.src[2]}" target="_blank" rel="noopener">${cr.src[0]}, ${cr.src[1]}</a>` : `${cr.src[0]}, ${cr.src[1]}`}, from the AFLOW encyclopedia.`);
    setHTML($('crystals'), D.DISTORT.map(c => `<button type="button" class="preset" data-c="${c.id}" aria-pressed="${c.id === S.dc}"><strong>${c.name}</strong><span>${c.sub}</span></button>`).join(''));
    all('[data-draw]').forEach(b => b.setAttribute('aria-pressed', b.dataset.draw === S.draw)); all('[data-show]').forEach(b => b.setAttribute('aria-pressed', b.dataset.show === show));
    const c = distort(), v = S.v[c.id], bx = $('sliders');
    if (bx.dataset.c !== c.id) { bx.dataset.c = c.id; bx.innerHTML = c.sliders.map(s => `<div class="ctrl"><div class="ctrl__row"><label for="s-${s.id}">${s.label}</label><output id="o-${s.id}"></output></div><input type="range" id="s-${s.id}" data-s="${s.id}" min="${s.min}" max="${s.max}" step="${s.step}"></div>`).join('') + (c.choice ? `<div class="ctrl"><span class="ctrl__name">${c.choice.label}</span><div class="seg" role="group" aria-label="${c.choice.label}">${c.choice.options.map(([d, l]) => `<button type="button" data-dir="${d}">${l}</button>`).join('')}</div></div>` : ''); }
    c.sliders.forEach(s => { $('s-' + s.id).value = v[s.id]; $('o-' + s.id).textContent = s.show ? s.show(v[s.id]) : v[s.id] + (s.unit[0] === '%' ? ' ' : '') + s.unit; }); all('[data-dir]', bx).forEach(b => b.setAttribute('aria-pressed', b.dataset.dir === v.dir));
  }
  // the address remembers the group, the crystal, the experiment and a named k, so that a link opens the same picture
  let touched = false; const nameOfK = () => { const q = kGeo().sp.points.find(o => norm(sub(o.k, S.k)) < 1e-6); return q ? q.name : ''; };
  function address() {
    if (!touched) return; const k = mode === 'k' ? nameOfK() : mode === 'break' ? S.dc : '', to = '#' + [S.n, S.cr, mode].concat(k ? encodeURIComponent(k) : []).join('-');
    if (to !== location.hash) try { history.replaceState(null, '', to); } catch (e) { touched = false; }
  }
  function openAddress() {
    let m; try { m = decodeURIComponent(location.hash).match(/^#(\d{1,3})-(\w+)-(ops|mult|sub|break|k)(?:-(.+))?$/); } catch (e) { return false; }
    if (!m || +m[1] < 1 || +m[1] > 230) return false; const ids = D.group(+m[1]).ids; setMode(m[3]); choose(+m[1], ids.includes(m[2]) ? m[2] : undefined);
    if (mode === 'k' && m[4] && kGeo().by[m[4]]) S.k = kGeo().by[m[4]].slice(); if (mode === 'break' && D.DISTORT.some(c => c.id === m[4])) S.dc = m[4]; return true;
  }
  let queued = false; function render() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; now(); }); } }
  function second() { if (mode === 'ops') drawAlong(); else if (mode === 'mult') drawSteps(); }
  function now() {
    controls(); address(); $('replay').textContent = mode === 'mult' ? 'Play the two moves' : 'Play the move'; $('second').hidden = mode === 'break' || mode === 'sub'; $('steps').hidden = mode !== 'mult'; $('tree').toggleAttribute('hidden', mode !== 'break'); $('map').toggleAttribute('hidden', mode !== 'sub');
    $('mag').classList.toggle('mag-view--mult', mode === 'mult' || mode === 'sub'); $('oplist').classList.toggle('op-panel--open', mode === 'mult'); $('oplist').classList.toggle('op-panel--pick', mode === 'sub'); $('pair').classList.toggle('plot-pair--map', mode === 'sub'); $('pa-box').classList.toggle('scrolls', mode === 'sub'); if (mode !== 'sub') $('pa-box').style.height = '';
    $('scrub-label').textContent = mode === 'k' ? 'Walk along the path' : 'Step through the move'; $('scrub').max = mode === 'k' ? 1000 : 100; $('scrub').step = mode === 'k' ? 10 : 1; $('scrub').classList.remove('off'); $('coords').hidden = !(mode === 'ops' && S.draw !== 'crystal'); all('[data-x]').forEach(e => { if (e !== document.activeElement) e.value = +S.x[+e.dataset.x].toFixed(3); });
    if (mode === 'sub') { drawPicks(); drawTeams(); drawMap(); subPanels(); centreMap(); return; }
    if (mode === 'k') { listOps(); drawZone(); panels(); const v = onPath(kGeo()); $('scrub').value = v === null ? 0 : Math.round(v * 1000); $('scrub').classList.toggle('off', v === null); if (v === null) $('scrub-label').textContent = 'k is not on the path. Slide to go there'; return; }
    if (mode === 'mult') drawTable(); else listOps(); const res = drawStage(); second(); if (mode === 'break') drawTree(); panels(res); $('scrub').value = Math.round(mode === 'mult' ? 50 * (S.step + p) : p * 100);
  }
  function play() {
    cancelAnimationFrame(raf); const two = mode === 'mult'; if (still) { S.step = two ? 1 : 0; p = 1; return render(); }
    let t0 = performance.now(); const T = two ? 1500 : 1900; p = 0; S.step = 0;
    const step = t => { const u = Math.min(1, Math.max(0, (t - t0) / T)); p = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; const res = drawStage(); if (mode === 'ops') drawAlong(); $('scrub').value = Math.round(two ? 50 * (S.step + p) : p * 100);
      if (u < 1 || (two && !S.step && t - t0 < T + 350)) raf = requestAnimationFrame(step); else if (two && !S.step) { S.step = 1; p = 0; t0 = t; raf = requestAnimationFrame(step); } else { p = 1; panels(res); } };
    now(); raf = requestAnimationFrame(step);
  }
  const rest = () => { cancelAnimationFrame(raf); p = 0; S.step = 0; };

  // ---------- pointer and keys ----------
  const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let drag = null;
  const under = (q, touch) => { if (mode !== 'ops' || S.draw === 'crystal' || (p > 0.001 && p < 0.999)) return null; const l = hits.filter(o => (touch ? C.isInt(sub(o.a.f, S.x), 1e-4) : true) && Math.hypot(o.q[0] - q[0], o.q[1] - q[1]) < Math.max(touch ? 24 : 14, o.a.r * o.q[3] + 3)).sort((a, b) => a.q[2] - b.q[2]); return l[0] || null; };
  const redraw = () => { if (mode === 'sub') drawTeams(); else if (mode === 'k') drawZone(); else { drawStage(); if (mode === 'mult') drawSteps(); } };
  cv.addEventListener('pointerdown', e => { const q = pos(e), h = under(q, e.pointerType === 'touch'); if (h && p > 0.999) { rest(); render(); } drag = { q, h, last: q, moved: false }; if (h) { const o = h.a.ops[0]; drag.W = inv3(o.W); drag.w = add(o.w, sub(h.a.f, add(mv(o.W, S.x), o.w)).map(Math.round)); drag.r = mv(block().M, h.a.f); } cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    const q = pos(e); if (!drag) { cv.style.cursor = under(q) ? 'pointer' : mode === 'k' && hits.some(o => Math.hypot(o.q[0] - q[0], o.q[1] - q[1]) < 14) ? 'pointer' : 'grab'; return; }
    if (!drag.moved && Math.hypot(q[0] - drag.q[0], q[1] - drag.q[1]) < 4) return; drag.moved = true; cv.style.cursor = 'grabbing';
    if (drag.h) { const M = block().M, g = G.group(S.n), r = add(drag.r, add(scl(P0.right, (q[0] - drag.q[0]) / P0.sc), scl(P0.up, -(q[1] - drag.q[1]) / P0.sc))), x = mv(drag.W, sub(mv(inv3(M), r), drag.w)); S.x = C.mod1(C.snap(g, x, M, 0.028).x); return render(); }
    view.yaw += (q[0] - drag.last[0]) * 0.008 * -1; if (e.pointerType !== 'touch') view.pitch = Math.max(-1.55, Math.min(1.55, view.pitch + (q[1] - drag.last[1]) * 0.008)); drag.last = q; redraw();
  });
  const drop = e => { if (drag && !drag.moved && mode === 'k' && e.type === 'pointerup') { const h = hits.map(o => [Math.hypot(o.q[0] - drag.q[0], o.q[1] - drag.q[1]), o]).sort((a, b) => a[0] - b[0])[0]; if (h && h[0] < 18) { S.k = h[1].k.slice(); render(); } } drag = null; cv.style.cursor = ''; };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  // on a touch screen a sideways swipe turns the picture and an upright one scrolls the page, unless it starts on an atom
  cv.addEventListener('touchstart', e => { if (e.touches.length === 1) { const r = cv.getBoundingClientRect(); if (under([e.touches[0].clientX - r.left, e.touches[0].clientY - r.top], true)) e.preventDefault(); } }, { passive: false });
  cv.addEventListener('keydown', e => { const d = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key]; if (!d) return; e.preventDefault(); view.yaw += d[0]; view.pitch = Math.max(-1.55, Math.min(1.55, view.pitch + d[1])); redraw(); });
  $('second').addEventListener('click', e => { if (mode !== 'k' || !strip) return; const r = $('second').getBoundingClientRect(); kAt(Math.max(0, Math.min(1, (e.clientX - r.left - strip.L) / (strip.R - strip.L)))); render(); });

  // ---------- controls ----------
  const genK = () => { const s = kGeo(); let k = [0.21, 0.13, 0.08]; while (!inZone(s, k)) k = scl(k, 0.7); return k; };
  // where the one atom starts: on a three-fold axis in the largest groups, so that the picture is not crowded at once
  const spot = n => (S.draw === 'atom' && G.group(n).all.length > 48 && G.group(n).system === 'cubic' ? [0.2, 0.2, 0.2] : SPOT.slice());
  function choose(n, id) {
    const hex = Math.abs(G.group(S.n).M[0][1]) > 1e-6, was = mode === 'k' ? nameOfK() : ''; rest(); S.bare = false; S.n = n; if (!inSet(n, S.set)) S.set = D.group(n).set ? 'Common' : G.group(n).system; if (hex !== Math.abs(G.group(n).M[0][1]) > 1e-6) look(); S.cr = id || D.group(n).ids[0]; S.op = 1; S.kop = 1; S.x = spot(n); S.walk = undefined; const t = tab(), N = t.els.length, m = t.els.findIndex(e => det3(e.op.W) < 0), a = t.els.findIndex(e => Math.abs(+e.el.kind) >= 3); const at = kind => t.els.findIndex(e => e.el.kind === kind), b = m < 0 ? at('2') : at('m') >= 0 ? at('m') : m; S.cell = [Math.max(1, a), Math.max(1, b)].map(i => Math.min(N - 1, i));
    // start the table on two moves whose order matters, if there are any
    const differ = (i, j) => t.cells[i][j] !== t.cells[j][i]; if (!t.abelian && !differ(...S.cell)) { const j = t.els.findIndex((_, q) => differ(S.cell[0], q)); if (j > 0) S.cell[1] = j; }
    const f = subs().fams; S.pick = f.length > 1 ? f[1].rep.slice() : [0]; const sp = kGeo().sp; S.k = (sp.points.find(q => was && q.name === was) || sp.points[1] || sp.points[0]).k.slice(); const l = C.little(n, S.k), best = l.findIndex(o => o.keep && norm(o.G) > 1e-6); S.kop = best > 0 ? best : Math.min(1, l.length - 1);
  }
  const toLab = () => (window.innerWidth < 981 ? document.querySelector('.plot-card') : $('lab')).scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
  function look() { const hex = mode !== 'break' && Math.abs(G.group(S.n).M[0][1]) > 1e-6; [view.yaw, view.pitch] = VIEW[mode === 'k' ? 'k' : hex ? 'hex' : 'crystal']; }
  function setMode(m) { const from = mode; mode = m; if ((m === 'k') !== (from === 'k') || (m === 'break') !== (from === 'break')) look(); rest(); if (m === 'k' || m === 'sub') hits = []; $('oplist')._h = null; $('oplist').innerHTML = ''; $('oplist').scrollTop = 0; render(); }
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset; touched = true;
    if (d.mode) return setMode(d.mode);
    if (d.preset) { $('find').value = ''; const n = PRESETS.find(q => q[0] === d.preset)[2]; choose(n, d.preset); S.draw = 'crystal'; return render(); }
    if (d.set) { S.set = d.set; return render(); }
    if (d.n && b.closest('#groups')) { choose(+d.n, d.id); return render(); }
    if (d.cr) { const was = nameOfK(), at = kGeo().sp.points.findIndex(q => q.name === was); rest(); S.cr = d.cr; const pts = kGeo().sp.points, to = pts.find(q => was && q.name === was) || pts[at]; if (to) S.k = to.k.slice(); S.walk = undefined; return render(); }
    if (d.show) { show = d.show; return render(); }
    if (d.draw) { rest(); S.draw = d.draw; S.bare = false; if (norm(sub(S.x, SPOT)) < 1e-6 || norm(sub(S.x, [0.2, 0.2, 0.2])) < 1e-6) S.x = spot(S.n); return render(); }
    if (b.id === 'bare') { S.bare = !S.bare; return play(); }
    if (b.id === 'full') { const card = $('stage-card'); if (document.fullscreenElement) document.exitFullscreen(); else card.requestFullscreen().catch(() => { b.hidden = true; }); return; }
    if (d.c) { rest(); S.dc = d.c; S.bop = 1; return render(); }
    if (d.dir) { rest(); S.v[S.dc].dir = d.dir; keepOp(() => {}); return render(); }
    if (d.cls) { const cl = tab().classes[+d.cls], on = cl.every(i => S.pick.includes(i)); S.pick = (on ? S.pick.filter(i => !cl.includes(i)) : [...new Set(S.pick.concat(cl))]).sort((a, c) => a - c); return now(); }
    if (d.pick) { const i = +d.pick; S.pick = S.pick.includes(i) ? S.pick.filter(j => j !== i) : S.pick.concat(i).sort((a, c) => a - c); return now(); }
    if (d.close !== undefined) { S.pick = C.closure(tab(), S.pick); return render(); }
    if (d.go) { const o = links(picked().fam)[+d.go]; if (o.dc) { setMode('break'); S.dc = o.dc; S.v[o.dc] = Object.assign({}, S.v[o.dc], o.v); S.bop = 1; } else { setMode('k'); S.k = o.k.slice(); } now(); toLab(); return; }
    if (d.k) { S.walk = undefined; S.k = d.k === 'any' ? genK() : kGeo().by[d.k].slice(); return render(); }
    if (d.i !== undefined) { const i = +d.i; if (mode === 'k') { S.kop = i; return render(); } if (mode === 'ops') { S.op = i; S.bare = false; } else S.bop = i; return play(); }
    if (d.q) return load(d.q);
    if (b.id === 'see') return toLab();
    if (d.view) { if (d.view === 'reset') look(); else { const M = block().M, a = +d.view, v = [M[0][a], M[1][a], M[2][a]], L = norm(v), u = scl(v, -1 / L); view.pitch = Math.max(-1.55, Math.min(1.55, Math.asin(-u[2]))); view.yaw = Math.hypot(u[0], u[1]) < 1e-6 ? 0 : Math.atan2(u[0], u[1]); } return render(); }
    if (b.id === 'replay') return play();
    if (b.id === 'reset') { const m = mode; if (m === 'break') { rest(); const f = fresh(); S.v = f.v; S.dc = f.dc; S.bop = 1; } else { $('find').value = ''; S.set = 'Common'; choose(227, 'diamond'); S.draw = 'crystal'; } look(); show = 'one'; return render(); }
  });
  function keepOp(f) { const l = broken().list, o = l[Math.min(S.bop, l.length - 1)]; f(); const i = broken().list.findIndex(q => o && q.name.html === o.name.html && q.name.whereText === o.name.whereText); S.bop = i >= 0 ? i : 1; }
  const keyed = (id, attr, f) => { const h = e => { const b = e.target.closest(`[data-${attr}]`); if (!b || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); const k = b.dataset[attr]; f(k); now(); const n = $(id).querySelector(`[data-${attr}="${k}"]`); if (n) n.focus({ preventScroll: true }); }; $(id).addEventListener('click', h); $(id).addEventListener('keydown', h); };
  keyed('map', 'fam', k => { S.pick = subs().fams[+k].rep.slice(); });
  keyed('tree', 'tree', k => { const v = settingsFor(distort(), +k); if (v) { rest(); keepOp(() => { S.v[S.dc] = Object.assign({}, S.v[S.dc], v); }); } });
  $('sliders').addEventListener('input', e => { const k = e.target.dataset.s; if (!k) return; rest(); keepOp(() => { S.v[S.dc] = Object.assign({}, S.v[S.dc], { [k]: +e.target.value }); }); render(); });
  $('find').addEventListener('input', () => render());
  $('find').addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); const l = found(e.target.value); if (l && l.length) { touched = true; choose(l[0].n, l[0].id); render(); } });
  $('coords').addEventListener('input', e => { const i = +e.target.dataset.x, v = parseFloat(e.target.value); if (!Number.isFinite(v)) return; rest(); S.x = S.x.slice(); S.x[i] = C.mod1([v, 0, 0])[0]; render(); });
  $('oplist').addEventListener('change', e => { if (e.target.id === 'sel-a') S.cell[0] = +e.target.value; else if (e.target.id === 'sel-b') S.cell[1] = +e.target.value; else return; play(); });
  $('oplist').addEventListener('click', e => { if (e.target.id !== 'mcanvas' || !tg) return; const r = e.target.getBoundingClientRect(), i = Math.floor((e.clientY - r.top - tg.head) / tg.u), j = Math.floor((e.clientX - r.left - tg.head) / tg.u); if (i < 0 && j >= 0) S.cell[1] = Math.min(j, tg.N - 1); else if (j < 0 && i >= 0) S.cell[0] = Math.min(i, tg.N - 1); else if (i >= 0 && j >= 0 && i < tg.N && j < tg.N) S.cell = [i, j]; else return; const see = cv.getBoundingClientRect(); if (see.bottom < 0.6 * see.height) cv.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); play(); });
  // one stop for the Tab key, and arrow keys inside the list of moves
  $('oplist').addEventListener('keydown', e => { const b = e.target.closest('.op-btn'); if (!b) return; const l = all('.op-btn', $('oplist')), i = l.indexOf(b), j = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: l.length - 1 }[e.key]; if (j === undefined) return; e.preventDefault(); if (l[j]) { b.tabIndex = -1; l[j].tabIndex = 0; l[j].focus(); } });
  $('full').hidden = !document.fullscreenEnabled; document.addEventListener('fullscreenchange', () => { $('full').textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; render(); });
  $('oplist').addEventListener('pointermove', e => { if (e.target.id !== 'mcanvas' || !tg) return; const r = e.target.getBoundingClientRect(), i = Math.floor((e.clientY - r.top - tg.head) / tg.u), j = Math.floor((e.clientX - r.left - tg.head) / tg.u), on = i >= 0 && j >= 0 && i < tg.N && j < tg.N; setHTML($('mhover'), on ? hoverText(j, i) : hoverText(S.cell[1], S.cell[0])); });
  $('scrub').addEventListener('input', e => { cancelAnimationFrame(raf); if (mode === 'k') { kAt(+e.target.value / 1000); e.target.classList.remove('off'); $('scrub-label').textContent = 'Walk along the path'; listOps(); drawZone(); panels(); return; } p = +e.target.value / 100; if (mode === 'mult') { S.step = p > 0.5 ? 1 : 0; p = S.step ? 2 * p - 1 : 2 * p; } const res = drawStage(); second(); panels(res); });
  document.querySelector('[role="tablist"]').addEventListener('keydown', e => { const t = all('.tab'), i = t.indexOf(document.activeElement), j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: t.length - 1 }[e.key]; if (i < 0 || j === undefined) return; const n = t[(j + t.length) % t.length]; setMode(n.dataset.mode); n.focus(); });
  // the predict-first examples
  const find = (n, name, where) => C.moves(n).findIndex(o => o.name.text === name && (!where || o.name.whereText === where));
  function load(q) {
    show = 'one'; $('find').value = ''; const start = (m, n, id) => { setMode(m); if (n) { choose(n, id); S.draw = 'crystal'; } };
    if (q === 'screw') { start('ops', 227); S.op = find(227, 'C₄', '[001]'); }
    if (q === 'site') { start('ops', 225, 'cu'); S.draw = 'atom'; S.x = [0, 0, 0]; }
    if (q === 'chiral') { start('ops', 152); S.op = 1; }
    if (q === 'order') { start('mult', 227); S.cell = [find(227, 'C₄', '[001]'), find(227, 'C₃', '[111]')]; }
    if (q === 'glide') { start('mult', 14); S.cell = [3, 3]; }
    if (q === 'build') { start('sub', 216); S.pick = [0, find(216, 'C₃', '[111]'), find(216, 'S₄', '[001]')].sort((a, b) => a - b); }
    if (q === 'gaas') { start('sub', 227); S.pick = [0]; }
    if (q === 'polar') { start('break'); S.dc = 'ferro'; S.v.ferro = { push: 0, stretch: 0, dir: '111' }; S.bop = 1; }
    if (q === 'bain') { start('break'); S.dc = 'bain'; S.v.bain = { bain: 0, diff: 0 }; S.bop = 1; }
    if (q === 'x') { start('k', 227); S.k = [0, 0, 0]; }
    if (q === 'stick') { start('k', 194); S.k = [0, 0, 0.5]; }
    now(); toLab();
  }
  choose(227, 'diamond'); if (openAddress()) requestAnimationFrame(toLab); window.addEventListener('hashchange', () => { if (openAddress()) { render(); toLab(); } });
  const resized = new ResizeObserver(() => render()); resized.observe(cv.parentElement); resized.observe($('pa-box')); if (document.fonts && document.fonts.ready) document.fonts.ready.then(render); now();
})();
