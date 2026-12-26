/* Projection lab: page logic and drawing. The orbitals, projections and Hamiltonians come from physics.js (window.PRJ),
   the groups and character tables from the wallpaper groups lab (window.WP). */
(function () {
  'use strict';
  const C = window.PRJ, W = window.WP, { mv, inv, norm, add, sub } = W;
  const $ = id => document.getElementById(id), all = (s, r) => [...(r || document).querySelectorAll(s)];
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INK = '#14232c', GREY = '#5f7382', TEAL = '#0c8375', CORAL = '#cf4436', GOLD = '#d9932b', SLATE = '#4d6475', AMBER = '#a86400', VIOLET = '#5b3596';

  // ---------- state ----------
  const START = { 1: 0, 2: 4, 3: 2, 4: 0, 5: 1, 6: 8, 7: 3, 8: 2, 9: 5, 10: 3, 11: 5, 12: 2, 13: 3, 14: 3, 15: 2, 16: 3, 17: 3 };   // the place each group opens with
  const HOPS = () => ({ 0: { a1: -1, a2: -0.3 }, 1: { a1: 1, b1: -0.3, a2: 0.4, b2: -0.1 }, 2: { a1: -0.8, b1: 0.4, a2: -0.2, b2: 0.1 } });
  const fresh = () => ({ n: 11, site: 5, x: 0.2, y: 0.2, m: 0, range: 1, t: HOPS(), ir: 3, j: 0, step: 8, show: 'sum', cls: 4, lev: 0, part: 0, at: null, im: false, sym: null });
  let S = fresh(), mode = 'fit', anim = null, raf = 0, timer = 0, playing = false, landing = false, quiz = null;
  const cache = new Map(), memo = (k, f) => { if (!cache.has(k)) { if (cache.size > 80) cache.clear(); cache.set(k, f()); } return cache.get(k); };
  const model = (m = S.m) => memo(['m', S.n, S.site, S.x, S.y, m].join(), () => C.build(S.n, S.site, S.x, S.y, m));
  const proj = () => memo(['p', S.n, S.site, S.x, S.y, S.m, S.ir, S.j].join(), () => C.projection(model(), S.ir, S.j));
  const hop = () => memo(['h', S.n, S.site, S.x, S.y, S.m, S.range].join(), () => C.hopping(model(), S.range));
  const sol = () => memo(['s', S.n, S.site, S.x, S.y, S.m, S.range, JSON.stringify(S.t[S.m])].join(), () => C.solve(model(), hop().parts, S.t[S.m]));

  // ---------- words and numbers ----------
  const PLAIN = { '¹': 1, '₀': 0, '₁': 1, '₂': 2, '₃': 3, '₄': 4, '₅': 5, '₆': 6, 'ᵥ': 'v', 'ₛ': 's', '²': 2, '³': 3, '⁵': 5 }, plain = t => t.replace(/./g, c => PLAIN[c]);
  const typeset = h => h.replace(/<[^>]*>|[₀-₆ᵥₛ]+|[¹²³⁵]+/g, m => (m[0] === '<' ? m : /[¹²³⁵]/.test(m) ? `<sup>${plain(m)}</sup>` : `<sub>${plain(m)}</sub>`));
  function setHTML(el, h) {
    if (el._h === h) return; el._h = h;
    const f = el.contains(document.activeElement) && document.activeElement !== el ? document.activeElement : null, key = f && Object.keys(f.dataset)[0], sel = key && `[data-${key}="${f.dataset[key]}"]`;
    el.innerHTML = typeset(h);
    if (sel) { const n = el.querySelector(sel); if (n) n.focus({ preventScroll: true }); }
  }
  const minus = s => String(s).replace('-', '−');
  // an exact form if there is a simple one, else three decimals
  function nice(x, d = 3) {
    if (Math.abs(x) < 1e-9) return '0'; const s = x < 0 ? '−' : '', a = Math.abs(x), whole = v => Math.abs(v - Math.round(v)) < 1e-7 && Math.round(v) > 0;
    for (const q of [1, 2, 3, 4, 6, 8, 12]) if (whole(a * q)) return s + Math.round(a * q) + (q > 1 ? '/' + q : '');
    for (const r of [2, 3, 6]) for (const q of [1, 2, 3, 4, 6]) if (whole(a * q / Math.sqrt(r))) { const p = Math.round(a * q / Math.sqrt(r)); return `${s}${p > 1 ? p : ''}√${r}${q > 1 ? '/' + q : ''}`; }
    return s + a.toFixed(d);
  }
  const isNice = x => !/\./.test(nice(x));
  const num = (x, d = 2) => { const v = Math.abs(x) < 0.5 * 10 ** -d ? 0 : x; return minus(String(Number(v.toFixed(d)))); };
  const sup = h => `<sup>${h}</sup>`;
  function cx(z, f = nice) {   // a complex number: plain if real, else size and angle
    const [a, b] = z; if (Math.abs(b) < 1e-9) return f(a); if (Math.abs(a) < 1e-9) { const m = f(b).match(/^(−?)(\d*\.?\d*)(√\d)?(\/\d+)?$/); return `${m[1]}${m[2] === '1' ? '' : m[2]}i${m[3] || ''}${m[4] || ''}`; }
    const r = Math.hypot(a, b), d = Math.round(Math.atan2(b, a) * 1800 / Math.PI) / 10; return `${f(r) === '1' ? '' : (f(r).includes('/') ? `(${f(r)})` : f(r)) + ' '}e${sup(`${d < 0 ? '−' : ''}i${Math.abs(d)}°`)}`;
  }
  const IRR = r => `<b class="irr">${r.name}</b>`;
  const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  const KIND = [
    { html: 's or p<sub>z</sub>', also: 'No move of the plane changes these two, or d<sub>z²</sub>, so they follow the same rules.' },
    { html: 'p<sub>x</sub>, p<sub>y</sub>', also: 'd<sub>xz</sub> and d<sub>yz</sub> behave the same way: they turn like x and y.' },
    { html: 'd<sub>x²−y²</sub>, d<sub>xy</sub>', also: 'The two d orbitals that lie flat in the plane.' }
  ];
  const orbName = (M, i) => { const a = Math.floor(i / M.dim) + 1, p = i % M.dim; return M.m === 0 ? String(a) : `${a}<sub>${M.m === 1 ? 'xy'[p] : ['x²−y²', 'xy'][p]}</sub>`; };
  // a label with a or b for the two partners of a pair, and (1), (2) .. if the label appears more than once
  const tag = (M, b) => { const n = b.row.name, sub = (/[₀-₆]/.test(n) ? n.match(/[₀-₆]+/)[0] : '') + (b.row.dim > 1 ? 'ab'[b.partner] : ''); return `<span class="irr">${n.replace(/[₀-₆]+/, '')}${sub ? `<sub>${typeset(sub).replace(/<\/?sub>/g, '')}</sub>` : ''}</span>${M.count[b.ir] > 1 ? `<span class="copy">(${b.copy + 1})</span>` : ''}`; };
  const phi = (M, i) => `φ<sub>${orbName(M, i).replace(/<\/?sub>/g, ' ').trim()}</sub>`;
  const el = q => { const w = q.shift, h = q.name.html; return norm(w) < 1e-6 ? h : `{${h}|(${nice(w[0])},${nice(w[1])})}`; };
  const at = (v, i) => [v.re[i], v.im[i]];
  function tidy(v) {   // the same state with its first largest coefficient set to one
    let k = 0; v.re.forEach((x, i) => { if (Math.hypot(...at(v, i)) > Math.hypot(...at(v, k)) + 1e-7) k = i; }); const [a, b] = at(v, k), r = a * a + b * b; if (r < 1e-14) return v; return C.lin([[[a / r, -b / r], v]]);
  }
  // a state in words: (1, −1, 1, −1) for a few s orbitals, else a sum over orbitals
  function sum(terms) { return terms.length ? terms.map(([c, s], i) => { const neg = c[0] === '−', t = neg ? c.slice(1) : c; return `${i ? (neg ? ' − ' : ' + ') : neg ? '−' : ''}${t === '1' ? '' : (/^[^()<]*\/[^()<]*$/.test(t) ? `(${t})` : t) + '&#8202;'}${s}`; }).join('') : '0'; }
  function state(M, v) {
    if (M.m === 0 && M.D <= 6) return `(${v.re.map((x, i) => cx(at(v, i))).join(', ')})`;
    return sum(v.re.map((x, i) => [at(v, i), i]).filter(([z]) => Math.hypot(...z) > 1e-7).map(([z, i]) => [cx(z), phi(M, i)]));
  }
  const symbol = id => { const k = id[0], s = id[1]; return `<i>t</i><sub>${(S.m ? (S.m === 1 ? { a: 'σ', b: 'π' } : { a: '∥', b: '⊥' })[k] : '') + (S.range === 2 ? s : '')}</sub>`.replace('<sub></sub>', ''); };
  const expr = (parts, get) => sum(parts.map(p => [get(p), p.id]).filter(([z]) => Math.hypot(...z) > 1e-9).map(([z, id]) => { const c = cx(z); return [c.includes('<') ? `(${c})` : c, symbol(id)]; }));

  // ---------- canvas ----------
  const FONT = (px, w = 600) => `${w} ${px}px Inter, system-ui, sans-serif`;
  function size(c) {
    const r = c.parentElement.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 3), w = Math.max(200, Math.round(r.width)), h = Math.max(160, Math.round(r.height));
    if (c._w !== w || c._h !== h || c._d !== d) { c.width = w * d; c.height = h * d; c.style.width = w + 'px'; c.style.height = h + 'px'; c._w = w; c._h = h; c._d = d; }
    const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return { x, w, h };
  }
  function disc(x, q, r, fill, line, lw = 1.5) { x.beginPath(); x.arc(q[0], q[1], r, 0, 7); if (fill) { x.fillStyle = fill; x.fill(); } if (line) { x.strokeStyle = line; x.lineWidth = lw; x.stroke(); } }
  function seg(x, a, b, col, lw = 1.5, dash = []) { x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.strokeStyle = col; x.lineWidth = lw; x.setLineDash(dash); x.stroke(); x.setLineDash([]); }
  function say(x, t, q, col = GREY, px = 13, w = 600, halo = '#fff') { x.font = FONT(px, w); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; if (halo) { x.strokeStyle = halo; x.lineWidth = 4; x.strokeText(t, q[0], q[1]); } x.fillStyle = col; x.fillText(t, q[0], q[1]); }
  // an orbital seen from above, with coefficient s, or (c, s) on the pair cos(m a), sin(m a). squash: 1, or less while a mirror turns it over
  function orbital(x, q, m, c, R, alpha = 1, squash = 1) {
    x.save(); x.globalAlpha = alpha; const L = Math.hypot(...c); if (L < 0.02) { x.restore(); return; } const r = R * Math.sqrt(Math.min(1.2, L)), col = s => (s > 0 ? '#4fa89c' : '#dd7a70'), edge = s => (s > 0 ? TEAL : CORAL);
    if (!m) { x.beginPath(); x.arc(q[0], q[1], r * 0.8, 0, 7); x.fillStyle = col(c[0]); x.fill(); x.strokeStyle = edge(c[0]); x.lineWidth = 1.5; x.stroke(); }
    else { const a0 = Math.atan2(c[1], c[0]) / m; for (let k = 0; k < 2 * m; k++) { const s = k % 2 ? -1 : 1; x.save(); x.translate(q[0], q[1]); x.rotate(-(a0 + k * Math.PI / m)); x.beginPath(); x.ellipse(r * 0.6, 0, r * 0.58, r * (m === 1 ? 0.42 : 0.28) * squash, 0, 0, 7); x.fillStyle = col(s); x.fill(); x.strokeStyle = edge(s); x.lineWidth = 1.2; x.stroke(); x.restore(); } }
    x.restore();
  }
  function arrow(x, a, b, col, lw = 2.5) { const d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d); if (L < 3) return; const h = Math.min(10, L * 0.6), u = [d[0] / L, d[1] / L]; seg(x, a, [b[0] - u[0] * h * 0.7, b[1] - u[1] * h * 0.7], col, lw); x.beginPath(); x.moveTo(b[0], b[1]); x.lineTo(b[0] - h * u[0] - h * 0.5 * u[1], b[1] - h * u[1] + h * 0.5 * u[0]); x.lineTo(b[0] - h * u[0] + h * 0.5 * u[1], b[1] - h * u[1] - h * 0.5 * u[0]); x.closePath(); x.fillStyle = col; x.fill(); }

  // the crystal: the numbered atoms of one cell, their copies next door, and whatever the tab puts on them
  function frame() {
    const p = size($('pic')), M = model(), cell = W.zone(M.P), far = Math.max(...cell.map(norm)), out = Math.max(...M.atoms.map(a => norm(a.r))), R = Math.max(far * 1.12, out + 0.3), sc = Math.min(p.w, p.h) / 2 / R, F = r => [p.w / 2 + r[0] * sc, p.h / 2 - r[1] * sc];
    const near = C.bonds(M)[0].d; return Object.assign(p, { M, cell, sc, F, half: [p.w / 2 / sc, p.h / 2 / sc], R: Math.max(9, Math.min(38, (mode === 'hop' ? 0.36 : 0.52) * near * sc, 0.24 * sc)) });
  }
  function copies(f) {   // whole-cell slides that bring some atom into view
    const o = []; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const T = mv(f.M.P, [i, j]); if (Math.abs(T[0]) < f.half[0] + 1 && Math.abs(T[1]) < f.half[1] + 1) o.push({ T, home: !i && !j }); } return o;
  }
  function backdrop(f) { const { x, F } = f; x.beginPath(); f.cell.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...F(p))); x.closePath(); x.fillStyle = '#f6f9fa'; x.fill(); x.strokeStyle = '#b9c8d0'; x.lineWidth = 1.3; x.setLineDash([5, 4]); x.stroke(); x.setLineDash([]); }
  function pattern(f, v, o = {}) {   // v: real coefficients
    const { x, F, M, R } = f, d = M.dim;
    copies(f).forEach(({ T, home }) => M.atoms.forEach((a, j) => { const q = F(add(a.r, T)), c = v.slice(j * d, j * d + d); orbital(x, q, M.m, c, R, home ? 1 : 0.28); if (!home || !worth(f, v[j])) disc(x, q, home ? 3 : 2, home ? INK : '#a9bcc5'); }));
    numbers(f, o.ring);
    if (o.values) M.atoms.forEach((a, j) => { if (worth(f, v[j])) amount(f, a, v[j]); });
  }
  // the coefficient, written on an s orbital that is big enough for it
  const worth = (f, z, big = 1) => !f.M.m && Math.sqrt(Math.abs(z) / big) * f.R > 15;
  function amount(f, a, z) { const t = isNice(z) ? nice(z) : num(z); say(f.x, (t[0] === '−' ? '' : '+') + t, f.F(a.r), INK, f.R > 26 ? 14 : 12, 700, null); }
  function numbers(f, ringed = -1) {   // each number goes where it is farthest from the other atoms, outward if there is a choice
    const { x, F, M, R } = f, others = copies(f).flatMap(({ T }) => M.atoms.map(a => add(a.r, T)));
    M.atoms.forEach((a, j) => {
      const n = norm(a.r), out = n < 1e-3 ? 0.8 : Math.atan2(a.r[1], a.r[0]), L = (R * (M.m || j === ringed ? 1.1 : 0.85) + (j === ringed ? 15 : 11)) / f.sc; let best = null;
      for (let k = 0; k < 16; k++) { const t = out + k * Math.PI / 8, q = add(a.r, [L * Math.cos(t), L * Math.sin(t)]), d = Math.min(0.5, ...others.filter(o => norm(sub(o, a.r)) > 1e-6).map(o => norm(sub(o, q)))) + 0.06 * Math.cos(t - out); if (!best || d > best.d + 1e-6) best = { d, q }; }
      say(x, String(j + 1), F(best.q), INK, 14, 700);
    });
  }
  // a move, chosen so that atom j lands on an atom of the home cell
  function homing(M, q, j) { return W.classify({ W: q.e.op.W, w: add(q.shift, mv(inv(M.g.M), q.to[j].T)) }, M.g.M); }
  function element(f, e) {
    const { x, F } = f; if (e.kind === 'm' || e.kind === 'g') { const L = 9; seg(x, F(add(e.c, W.scl(e.u, -L))), F(add(e.c, W.scl(e.u, L))), GOLD, 2.6, e.kind === 'g' ? [9, 6] : []); }
    else if (e.kind === 'r') { const q = F(e.c); disc(x, q, 6, '#fff', GOLD, 3); }
  }
  function flying(f, e, j, c, p, alpha) {   // orbital j, part of the way p through the move e
    const { x, F, M, R } = f, r = M.atoms[j].r, to = W.moved(e, r, p); if (!M.m) { orbital(x, F(to), 0, c, R, alpha); return to; }
    const a0 = Math.atan2(c[1], c[0]) / M.m, L = Math.hypot(...c), tip = sub(W.moved(e, add(r, [Math.cos(a0), Math.sin(a0)]), p), to), side = sub(W.moved(e, add(r, [-Math.sin(a0), Math.cos(a0)]), p), to), h = norm(tip) >= norm(side) ? Math.atan2(tip[1], tip[0]) : Math.atan2(side[1], side[0]) - Math.PI / 2, sq = Math.max(0.12, Math.abs(tip[0] * side[1] - tip[1] * side[0]));
    orbital(x, F(to), M.m, [L * Math.cos(M.m * h), L * Math.sin(M.m * h)], R, alpha, sq); return to;
  }
  const real = v => (S.im ? v.im : v.re), complex = v => v.im.some(z => Math.abs(z) > 1e-7);

  // ---------- pictures ----------
  function drawFit() {
    const f = frame(), { x, F, M, R } = f, q = move(), e = repMove(M, q).el, p = anim ? anim.t : 1; backdrop(f); element(f, e);
    copies(f).forEach(({ T, home }) => M.atoms.forEach((a, j) => { const s = F(add(a.r, T)); if (!home || p < 1) for (let k = 0; k < M.dim; k++) orbital(x, s, M.m, k ? [0, 1] : [1, 0], R * (M.dim > 1 ? 0.9 : 1), home ? 0.18 : 0.14); disc(x, s, home ? 3 : 2, home ? INK : '#a9bcc5'); }));
    M.atoms.forEach((a, j) => { const m = homing(M, q, j); for (let k = 0; k < M.dim; k++) { const c = [0, 0]; c[k] = 1; if (p < 1) { const to = flying(f, m, j, c.slice(0, M.dim), p, 0.85); if (!k) say(x, String(j + 1), F(to), '#7a4d08', 14, 800); } else orbital(x, F(M.atoms[q.to[j].k].r), M.m, M.dim > 1 ? q.block.map(r => r[k]) : [1], R * (M.dim > 1 ? 0.9 : 1), 0.8); } });
    if (p === 1) M.atoms.forEach((a, j) => { if (q.to[j].k === j) disc(x, F(a.r), R * 1.12, null, VIOLET, 3); say(x, String(j + 1), F(M.atoms[q.to[j].k].r), '#7a4d08', 14, 800); }); numbers(f);
  }
  const showing = () => { const p = proj(); if (S.show[0] === 'b') { const b = C.basis(model())[Number(S.show.slice(1))]; return b ? { v: b.v } : null; } if (S.show === 'sum' || !p.pair) return null; const [k, w] = S.show.split(',').map(Number); return p.pair[k] && p.pair[k][w] ? { v: p.pair[k][w], k, w } : null; };
  function drawProject() {
    const f = frame(), { x, F, M, R } = f, p = proj(), s = showing(); backdrop(f);
    if (s) return pattern(f, real(tidy(s.v)), { values: true });
    const moving = anim && S.step > 0, done = p.run[moving ? S.step - 1 : S.step], big = Math.max(1, ...p.run.flatMap(v => v.re.map((z, i) => Math.hypot(...at(v, i))))), term = S.step > 0 ? p.terms[S.step - 1] : null, a = Math.floor(S.j / M.dim);
    const active = term && (moving || landing || S.step < M.order); if (active) element(f, homing(M, term.q, a));
    const v = real(done), shown = v.map(z => z / big); copies(f).forEach(({ T, home }) => M.atoms.forEach((b, j) => { const q = F(add(b.r, T)); orbital(x, q, M.m, shown.slice(j * M.dim, j * M.dim + M.dim), R, home ? 1 : 0.28); if (!home || !worth(f, v[j], big)) disc(x, q, home ? 3 : 2, home ? INK : '#a9bcc5'); }));
    M.atoms.forEach((b, j) => { if (worth(f, v[j], big)) amount(f, b, v[j]); });
    numbers(f, a); disc(x, F(M.atoms[a].r), R + 5, null, INK, 1.8);
    if (term && active) {
      const e = homing(M, term.q, a), c = C.unit(M.D, S.j).re.slice(a * M.dim, a * M.dim + M.dim), w = S.im ? term.w[1] : term.w[0], sg = w < -1e-9 ? -1 : 1, t = anim ? anim.t : 1, from = F(M.atoms[a].r);
      if (anim) { const to = flying(f, e, a, c.map(z => z * sg * 0.8), t, Math.abs(w) < 1e-9 ? 0.25 : 0.85); say(x, '× ' + cx(term.w).replace(/<sup>(.*?)<\/sup>/, '^$1'), [F(to)[0], F(to)[1] - R - 12], AMBER, 14, 700); }
      else { const q = F(M.atoms[term.q.to[a].k].r); if (Math.hypot(q[0] - from[0], q[1] - from[1]) > 4) arrow(x, from, q, AMBER, 2); disc(x, q, R + 5, null, AMBER, 2.5); }
    }
  }
  function drawHop() {
    const f = frame(), { x, F, M } = f, s = level(), H = hop(), i = atom(); backdrop(f);
    H.shells.slice().reverse().forEach((sh, k, a) => { const second = a.length - 1 - k === 1; copies(f).forEach(({ T, home }) => { if (!home) sh.list.forEach(b => { const p = add(M.atoms[b.i].r, T); seg(x, F(p), F(add(p, b.r)), '#e6edf0', 1.4, second ? [5, 4] : []); }); }); });
    [false, true].forEach(top => H.shells.map((sh, k) => [sh, k === 1]).reverse().forEach(([sh, second]) => sh.list.forEach(b => {   // the hops of the ringed atom go on top
      if ((b.i === i) !== top) return; const p = F(M.atoms[b.i].r), q = F(add(M.atoms[b.i].r, b.r)); if (top) seg(x, p, q, '#f6f9fa', 4); seg(x, p, q, top ? (second ? AMBER : INK) : second ? '#e4c795' : '#9fb1ba', top ? 3 : 1.8, second ? [6, 5] : []);
    })));
    pattern(f, real(tidy(s.v[part()])), { values: true, ring: i }); disc(x, F(M.atoms[i].r), f.R + 5, null, INK, 2);
  }
  const DRAW = { fit: drawFit, project: drawProject, hop: drawHop };

  // ---------- choices that follow from the state ----------
  const move = () => { const M = model(); S.cls = Math.min(S.cls, M.chars.classes.length - 1); return M.moves[M.chars.classes[S.cls].els[0]]; };
  const level = () => { const l = sol().levels; S.lev = Math.max(0, Math.min(S.lev, l.length - 1)); return l[S.lev]; };
  const part = () => Math.min(S.part, level().row.dim - 1);
  const orb = () => { const v = level().v[part()]; let k = 0; v.re.forEach((z, i) => { if (Math.hypot(...at(v, i)) > Math.hypot(...at(v, k)) + 1e-7) k = i; }); if (S.at !== null && S.at < model().N) { const d = model().dim, c = [...Array(d).keys()].map(q => S.at * d + q).sort((a, b) => Math.hypot(...at(v, b)) - Math.hypot(...at(v, a)))[0]; return c; } return k; };
  const atom = () => Math.floor(orb() / model().dim);
  const contents = M => { const o = M.chars.rows.map((r, i) => (M.count[i] ? (M.count[i] > 1 ? M.count[i] : '') + `<span class="irr">${r.name}</span>` : '')).filter(Boolean); return o.join(' + '); };

  // ---------- tab 1: which labels fit ----------
  const SHAPE = {
    '0c': 's, p<sub>z</sub>, d<sub>z²</sub>', '1c': 'p<sub>x</sub>, d<sub>xz</sub>', '1s': 'p<sub>y</sub>, d<sub>yz</sub>', '1cs': '(p<sub>x</sub>, p<sub>y</sub>), (d<sub>xz</sub>, d<sub>yz</sub>)', '1+': 'p<sub>x</sub> + i p<sub>y</sub>', '1-': 'p<sub>x</sub> − i p<sub>y</sub>',
    '2c': 'd<sub>x²−y²</sub>', '2s': 'd<sub>xy</sub>', '2cs': '(d<sub>x²−y²</sub>, d<sub>xy</sub>)', '2+': 'd<sub>x²−y²</sub> + i d<sub>xy</sub>', '2-': 'd<sub>x²−y²</sub> − i d<sub>xy</sub>'
  };
  const shapes = r => r.fns.filter(f => f.m <= 2).map(f => SHAPE[f.m + f.part]).join(', ') || '<span class="faint">none of s, p, d</span>';
  function uiFit() {
    const M = model(), q = move(), c = M.chars, stay = M.atoms.map((a, j) => j).filter(j => q.to[j].k === j), tr = q.block.length > 1 ? q.block[0][0] + q.block[1][1] : 1, X = M.trace[S.cls], r = c.rows[S.ir];
    $('pic-title').textContent = 'Make a move'; $('pic-cap').textContent = 'The orbitals of one cell, numbered. Pick a move and watch where they go. A gold number says which orbital landed there.';
    $('side-title').textContent = 'Which atoms stay in place?';
    const pic = M.m && !stay.length ? '' : M.m ? `<p>At an atom that stays, the pair is still turned or reflected, by this 2 × 2 matrix:</p><p class="mline">${grid(q.block.map(w => w.map(z => nice(z))))} <span>diagonal sum = <b>${nice(tr)}</b></span></p>` : '';
    const rep = repMove(M, q), moved = stay.filter(j => norm(sub(W.moved(rep.el, M.atoms[j].r, 1), M.atoms[j].r)) > 1e-6), one = c.classes[S.cls].els.length > 1 ? c.classes[S.cls].html.replace(/^\d/, '') : c.classes[S.cls].html;
    setHTML($('side'), `<div class="mvs" role="group" aria-label="Moves, one of each class">${c.classes.map((k, i) => `<button type="button" class="mv" data-cls="${i}" aria-pressed="${i === S.cls}">${k.html}</button>`).join('')}</div>
      <p class="how">The number in front counts the moves of that kind. The picture makes one of them.</p>
      <p>${sentence(M, q, rep)}</p><div class="hide-q"><p>${stay.length ? `<b>${stay.length === M.N ? (M.N === 1 ? 'The atom stays' : `All ${M.N} atoms stay`) : `Atom${stay.length > 1 ? 's' : ''} ${list(stay.map(j => j + 1))} stay${stay.length > 1 ? '' : 's'}`}</b> in place, ringed in the picture.${moved.length ? ` Atom${moved.length > 1 ? 's' : ''} ${list(moved.map(j => j + 1))} really land${moved.length > 1 ? '' : 's'} on ${moved.length > 1 ? 'their own copies' : 'its own copy'} in another cell. Every cell is alike, so that counts as staying.` : ''}` : '<b>No atom stays</b> in place.'} An orbital that goes to another atom adds nothing to the character.</p>${pic}
      <p class="eq">χ(${one}) = ${stay.length} × ${M.m ? wrap(nice(tr)) : '1'} = <b>${nice(X)}</b></p><p class="how">Atoms that stay × what each one adds${M.m ? ', the diagonal sum' : '. An s orbital that stays adds 1'}.</p></div>`);
    $('main-title').textContent = 'Which orbitals fit into which irreps';
    const glide = M.moves.some(z => norm(z.shift) > 1e-6), kinds = [0, 1, 2].map(m => model(m));
    $('main-cap').innerHTML = typeset(`Character table of ${M.g.sch}, the turns and reflections of ${M.g.sym}. The violet columns count the states on your ${M.N === 1 ? 'atom' : M.N + ' atoms'}. Click a number to build those states.`);
    const zz = z => (Math.hypot(...z) < 1e-9 ? '0' : cx(z));
    setHTML($('main-body'), `<div class="tab-scroll"><table class="chart"><thead><tr><th scope="col">Irrep</th>${KIND.map((k, m) => `<th scope="col" class="n${m === S.m ? ' on' : ''}">${k.html}</th>`).join('')}<th scope="col" class="l">${glide ? 'Shapes of this kind' : 'One atom at a centre'}</th>${c.classes.map((k, i) => `<th scope="col" class="cl${i === S.cls ? ' on' : ''}">${k.html}</th>`).join('')}</tr></thead><tbody>
      ${c.rows.map((w, i) => `<tr class="${i === S.ir ? 'sel' : ''}"><th scope="row"><button type="button" class="irb" data-row="${i}" aria-pressed="${i === S.ir}">${w.name}</button></th>${kinds.map((K, m) => `<td class="n${m === S.m ? ' on' : ''}">${K.count[i] ? `<button type="button" class="cnt" data-fit="${m},${i}" title="Build it">${K.count[i]}</button>` : '<span class="faint">0</span>'}</td>`).join('')}<td class="l">${shapes(w)}</td>${w.chi.map((z, k) => `<td class="${k === S.cls ? 'on' : ''}">${zz(z)}</td>`).join('')}</tr>`).join('')}
      <tr class="yours"><th scope="row">Yours</th>${kinds.map(K => `<td class="n">${K.D}</td>`).join('')}<td class="l">${KIND[S.m].html} on ${M.N === 1 ? '1 atom' : M.N + ' atoms'}</td>${M.trace.map((z, k) => `<td class="${k === S.cls ? 'on' : ''}">${nice(z)}</td>`).join('')}</tr></tbody></table></div>
      <p class="how">The violet columns are for the atoms you chose. ${glide ? 'In this group no single point is left alone by every move, because some of them need a slide. The column of shapes shows how each orbital changes under the turning or reflecting part.' : 'The column after them is for one atom at a point that every move leaves alone.'} The numbers under the moves are the character table. The last row holds the total number of orbitals and the characters of yours.</p>`);
    const pickRow = r.chi.some(z => Math.abs(z[1]) > 1e-9);
    $('more-title').textContent = 'The count, step by step';
    setHTML($('more'), `<div class="picks"><span>Irrep</span>${irreps('row')}</div>
      <p class="eq">n(${IRR(r)}) = <span class="fr"><span>1</span><span>${M.order}</span></span> × Σ (moves in the class) × (row ${IRR(r)}${pickRow ? '*' : ''}) × (yours)</p>
      <p class="eq">= <span class="fr"><span>1</span><span>${M.order}</span></span> [ ${c.classes.map((k, i) => `${k.size}·${wrap(cx(C.conj(r.chi[i])))}·${wrap(nice(M.trace[i]))}`).join(' + ')} ] = <b>${M.count[S.ir]}</b></p>
      ${pickRow ? '<p class="how">The star means the complex conjugate.</p>' : ''}<p><b>All together:</b> ${M.D} ${M.D === 1 ? 'state' : 'states'} = ${contents(M)}. ${check(M)}</p>`);
  }
  const wrap = s => (/^[−(]|<|\//.test(s) ? `(${s})` : s);
  const check = M => { const o = M.chars.rows.map((r, i) => [M.count[i], r.dim]).filter(z => z[0]); return o.length < 2 && o[0][1] === 1 && o[0][0] === 1 ? '' : `Check: ${o.map(([n, d]) => (d > 1 ? `${n}×${d}` : n)).join(' + ')} = ${M.D}.`; };
  const irreps = key => { const M = model(); return M.chars.rows.map((r, i) => `<button type="button" class="irb${M.count[i] ? '' : ' none'}" data-${key}="${i}" aria-pressed="${i === S.ir}">${r.name}</button>`).join(''); };
  const grid = rows => `<span class="mat" style="grid-template-columns:repeat(${rows[0].length},auto)">${rows.map(r => r.map(z => `<span>${z}</span>`).join('')).join('')}</span>`;
  // one version of a move to draw and describe: if some atom stays, the version that really leaves that atom where it is
  function repMove(M, q) { const j = q.to.findIndex((t, i) => t.k === i); const w = j < 0 ? q.shift : add(q.shift, mv(inv(M.g.M), q.to[j].T)), c = w.map(x => (Math.abs(x) < 1e-9 ? 0 : x)); return { w: c, el: W.classify({ W: q.e.op.W, w: c }, M.g.M) }; }
  const seitz = (h, w) => (norm(w) < 1e-6 ? h : `{${h}|(${nice(w[0])},${nice(w[1])})}`);
  const reads = '{σ|(1/2, 1/2)} means: make the move σ, then slide by half a cell edge along a and half along b';
  function sentence(M, q, rep) {
    const e = rep.el, n = `<b class="mvn">${seitz(q.name.html, rep.w)}</b>`, say2 = norm(rep.w) < 1e-6 ? '' : ` <span class="how">(${q.name.html} first, then a slide by ${nice(rep.w[0])} of a and ${nice(rep.w[1])} of b.)</span>`;
    if (e.kind === '1') return `${n}, the identity: leave everything alone.`; if (e.kind === 'r') return `${n}: turn by ${q.name.a}° anticlockwise about the gold ring.${say2}`;
    return e.kind === 'm' ? `${n}: reflect in the gold line.${say2}` : `${n}: a glide. Reflect in the dashed gold line, then slide along it.${say2}`;
  }

  // ---------- tab 2: project ----------
  function uiProject() {
    const M = model(), p = proj(), r = p.row, G = M.order, s = showing(), cplx = r.chi.some(z => Math.abs(z[1]) > 1e-9), n = S.step, sums = p.run[n], bas = C.basis(M), tile = S.show[0] === 'b' ? bas[Number(S.show.slice(1))] : null, busy = landing;
    $('pic-title').textContent = 'Add up the images';
    $('pic-cap').textContent = s ? 'One state, scaled so that its largest coefficient is 1.' : 'The running sum. Each move carries the ringed orbital somewhere, and its image is added with a weight.';
    setHTML($('transport'), `<div class="player"><button type="button" class="btn-play" id="play">${playing ? 'Pause' : n >= G ? 'Play again' : 'Play'}</button><button type="button" class="btn-quiet btn-small" id="back" ${n ? '' : 'disabled'}>Back</button><button type="button" class="btn-quiet btn-small" id="next" ${n < G ? '' : 'disabled'}>Next move</button><span class="stepno">${n} of ${G} moves added</span></div>`);
    $('side-title').textContent = 'Choose a row and an orbital';
    const term = n ? p.terms[n - 1] : null, a = Math.floor(S.j / M.dim);
    setHTML($('side'), `<div class="picks"><span>Irrep</span>${irreps('ir')}</div><div class="picks"><span>Start from</span>${Array.from({ length: M.D }, (_, j) => `<button type="button" class="orbb" data-j="${j}" aria-pressed="${j === S.j}">${orbName(M, j)}</button>`).join('')}</div>
      <p class="eq big"><i>P</i>${sup(r.name)} ${phi(M, S.j)} = <span class="fr"><span>${r.dim}</span><span>${G}</span></span> Σ<sub>g</sub> χ(g)${cplx ? '*' : ''} · g ${phi(M, S.j)}</p>
      <p class="live">${tile ? `<b>Shown:</b> ${tag(M, tile)} = ${state(M, tidy(tile.v))}.${tile.partner ? ' It is the partner that a move gives. The table below builds state a.' : ''}` : term && (n < G || busy) ? `Move ${n}: ${el(term.q)} carries ${phi(M, S.j)} to ${state1(M, term.image)}, with weight ${cx(term.w)}.` : n === 0 ? 'Press Play, or add one move at a time.' : p.none ? `<b>Everything cancels.</b> There is no ${IRR(r)} state ${M.count[S.ir] ? 'in this orbital. Start from another one' : 'in these orbitals'}.` : `<b>Done.</b> The sum is ${IRR(r)}: ${state(M, p.sum)}.`}</p>
      ${(p.pair || tile) && n >= G && !busy ? `<div class="picks"><span>Show</span><button type="button" class="orbb wide" data-show="sum" aria-pressed="${!s}">The sum</button>${(p.pair || []).map((z, k) => z.map((v, w) => `<button type="button" class="orbb wide" data-show="${k},${w}" aria-pressed="${!!s && s.k === k && s.w === w}">${p.pair.length > 1 ? `Pair ${k + 1}, state ${'ab'[w]}` : w ? 'Partner b' : 'State a'}</button>`).join('')).join('')}</div>` : ''}
      <div class="hide-q"><h4>Every state these orbitals hold</h4><div class="gal">${bas.map((b, i) => { const v = tidy(b.v), z = complex(v); return `<button type="button" class="th${z ? ' th--two' : ''}" data-build="${i}" aria-pressed="${S.show === 'b' + i || (S.show === 'sum' && b.ir === S.ir && r.dim === 1 && M.count[S.ir] === 1 && n >= G)}">${z ? `<span class="pics"><span>${thumb(M, v)}<small>real</small></span><span>${thumb(M, { re: v.im, im: v.im })}<small>imaginary</small></span></span>` : thumb(M, v)}<span>${tag(M, b)}</span></button>`; }).join('')}</div><p class="how">${M.D > 1 ? 'Click one to see it.' : ''}${M.chars.rows.some((z, i) => M.count[i] && z.dim > 1) ? ' The letters a and b mark the two partners of a pair.' : ''}${M.count.some(z => z > 1) ? ' A label that appears more than once can be shared out among its states in many ways. This is one choice, with all states at right angles.' : ''}</p></div>`);
    const cols = [...Array(M.D).keys()].filter(i => p.terms.some(t => Math.abs(t.image.re[i]) > 1e-9));
    $('main-title').textContent = 'Every term of the sum'; $('main-cap').innerHTML = typeset(`One line for each move: where it takes ${phi(M, S.j)}, the weight from row ${IRR(r)}, and what that adds.`);
    const cell = z => { const t = cx(z); return `<td class="${t === '0' ? 'faint' : Math.abs(z[1]) > 1e-9 ? 'cpx' : z[0] < -1e-9 ? 'neg' : z[0] > 1e-9 ? 'pos' : ''}">${t}</td>`; };
    setHTML($('main-body'), `<div class="tab-scroll"><table class="chart sumt"><thead><tr><th scope="col" class="l">Move g</th><th scope="col" class="l">g ${phi(M, S.j)}</th><th scope="col">Weight χ(g)${cplx ? '*' : ''}</th>${cols.map(i => `<th scope="col">${phi(M, i)}</th>`).join('')}</tr></thead><tbody>
      ${p.terms.map((t, i) => `<tr class="${i < n ? '' : 'todo'}${i === n - 1 && n < G ? ' sel' : ''}"><th scope="row" class="l"><button type="button" class="mv" data-step="${i + 1}">${el(t.q)}</button></th><td class="l">${state1(M, t.image)}</td><td>${cx(t.w)}</td>${i < n ? cols.map(k => { const y = t.image.re[k]; return Math.abs(y) < 1e-9 ? '<td></td>' : cell([t.w[0] * y, t.w[1] * y]); }).join('') : cols.map(() => '<td></td>').join('')}</tr>`).join('')}
      <tr class="yours"><th scope="row" class="l" colspan="3">Sum${n < G ? ' so far' : ''}</th>${cols.map(k => cell(at(sums, k))).join('')}</tr>
      ${n >= G ? `<tr class="yours"><th scope="row" class="l" colspan="3">Times ${r.dim}/${G}</th>${cols.map(k => cell(at(p.out, k))).join('')}</tr>` : ''}</tbody></table></div>${M.D > cols.length ? `<p class="how">No move takes ${phi(M, S.j)} to the other orbitals, so their columns are left out.</p>` : ''}${M.moves.some(z => norm(z.shift) > 1e-6) ? `<p class="how">Some moves need a slide: ${reads}.</p>` : ''}`);
    $('more-title').textContent = 'Check the result'; setHTML($('more'), n < G || busy ? '<p class="how">Add all the moves to see the checks.</p>' : after(M, p));
  }
  // a small picture of a state: the atoms of one cell
  function thumb(M, v) {
    const far = Math.max(0.2, ...M.atoms.map(a => norm(a.r))), near = C.bonds(M)[0].d, R = Math.min(9, 0.5 * near * 24 / far), k = 24 / far, o = [];
    M.atoms.forEach((a, j) => { const q = M.N === 1 ? [36, 36] : [36 + a.r[0] * k, 36 - a.r[1] * k], c = v.re.slice(j * M.dim, j * M.dim + M.dim), L = Math.hypot(...c), r = (M.N === 1 ? 16 : R) * Math.sqrt(Math.min(1.2, L)); if (L < 0.02) return o.push(`<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="1.5" fill="#8fa1ab"/>`);
      if (!M.m) return o.push(`<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${(r * 0.85).toFixed(1)}" fill="${c[0] > 0 ? '#4fa89c' : '#dd7a70'}"/>`);
      const a0 = Math.atan2(c[1], c[0]) / M.m; for (let n = 0; n < 2 * M.m; n++) o.push(`<ellipse cx="${(r * 0.62).toFixed(1)}" cy="0" rx="${(r * 0.6).toFixed(1)}" ry="${(r * (M.m === 1 ? 0.45 : 0.3)).toFixed(1)}" fill="${n % 2 ? '#dd7a70' : '#4fa89c'}" transform="translate(${q[0].toFixed(1)} ${q[1].toFixed(1)}) rotate(${(-(a0 + n * Math.PI / M.m) * 180 / Math.PI).toFixed(1)})"/>`); });
    return `<svg viewBox="0 0 72 72" width="64" height="64" aria-hidden="true">${o.join('')}</svg>`;
  }
  const state1 = (M, v) => sum(v.re.map((z, i) => [z, i]).filter(([z]) => Math.abs(z) > 1e-9).map(([z, i]) => [nice(z), phi(M, i)]));
  function after(M, p) {
    const r = p.row, o = [], cplx = r.chi.some(z => Math.abs(z[1]) > 1e-9), T = tidy(p.out);
    if (p.none) o.push(`<p>${M.count[S.ir] ? `These orbitals do hold ${IRR(r)}, but not in ${phi(M, S.j)}.` : `The count in tab 1 says the same: n(${IRR(r)}) = 0.`} Projection is a test and a builder in one.</p>`);
    else if (r.dim === 1) {
      o.push(`<h4>Does it transform like ${IRR(r)}?</h4><p>Call the result ψ = ${state(M, T)}, scaled. Make each move on it and compare with the row of the table:</p><div class="tests">${M.moves.map((q, i) => { const w = C.act(q.U, T), z = C.inner(T, w), nn = C.inner(T, T)[0], c = [z[0] / nn, z[1] / nn], x = C.chi(M, r, i), ok = Math.hypot(c[0] - x[0], c[1] - x[1]) < 1e-7; return `<span>${el(q)} ψ = ${factor(cx(c))}ψ <b class="${ok ? 'yes' : 'no'}">${ok ? '✓' : '✗'}</b></span>`; }).join('')}</div>`);
      if (cplx) o.push('<p class="how">A complex state has a real and an imaginary part. The buttons above the picture switch between them.</p>');
    } else {
      const m = M.sortBy, c = M.turn, k = C.chi(M, r, c.i)[0] / 2, sn = C.pairSine(M, r);
      if (p.sorted) o.push(`<h4>Two pairs came out together</h4><p>These orbitals hold ${IRR(r)} ${M.count[S.ir]} times, and ${phi(M, S.j)} has a part in two of them. Sort them with one mirror, ${el(m)}. The half that it leaves alone and the half that it flips belong to different pairs:</p><p class="eq">even: ½(ψ + ${el(m)}ψ) ∝ ${state(M, tidy(p.sorted.even))}</p><p class="eq">odd: ½(ψ − ${el(m)}ψ) ∝ ${state(M, tidy(p.sorted.odd))}</p>`);
      o.push(`<h4>${p.sorted ? 'Then find each partner' : 'Find the partner'}</h4><p>The row gives one state of the pair. A move gives the other. Take the smallest turn, ${el(c)}. On the pair it acts as a rotation, with half the character, ${nice(k)}, as its cosine and ${nice(sn)} as its sine. So</p><p class="eq">partner = ${Math.abs(k) < 1e-9 ? `${el(c)}ψ` : `[ ${el(c)}ψ ${k > 0 ? '−' : '+'} ${Math.abs(Math.abs(k) - 1) < 1e-9 ? '' : wrap(nice(Math.abs(k)))}ψ ]`}${Math.abs(sn - 1) < 1e-9 ? '' : ` ÷ (${nice(sn)})`}</p>`);
      p.pair.forEach(([a, b], i) => { const big = Math.max(...a.re.map(Math.abs), ...b.re.map(Math.abs)), f = v => C.lin([[1 / big, v]]); o.push(`<p class="eq">${p.pair.length > 1 ? `Pair ${i + 1}, ` : ''}state a ∝ ${state(M, f(a))}<br>${p.pair.length > 1 ? `Pair ${i + 1}, ` : ''}partner b ∝ ${state(M, f(b))}</p>`); });
      o.push('<p class="how">Any two independent combinations of a pair are equally good. ' + (M.count[S.ir] > 1 ? 'Because this label appears more than once, these are not yet energy states: tab 3 mixes the pairs to find those.' : 'The hopping Hamiltonian gives both the same energy.') + '</p>');
    }
    const parts = M.chars.rows.map((q, i) => [q, C.projection(M, i, S.j).out]).filter(([q, v]) => !C.zero(v));
    if (!p.none) { const again = C.project(M, r, p.out), same = C.size(C.lin([[1, again], [-1, p.out]])) < 1e-9; o.push(`<h4>Project it again</h4><p><i>P</i>${sup(r.name)}ψ = ${same ? 'ψ. Nothing changes, like the shadow of a shadow.' : 'something else.'}</p>`); }
    o.push(`<h4>Put the pieces back</h4><p>Every row, applied to ${phi(M, S.j)}, gives one piece:</p><div class="pieces">${parts.map(([q, v]) => { const t = tidy(v), k = v.re.findIndex((z, i) => Math.hypot(...at(t, i)) > 1e-9 && Math.abs(t.re[i] - 1) < 1e-9 && Math.abs(t.im[i]) < 1e-9); return `<span>${IRR(q)}</span><span>${factor(cx(at(v, k)))}${M.m === 0 && M.D <= 6 ? state(M, t) : `[ ${state(M, t)} ]`}</span>`; }).join('')}</div><p>They add up to ${phi(M, S.j)} again, exactly.</p>`);
    const Pm = Array.from({ length: M.D }, (_, j) => C.project(M, r, C.unit(M.D, j)));
    o.push(`<details class="math"><summary>The projection operator as a matrix</summary><p>Column by column, what <i>P</i>${sup(r.name)} does to each orbital. ${M.count[S.ir] ? `Its diagonal adds up to ${M.count[S.ir] * r.dim}, the number of ${IRR(r)} states.` : 'It is zero.'}</p>${matrix(Array.from({ length: M.D }, (_, i) => Pm.map(v => { const t = cx(at(v, i), z => (isNice(z) ? nice(z) : num(z))); return [t, t === '0' ? 'faint' : '']; })), Array.from({ length: M.D }, (_, i) => orbName(M, i)))}</details>`);
    return o.join('');
  }
  const factor = c => (c === '1' ? '' : c === '−1' ? '−' : `${wrap(c)} `);
  const matrix = (rows, names, cls = '') => `<div class="tab-scroll"><table class="hm ${cls}"><thead><tr><td></td>${names.map(n => `<th scope="col">${n}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr><th scope="row">${names[i]}</th>${r.map(([t, c]) => `<td class="${c || ''}">${t}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

  // ---------- tab 3: hopping ----------
  const energy = l => { const s = sol(), i = l.own[0]; return l.copies === 1 ? expr(hop().parts, p => s.partsB.find(q => q.id === p.id).M[i][i]) : null; };
  const readable = h => { const t = h.replace(/<[^>]*>|&#8202;/g, ''); return !/\d\.\d/.test(t) && t.length < 15; };
  function uiHop() {
    const M = model(), H = hop(), s = sol(), l = level(), k = part(), P = H.parts;
    $('pic-title').textContent = 'Who hops to whom'; $('pic-cap').innerHTML = typeset(`<span class="hide-q">The state ${IRR(l.row)}${l.row.dim > 1 ? `, ${k ? 'second' : 'first'} of the pair` : ''}, with energy ${num(l.E, 3)}.</span> Dark lines are the hops from the ringed atom.`);
    $('side-title').textContent = 'Energy levels'; levels();
    const nat = M.D <= 12 && P.length && [].concat(...P[0].M.map((r, i) => r.map((z, j) => expr(P, p => [p.M[i][j], 0])))).every(readable) && s.B.every((a, i) => s.B.every((b, j) => readable(expr(P, p => s.partsB.find(q => q.id === p.id).M[i][j])))), sym = S.sym === null ? nat : S.sym;
    $('main-title').textContent = 'The same Hamiltonian, twice';
    $('main-cap').innerHTML = typeset(`First with one row and column for each orbital, then with one for each projected state, scaled to length one.${M.D > 1 ? ' In the second, every entry between different labels is zero.' : ''}`);
    const val = p => S.t[S.m][p.id], raw = s.H.map((r, i) => r.map((z, j) => { const t = sym ? expr(P, p => [p.M[i][j], 0]) : num(z); return [t, t === '0' ? 'faint' : '']; }));
    const pro = s.HB.map((r, i) => r.map((z, j) => { const ok = C.allowed(s.B[i], s.B[j]), t = !ok ? '0' : sym ? expr(P, p => s.partsB.find(q => q.id === p.id).M[i][j]) : cx(z, num); return [t, ok ? 'ok' + (s.B[i].ir === l.ir && s.B[i].partner === k ? ' sel' : '') : 'faint']; }));
    const names = s.B.map(b => tag(M, b)), repeat = M.chars.rows.filter((r, i) => M.count[i] > 1);
    const big = M.D > 12, blocks = M.chars.rows.map((w, ir) => ({ w, ids: s.B.map((b, i) => i).filter(i => s.B[i].ir === ir && !s.B[i].partner) })).filter(b => b.ids.length);
    const tables = `<div class="twom${M.D > 8 || (sym && M.D > 4) ? ' stack' : ''}"><div><h4>Orbital basis</h4>${matrix(raw, s.B.map((b, i) => orbName(M, i)))}</div><div><h4>Projected basis</h4>${matrix(pro, names, 'proj')}</div></div>`;
    setHTML($('main-body'), `<div class="picks"><span>Show</span><button type="button" class="orbb wide" data-sym="1" aria-pressed="${sym}">Symbols</button><button type="button" class="orbb wide" data-sym="0" aria-pressed="${!sym}">Numbers</button></div>
      ${big ? `<p>The ${M.D} × ${M.D} matrix falls apart into these blocks:</p><div class="blocks">${blocks.map(b => `<figure><figcaption>${IRR(b.w)}${b.w.dim > 1 ? ', twice: once for a, once for b' : ''}</figcaption>${matrix(b.ids.map(i => b.ids.map(j => pro[i][j])), b.ids.map(i => names[i]), 'proj')}</figure>`).join('')}</div><details class="math"><summary>Show both full matrices</summary>${tables}</details>` : tables}
      <p class="how">${M.D > 1 ? 'The pale zeros in the projected basis are forced by symmetry, whatever the hops are. ' : ''}${repeat.length ? `The tinted blocks are what symmetry leaves. ${list(repeat.map(IRR))} ${repeat.length > 1 ? 'appear' : 'appears'} more than once, so ${repeat.length > 1 ? 'their states' : 'its states'} can still mix, and a small block is left to solve.` : 'No label appears twice, so nothing is left to diagonalize: each tinted entry is an energy.'}${s.B.some(b => b.partner) ? ` The letters a and b mark the two partners of a pair, chosen here as even and odd under one mirror, ${M.sortBy.name.html}. They always have equal blocks.` : ''}${repeat.length ? ' States with the same label are numbered (1), (2) and put at right angles.' : ''}${H.shells.some(sh => sh.list.length > new Set(sh.list.map(b => b.i + ',' + b.j)).size) ? ' Hops to copies of the same atom in other cells add up in one entry, because those copies have the same coefficient.' : ''}</p>`);
    $('more-title').textContent = 'Read one energy yourself'; setHTML($('more'), reading(M, H, s, l, k, val));
  }
  function reading(M, H, s, l, k, val) {
    const v = tidy(l.v[k]), i = orb(), a = Math.floor(i / M.dim), ci = at(v, i), o = [], P = H.parts, rows = s.levels;
    o.push(`<div class="picks"><span>Read at atom</span>${M.atoms.map((z, j) => `<button type="button" class="orbb" data-at="${j}" aria-pressed="${j === a}">${j + 1}</button>`).join('')}</div>`);
    if (l.copies > 1) {
      const own = s.levels.filter(q => q.ir === l.ir), B = l.own.map(p => l.own.map(q => s.HB[p][q]));
      o.push(`<h4>First solve the block of ${IRR(l.row)}</h4><p>${IRR(l.row)} appears ${l.copies} times, so symmetry leaves a ${l.copies} × ${l.copies} block. Projection can't go further. The eigenvalues of the block are the energies, and its eigenvectors say how the ${l.copies} projected states mix:</p><p class="mline">${grid(B.map(r => r.map(z => cx(z, y => num(y, 3)))))} <span>energies ${list(own.map(q => num(q.E, 3)))}</span></p>`);
      if (l.copies === 2) o.push('<p class="how">For a block with a and b on the diagonal and c beside them, the energies are (a + b)/2 ± √((a − b)²/4 + |c|²).</p>'); o.push('<h4>Then check one energy at one atom</h4>');
    }
    o.push(`<p>The ${l.copies > 1 ? 'mixed state' : 'state'} is ψ = ${state(M, v)}. If Hψ = energy × ψ, the equation holds at every orbital, so one is enough. Each neighbour adds <b>its hop × its coefficient ÷ yours</b>.</p>`);
    if (Math.hypot(...ci) < 1e-7) o.push(`<p>The coefficient at ${phi(M, i)} is zero, so this orbital can't tell you the energy. The neighbours' contributions cancel there. Pick another atom.</p>`);
    else {
      const div = z => { const d = ci[0] ** 2 + ci[1] ** 2; return [(z[0] * ci[0] + z[1] * ci[1]) / d, (z[1] * ci[0] - z[0] * ci[1]) / d]; };
      if (M.m === 0) {
        H.shells.forEach((sh, q) => { const own = sh.list.filter(b => b.i === a), t = symbol('a' + (q + 1)); let tot = [0, 0]; const bits = own.map(b => { const z = at(v, b.j), r = div(z); tot = [tot[0] + r[0], tot[1] + r[1]]; return `<span class="bit"><small>atom ${b.j + 1}</small>${t} × (${cx(z)} ÷ ${cx(ci)})</span>`; }); o.push(`<p class="eq">${H.shells.length > 1 ? (q ? 'second nearest: ' : 'nearest: ') : ''}${bits.join(' + ')} = ${expr([{ id: 'a' + (q + 1) }], () => tot)}</p>`); });
        const e = expr(P, p => div(at(C.act(p.M, v), i))); o.push(`<p class="eq">energy = ${e === '0' ? '' : `${e} = `}<b>${num(l.E, 3)}</b></p>`);
      } else {
        const terms = s.H[i].map((h, j) => [h, j]).filter(([h, j]) => Math.abs(h) > 1e-9 && Math.hypot(...at(v, j)) > 1e-9);
        const f3 = z => (isNice(z) ? nice(z) : num(z, 3));
        o.push(`<p>At ${phi(M, i)}, with the numbers from the matrix H:</p><p class="eq">${terms.length ? terms.map(([h, j]) => `<span class="bit"><small>${phi(M, j)}</small>${wrap(num(h, 3))} × (${cx(at(v, j), f3)} ÷ ${cx(ci, f3)})</span>`).join(' + ') + ' = ' : 'No neighbour adds anything here: energy = '}<b>${num(l.E, 3)}</b></p>`);
      }
      if (H.shells.some(sh => sh.list.filter(b => b.i === a).length > new Set(sh.list.filter(b => b.i === a).map(b => b.j)).size)) o.push(`<p class="how">${M.m ? 'Hops to copies of an atom in other cells are already added up in H.' : 'An atom can appear more than once, because its copies in other cells have the same coefficient.'}</p>`);
    }
    const twin = rows.filter(q => q !== l && Math.abs(q.E - l.E) < 1e-6), tr = twin.filter(q => l.row.pair && q.row.pair && q.row.name.slice(1) === l.row.name.slice(1) && q.ir !== l.ir), odd = twin.filter(q => !tr.includes(q));
    if (l.row.dim > 1) o.push(`<p>${IRR(l.row)} is a pair, so this level holds two states at one energy.</p>`);
    if (tr.length) o.push(`<p>${IRR(l.row)} and ${IRR(tr[0].row)} have the same energy, although no move turns one into the other. Each is the complex conjugate of the other, and H is real. That is time reversal.</p>`);
    if (odd.length) {   // is it the hops' numbers, or their reach? Try other strengths and see whether the labels still meet
      const other = Object.fromEntries(P.map((p, n) => [p.id, [1.137, -0.713, 0.419, -0.267][n]])), alt = C.solve(M, P, other).levels, still2 = q => alt.some(z => z.ir === l.ir && alt.some(w => w.ir === q.ir && Math.abs(w.E - z.E) < 1e-6)), names = a => list([...new Set(a.map(q => IRR(q.row)))]), num1 = odd.filter(q => !still2(q)), str = odd.filter(still2), have = a => (new Set(a.map(q => q.ir)).size > 1 ? 'have' : 'has');
      if (num1.length) o.push(`<p>${names(num1)} ${have(num1)} the same energy here. The labels don't ask for this. It is an accident of the hop strengths you chose: move a slider and it goes away.</p>`);
      if (str.length) o.push(`<p>${names(str)} ${have(str)} the same energy here. The labels don't ask for this. ${S.range === 1 ? 'Nearest hops alone link too few atoms to tell these labels apart. Add the second-nearest hops and see.' : 'The two shortest hops are not enough to tell these labels apart. Longer ones would.'}</p>`);
    }
    return o.join('');
  }
  function levels() {
    const s = sol(), L = s.levels, box = $('side'), h = Math.max(300, L.length * 25 + 40), w = Math.max(240, Math.round(box.getBoundingClientRect().width) || 320), E = L.map(q => q.E), lo = Math.min(...E), hi = Math.max(...E), mid = (lo + hi) / 2, half = Math.max((hi - lo) / 2, 1e-6), y = e => (hi - lo < 1e-9 ? h / 2 : h / 2 - (e - mid) / half * (h / 2 - 30));
    let py = L.map(q => y(q.E)), idx = L.map((q, i) => i).sort((a, b) => py[a] - py[b] || a - b), ly = {}; idx.forEach((i, n) => { ly[i] = Math.max(py[i], n ? ly[idx[n - 1]] + 24 : 16); }); let over = ly[idx[idx.length - 1]] - (h - 14); for (let n = idx.length - 1; n >= 0 && over > 0; n--) { ly[idx[n]] = Math.min(ly[idx[n]], n === idx.length - 1 ? h - 14 : ly[idx[n + 1]] - 24); }
    const x1 = 34, x2 = Math.min(120, w * 0.36), x3 = x2 + 26;
    setHTML(box, `<div class="lv" style="height:${h}px"><svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" aria-hidden="true"><path d="M14 ${h - 6}V10" stroke="${GREY}" stroke-width="1.5"/><path d="M14 4l-4 9h8z" fill="${GREY}"/>${L.map((q, i) => `<path d="M${x1} ${py[i]}H${x2}" stroke="${i === S.lev ? VIOLET : INK}" stroke-width="${i === S.lev ? 4 : 2.4}"/><path d="M${x2 + 3} ${py[i]}L${x3 - 4} ${ly[i]}" stroke="#c3d0d7" stroke-width="1.2" fill="none"/>`).join('')}</svg>
      ${L.map((q, i) => { const e = energy(q), short = e && e !== '0' && readable(e); return `<button type="button" class="lvb" style="left:${(100 * x3 / w).toFixed(2)}%;top:${ly[i]}px" data-lev="${i}" aria-pressed="${i === S.lev}"><span class="irr">${q.row.name}</span>${q.row.dim > 1 ? ' ×2' : ''} <span class="en">${short ? `${e} = ` : ''}${num(q.E, 3)}</span></button>`; }).join('')}</div>
      ${level().row.dim > 1 ? `<div class="picks"><span>Of the pair, show</span><button type="button" class="orbb wide" data-part="0" aria-pressed="${!part()}">First</button><button type="button" class="orbb wide" data-part="1" aria-pressed="${!!part()}">Second</button></div>` : ''}`);
  }

  // ---------- controls ----------
  const ORDER = [['Oblique', [1, 2]], ['Rectangular', [3, 4, 6, 7, 8]], ['Centred rectangular', [5, 9]], ['Square', [10, 11, 12]], ['Hexagonal', [13, 14, 15, 16, 17]]];
  const PRESETS = [
    { id: 'square', name: 'Square of four', sub: 'four s orbitals, C<sub>4v</sub>', set: { n: 11, site: 5, m: 0 } }, { id: 'graphene', name: 'Graphene', sub: 'two carbons, p<sub>z</sub>, t = −2.7 eV', set: { n: 17, site: 1, m: 0 }, t: -2.7 },
    { id: 'ring', name: 'Ring of six', sub: 'as in benzene', set: { n: 17, site: 3, m: 0 } }, { id: 'tri', name: 'Triangle', sub: 'three atoms, C<sub>3v</sub>', set: { n: 14, site: 3, m: 0 } }
  ];
  const isPreset = p => p.set.n === S.n && p.set.site === S.site && S.m === 0 && S.t[0].a1 === (p.t || -1);
  const siteWords = z => (z.order === 1 ? 'only the identity' : z.n === 1 ? 'the identity and one mirror' : `${z.n} turns${z.m ? ` and ${z.n} mirrors` : ''}, counting the identity`);
  const siteText = q => `(${[q.u, q.v].map(c => minus(c).replace(/([xy])/g, '<i>$1</i>')).join(', ')})`;
  function slider(id, label, v, lo, hi, st, text) { return `<div class="ctrl"><div class="ctrl__row"><label for="${id}">${label}</label><output for="${id}">${text}</output></div><input type="range" id="${id}" data-sl="${id}" min="${lo}" max="${hi}" step="${st}" value="${v}"></div>`; }
  function controls() {
    const M = model(), q = C.SITES[S.n][S.site];
    setHTML($('presets'), PRESETS.map(p => `<button type="button" class="preset" data-preset="${p.id}" aria-pressed="${isPreset(p)}"><strong>${p.name}</strong><span>${p.sub}</span></button>`).join(''));
    setHTML($('groups-now'), M.g.sym); setHTML($('sites-now'), `${M.N * M.g.cv.length}${q.l} ${siteText(q)}`); setHTML($('groups'), ORDER.map(([t, l]) => `<div class="lat-row"><span>${t}</span><div class="chips">${l.map(n => `<button type="button" class="chip-btn" data-n="${n}" aria-pressed="${n === S.n}">${W.group(n).sym}</button>`).join('')}</div></div>`).join(''));
    const mult = i => { const z = C.SITES[S.n][i]; return memo(['c', S.n, i].join(), () => C.build(S.n, i, z.x || 0, z.y || 0, 0).N) * M.g.cv.length; };
    setHTML($('sites'), C.SITES[S.n].map((z, i) => `<button type="button" class="chip-btn" data-site="${i}" aria-pressed="${i === S.site}">${mult(i)}${z.l} ${siteText(z)}</button>`).join(''));
    setHTML($('sitehint'), `${M.N === 1 ? 'One atom' : M.N + ' atoms'} in each cell${M.g.cv.length > 1 ? ' (the smallest cell, half of the centred one)' : ''}. The moves that keep an atom in place form ${M.siteName.sch}, ${siteWords(M.siteName)}.`);
    const sl = []; if (q.free & 1) sl.push(slider('x', '<i>x</i>', S.x, 0.04, 0.46, 0.01, S.x.toFixed(2))); if (q.free & 2) sl.push(slider('y', '<i>y</i>', S.y, 0.04, 0.46, 0.01, S.y.toFixed(2)));
    if ($('xy')._k !== S.n + ',' + S.site) { setHTML($('xy'), sl.join('')); $('xy')._k = S.n + ',' + S.site; } else sync('xy', { x: [S.x, S.x.toFixed(2)], y: [S.y, S.y.toFixed(2)] });
    all('[data-m]').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.m) === S.m)); setHTML($('orbhint'), KIND[S.m].also);
    $('hopbox').hidden = mode !== 'hop'; if (mode !== 'hop') return;
    all('[data-range]').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.range) === S.range));
    const sh = hop().shells, near = i => sh[i].list.filter(b => b.i === 0).length; setHTML($('rangehint'), `Atom 1 has ${near(0)} at distance ${num(sh[0].d, 3)}${S.range === 2 ? `, and ${near(1)} at ${num(sh[1].d, 3)}` : ''}. The cell edge a is ${num(norm([M.g.M[0][0], M.g.M[1][0]]), 2)}.${q.free ? ' The strengths below don\'t change with distance, so moving the atoms matters only when it changes which ones are nearest.' : ''}`);
    const names = { a: ['', 'σ, along the bond', 'lobes along the bond'], b: ['', 'π, across the bond', 'lobes at 45° to the bond'] }, P = hop().parts, key = [S.m, S.range].join();
    if ($('tbox')._k !== key) { setHTML($('tbox'), P.map(p => slider(p.id, `${symbol(p.id)} <span class="soft">${[S.range === 2 ? (p.shell === 1 ? 'nearest' : 'second nearest') : '', names[p.kind][S.m]].filter(Boolean).join(', ')}</span>`, S.t[S.m][p.id], -3, 3, 0.1, num(S.t[S.m][p.id]))).join('')); $('tbox')._k = key; } else sync('tbox', S.t[S.m]);
  }
  function sync(box, v) { all('input', $(box)).forEach(i => { const z = v[i.id], [a, t] = Array.isArray(z) ? z : [z, num(z)]; if (document.activeElement !== i || Number(i.value) !== a) i.value = a; i.closest('.ctrl').querySelector('output').textContent = t; }); $(box)._h = null; }

  // ---------- render ----------
  const UI = { fit: uiFit, project: uiProject, hop: uiHop };
  function render() {
    const M = model(); S.ir = Math.min(S.ir, M.chars.rows.length - 1); S.j = Math.min(S.j, M.D - 1); S.step = Math.min(S.step, M.order);
    all('.mode-intro').forEach(e => { e.hidden = e.dataset.for !== mode; }); all('.tab').forEach(t => { const on = t.dataset.mode === mode; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on) $('lab').setAttribute('aria-labelledby', t.id); });
    controls(); $('transport').hidden = mode !== 'project';
    setHTML($('stats'), [['Group', M.g.sym, `${M.order} ${M.order === 1 ? 'move' : 'moves'}, ${M.g.sch}`], ['Atoms', M.N, 'in each cell'], ['Orbitals', M.D, `${KIND[S.m].html} on each`], ['They hold', `<span class="holds hide-q">${contents(M)}</span><span class="when-covered">?</span>`, `<span class="hide-q">${M.count.some(n => n > 1) ? 'some labels repeat' : 'each label once'}</span>`]].map(([a, b, c]) => `<div class="stat"><div class="stat__label">${a}</div><div class="stat__value">${b}</div><div class="stat__sub">${c}</div></div>`).join(''));
    drawQuiz(); UI[mode]();
    const v = mode === 'hop' ? tidy(level().v[part()]) : mode === 'project' ? proj().sum : null, need = v && (complex(v) || (mode === 'project' && proj().run.some(complex))); if (!need) S.im = false;
    setHTML($('pic-tools'), mode === 'fit' ? '<button type="button" class="btn-quiet btn-small" id="again">Make it again</button>' : need ? `<span class="seg seg--inline" role="group" aria-label="Part of the state shown"><button type="button" data-im="0" aria-pressed="${!S.im}">Real part</button><button type="button" data-im="1" aria-pressed="${S.im}">Imaginary part</button></span>` : '');
    setHTML($('legend'), [[TEAL, 'swatch--stem', 'positive'], [CORAL, 'swatch--stem', 'negative']].concat(mode === 'hop' ? [[SLATE, '', 'nearest hop']].concat(S.range === 2 ? [[AMBER, 'swatch--dash', 'second nearest hop']] : []) : mode === 'fit' ? [[GOLD, '', 'the move']] : []).map(([c, k, l]) => `<li><span class="swatch ${k}" style="color:${c}"></span><span>${l}</span></li>`).join(''));
    draw();
  }
  function draw() { $('pic').setAttribute('aria-label', { fit: 'The orbitals of one cell and where the chosen move takes them', project: 'The running sum of the images', hop: 'The chosen state and the hops between atoms' }[mode]); DRAW[mode](); }
  const stop = () => { cancelAnimationFrame(raf); clearTimeout(timer); anim = null; playing = landing = false; };
  function fly(ms, then) { cancelAnimationFrame(raf); if (still) { anim = null; draw(); if (then) timer = setTimeout(then, 500); return; } const t0 = performance.now(), f = t => { const s = Math.min(1, Math.max(0, (t - t0) / ms)); if (s < 1) { anim = { t: s < 0.5 ? 2 * s * s : 1 - 2 * (1 - s) * (1 - s) }; draw(); raf = requestAnimationFrame(f); } else { anim = null; draw(); if (then) then(); } }; anim = { t: 0 }; draw(); raf = requestAnimationFrame(f); }
  function next() { if (S.step >= model().order) { playing = false; return render(); } S.show = 'sum'; S.step++; if (S.step >= model().order) playing = false; landing = true; render(); fly(900, () => { landing = false; if (playing) next(); else render(); }); }

  // ---------- changes ----------
  function place(n, site) { const z = C.SITES[n][site]; Object.assign(S, { n, site, x: z.x || 0, y: z.y || 0, j: 0, show: 'sum', at: null, lev: 0, part: 0, sym: null }); S.cls = Math.min(1, model().chars.classes.length - 1); S.ir = firstRow(); S.step = model().order; }
  const firstRow = () => { const M = model(), c = M.count, k = c.map((v, i) => i).filter(i => c[i]); return k.length > 1 ? k[1] : k[0]; };
  const kind = m => { Object.assign(S, { m, show: 'sum', at: null, lev: 0, part: 0, sym: null, j: 0 }); if (!model().count[S.ir]) S.ir = firstRow(); S.step = model().order; };
  function preset(p) { S.m = p.set.m; S.t = HOPS(); if (p.t) S.t[0].a1 = p.t; S.range = 1; place(p.set.n, p.set.site); }
  // a slider for x or y. Places where atoms would meet are stepped over
  function shift(k, v) {
    const n = C.build(S.n, S.site, C.SITES[S.n][S.site].x || 0, C.SITES[S.n][S.site].y || 0, 0).N, from = S[k], dir = v >= from ? 1 : -1, ok = w => { const M = C.build(S.n, S.site, k === 'x' ? w : S.x, k === 'y' ? w : S.y, 0); return M.N === n && C.bonds(M)[0].d > 0.09; };
    for (let i = 0; i < 40; i++) { const w = Math.round((v + dir * i * 0.01) * 100) / 100; if (w < 0.04 || w > 0.46) break; if (ok(w)) { S[k] = w; break; } } Object.assign(S, { at: null, show: 'sum' });
  }
  const QS = {
    q1: () => { preset(PRESETS[0]); mode = 'fit'; S.cls = 1; }, q2: () => { preset(PRESETS[0]); kind(1); mode = 'fit'; S.cls = 4; }, q3: () => { preset(PRESETS[0]); mode = 'project'; S.ir = 2; S.step = 0; }, q4: () => { preset(PRESETS[0]); mode = 'project'; S.ir = 4; S.step = 0; },
    q5: () => { preset(PRESETS[0]); mode = 'hop'; }, q6: () => { preset(PRESETS[2]); mode = 'hop'; }, q7: () => { preset(PRESETS[0]); place(11, 6); mode = 'hop'; }, q8: () => { preset(PRESETS[0]); place(10, 3); mode = 'hop'; }
  };
  // a loaded question sits above the picture, and the results stay covered until the reader asks for them
  const cards = () => all('.predict');
  function drawQuiz() {
    const on = !!quiz, c = on ? cards()[quiz.i] : null; $('quiz').hidden = !on; $('plots').dataset.cover = on && !quiz.open ? mode : ''; if (!on) { setHTML($('quiz'), ''); return; }
    setHTML($('quiz'), `<div class="predict__head"><span class="predict__tag">${c.querySelector('.predict__tag').textContent}</span></div><p>${c.querySelector(':scope > p').innerHTML}</p>${quiz.open ? `<div class="quiz__a">${c.querySelector('details').querySelector('p').innerHTML}</div>` : `<p class="how">${mode === 'project' ? 'Make your prediction, then press Play.' : 'Make your prediction. The results are covered until you show them.'}</p>`}
      <div class="picks">${quiz.open ? '' : '<button type="button" class="btn-play btn-small" id="q-show">Show the result</button>'}${quiz.i + 1 < cards().length ? '<button type="button" class="btn-quiet btn-small" id="q-next">Next question</button>' : ''}<button type="button" class="btn-quiet btn-small" id="q-end">Close the question</button></div>`);
  }
  function ask(i) { stop(); QS['q' + (i + 1)](); quiz = { i, open: false }; render(); $('quiz').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); $('quiz').focus({ preventScroll: true }); }
  document.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.q) return ask(Number(d.q.slice(1)) - 1);
    if (b.id === 'q-next') return ask(quiz.i + 1);
    if (b.id === 'q-show') { stop(); quiz.open = true; if (mode === 'project') S.step = model().order; return render(); }
    if (b.id === 'q-end') { quiz = null; render(); return $('tab-' + mode).focus({ preventScroll: true }); }
    if (d.mode) { stop(); quiz = null; mode = d.mode; return render(); }
    if (!b.closest('#lab')) return;
    if (b.id === 'play') { if (playing) { stop(); return render(); } stop(); if (S.step >= model().order) S.step = 0; playing = true; return next(); }
    stop();
    if (b.id === 'again') { render(); return fly(1300); }
    if (b.id === 'next') return next();
    if (b.id === 'back') { S.show = 'sum'; S.step--; return render(); }
    if (d.preset || d.n || d.site || d.fit || b.id === 'reset') quiz = null;
    if (b.id === 'reset') { S = fresh(); return render(); }
    if (d.cls !== undefined) { S.cls = Number(d.cls); render(); return fly(1300); }
    if (d.fit) { const [m, i] = d.fit.split(',').map(Number); if (m !== S.m) kind(m); S.ir = i; S.j = first(i); S.show = 'sum'; S.step = model().order; mode = 'project'; render(); $('tab-project').focus({ preventScroll: true }); return $('experiments').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); }
    if (d.preset) preset(PRESETS.find(p => p.id === d.preset)); else if (d.n) place(Number(d.n), START[d.n]); else if (d.site) place(S.n, Number(d.site)); else if (d.m) kind(Number(d.m));
    else if (d.range) { S.range = Number(d.range); S.lev = 0; S.part = 0; S.sym = null; } else if (d.row) S.ir = Number(d.row); else if (d.build) { S.ir = C.basis(model())[Number(d.build)].ir; S.j = first(S.ir); S.show = 'b' + d.build; S.step = model().order; } else if (d.ir) { S.ir = Number(d.ir); S.show = 'sum'; } else if (d.j) { S.j = Number(d.j); S.show = 'sum'; }
    else if (d.step) { S.step = Number(d.step); S.show = 'sum'; } else if (d.show) S.show = d.show; else if (d.lev) { S.lev = Number(d.lev); S.part = 0; S.at = null; } else if (d.part) { S.part = Number(d.part); S.at = null; } else if (d.at) S.at = Number(d.at); else if (d.sym) S.sym = d.sym === '1'; else if (d.im) S.im = d.im === '1'; else return;
    render();
  });
  const first = i => { const M = model(); for (let j = 0; j < M.D; j++) if (!C.zero(C.project(M, M.chars.rows[i], C.unit(M.D, j)))) return j; return 0; };
  document.addEventListener('input', ev => {
    const t = ev.target, k = t.dataset && t.dataset.sl; if (!k) return; stop(); const v = Number(t.value);
    if (k === 'x' || k === 'y') shift(k, v); else { const l = level(); S.t[S.m][k] = v; const s = sol().levels, i = s.findIndex(q => q.ir === l.ir && q.copy === l.copy); S.lev = Math.max(0, i); } render();
  });
  $('pic').addEventListener('click', ev => {   // pick an atom by clicking on it
    if (mode === 'fit' || anim) return; const f = frame(), b = $('pic').getBoundingClientRect(), q = [ev.clientX - b.left, ev.clientY - b.top]; draw();
    const hit = f.M.atoms.map((a, j) => { const p = f.F(a.r); return [Math.hypot(p[0] - q[0], p[1] - q[1]), j]; }).sort((a, z) => a[0] - z[0])[0]; if (hit[0] > f.R + 14) return; stop(); if (mode === 'hop') S.at = hit[1]; else { S.j = hit[1] * f.M.dim + (S.j % f.M.dim); S.show = 'sum'; } render();
  });
  all('.tab').forEach((t, i, a) => t.addEventListener('keydown', e => { const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: a.length - 1 }[e.key]; if (k === undefined) return; e.preventDefault(); const n = a[(k + a.length) % a.length]; stop(); mode = n.dataset.mode; quiz = null; render(); n.focus(); }));
  if ('ResizeObserver' in window) { let w = 0; new ResizeObserver(() => { const z = $('pic').parentElement.clientWidth; if (!anim) { if (mode === 'hop' && z !== w) levels(); draw(); } w = z; }).observe($('pic').parentElement); }
  if (window.matchMedia('(max-width: 980px)').matches) all('.fold').forEach(d => { d.open = false; });
  render(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!anim) draw(); });
  window.PRJ_LAB = { state: () => S, mode: () => mode, model, proj, sol, set: o => { stop(); Object.assign(S, o); render(); }, place: (n, s) => { stop(); place(n, s); render(); }, count: () => C.SITES };
})();
