/* The Lattice Wake: pull or no pull?
   measure() runs the lattice for one speed of electron 1 and finds the deepest point of electron 2's energy behind it;
   classify() turns that into a verdict. The page uses classify() on its live curve, and measure() (in a Web Worker,
   scan-worker.js) for the scan over speeds. The notebook does the same in Python (its section 6). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./model.js'));
  else root.LatticeScan = factory(root.LatticeWake);
})(this, function (LW) {
  'use strict';
  var A = LW.A;
  var NONE = 0.005,   // a well shallower than 0.5% of electron 1's push at contact counts as none
      WEAK = 0.02,    // below 2% it is weak
      STATIC = 0.10;  // slower than sound, a well deeper than 10% means the ions crowd round electron 1 itself

  // speeds for the scan: 15 steps from 4 to 120 km/s, evenly spaced on a log scale (the speed slider's range)
  var SPEEDS = [];
  for (var i = 0; i < 15; i++) SPEEDS.push(+(4 * Math.pow(30, i / 14)).toPrecision(3));

  // the deepest point of U(d) = the ions' pull + the push, beyond half a spacing behind electron 1
  function well(ds, U) {
    var j = -1, m = Infinity;
    for (var k = 0; k < ds.length; k++) if (ds[k] > 0.5 && U[k] < m) { m = U[k]; j = k; }
    return { W: Math.max(0, -m), at: j < 0 ? 0 : ds[j] };
  }
  // the largest ion shift, as a fraction of a spacing
  function maxShift(sim) {
    var m = 0, ux = sim.ux, uy = sim.uy;
    for (var n = 0; n < sim.N; n++) { var q = ux[n] * ux[n] + uy[n] * uy[n]; if (q > m) m = q; }
    return Math.sqrt(m) / A;
  }
  // electron 1's push at contact (its largest value): the scale the well is compared with
  function pushAtContact(sim) { var o = {}; sim.probe(0, o); return o.uPush; }

  function measure(p, vKms) {
    var s = new LW.Sim({ massU: p.massU, kNm: p.kNm, vKms: vKms, lamNm: p.lamNm });
    var vt = s.v * s.tau / A, back = Math.max(14, Math.min(60, Math.ceil(2.2 * vt) + 6));
    s.advance(Math.min(3000, 1.25 * back * A / s.v + 4 * s.tau));
    // average over one lattice period of electron 1's position (8 phases), as the page's plot averages over time
    var per = 4, n = per * back, nph = 8, ds = new Float64Array(n + 1), U = new Float64Array(n + 1), o = {}, k;
    for (k = 0; k <= n; k++) ds[k] = k / per;
    for (var ph = 0; ph < nph; ph++) {
      if (ph) s.advance(A / s.v / nph);
      for (k = 0; k <= n; k++) { s.probe(ds[k] * A, o); U[k] += (o.uIon + o.uPush) / nph; }
    }
    var w = well(ds, U), cs = s.soundSpeeds();
    return { v: vKms, W: w.W, at: w.at, up0: pushAtContact(s), shift: maxShift(s), vt: vt, cT: cs.T * 1e3, cL: cs.L * 1e3 };
  }

  // r: { W, up0, at, v, cT } -> 'wake' | 'static' | 'none', and 'weak' for a shallow wake
  function classify(r) {
    var f = r.up0 > 0 ? r.W / r.up0 : 0, sup = r.v >= r.cT;
    if (!sup) return { kind: f >= STATIC ? 'static' : 'none', f: f, sup: sup, faint: f >= NONE && f < STATIC };
    if (f < NONE) return { kind: 'none', f: f, sup: sup };
    return { kind: 'wake', f: f, sup: sup, weak: f < WEAK };
  }

  return { SPEEDS: SPEEDS, measure: measure, classify: classify, well: well, maxShift: maxShift, pushAtContact: pushAtContact,
           NONE: NONE, WEAK: WEAK, STATIC: STATIC };
});
