/* FEM duty calculation, based on "FEM Calculator - 14082026.xlsx" with two FEM 9.511 changes.
 *
 *   tm = 2 · H · N · T / (60 · v)                 mean operating time, h/day (sheet F5)
 *   K  = ∛( Σ βi³ · ti )                           cubic-mean load spectrum factor (FEM 9.511)
 *        βi = load i / SWL,  ti = share of operating time (Σ ti = 1)
 *   Load spectrum from ROUND(K,2): ≤0.50 Light, ≤0.63 Medium, ≤0.80 Heavy, else Very heavy (sheet F9)
 *   FEM duty from spectrum + tm bands, including 5m (FEM 9.511). The sheet stopped at 4m.
 */
(function (root) {
  'use strict';

  var SPECTRA = ['1 LIGHT DUTY', '2 MEDIUM DUTY', '3 HEAVY DUTY', '4 VERY HEAVY DUTY'];
  var K_RANGES = ['0.00–0.50', '0.51–0.63', '0.64–0.80', '0.81–1.00'];
  var CLASSES = ['1Bm', '1Am', '2m', '3m', '4m', '5m'];
  // ISO 4301 mechanism group equivalents (for information).
  var ISO = { '1Bm': 'M3', '1Am': 'M4', '2m': 'M5', '3m': 'M6', '4m': 'M7', '5m': 'M8' };
  // tm upper limits (exclusive) for 1Bm, 1Am, 2m, 3m, 4m, 5m.
  // Infinity = open-ended. tm at or above the last finite limit is beyond the FEM 9.511 table.
  var BANDS = [
    [2, 4, 8, 16, Infinity, Infinity],   // Light: ≥16 h/day stays 4m (5m not reached)
    [1, 2, 4, 8, 16, Infinity],          // Medium: ≥16 h/day is 5m
    [0.5, 1, 2, 4, 8, 16],               // Heavy: 8–16 is 5m, ≥16 is beyond 5m
    [0.25, 0.5, 1, 2, 4, 8]              // Very heavy: 4–8 is 5m, ≥8 is beyond 5m
  ];
  var TIME_TOL = 0.05; // % tolerance on the time shares adding up to 100

  // Excel ROUND(x, 2): half away from zero, tolerant of binary float noise (0.505 -> 0.51).
  function round2(x) {
    var y = Number((Math.abs(x) * 100).toPrecision(15));
    return (x < 0 ? -1 : 1) * Math.round(y) / 100;
  }

  function isNum(x) { return typeof x === 'number' && isFinite(x); }

  function spectrumIndex(kR) {
    if (kR <= 0.5) return 0;
    if (kR <= 0.63) return 1;
    if (kR <= 0.8) return 2;
    return 3;
  }

  // Returns a CLASSES index, or 6 when tm is beyond the table.
  function dutyIndex(s, tm) {
    var b = BANDS[s];
    for (var i = 0; i < b.length; i++) if (tm < b[i]) return i;
    return b.length;
  }

  /* Cubic mean load spectrum factor.
   * loads: [{ load: tonnes, time: % of operating time }]. Rows with both fields blank are ignored. */
  function cubicK(loads, swl) {
    var out = { k: null, totalTime: 0, rows: [], error: null, incomplete: false };
    var rows = (loads || []).filter(function (r) { return r && (r.load !== null && r.load !== undefined || r.time !== null && r.time !== undefined); });
    if (!rows.length) { out.incomplete = true; return out; }
    var sum = 0;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!isNum(r.load) || !isNum(r.time)) { out.incomplete = true; continue; }
      out.totalTime += r.time;
      if (isNum(swl) && swl > 0) {
        var beta = r.load / swl;
        out.rows.push({ beta: beta, t: r.time / 100 });
        sum += beta * beta * beta * (r.time / 100);
      }
    }
    if (out.incomplete || !(isNum(swl) && swl > 0)) { out.incomplete = true; return out; }
    if (Math.abs(out.totalTime - 100) > TIME_TOL) {
      out.error = 'Time shares add up to ' + fmt(out.totalTime, 1) + ' %; they must total 100 %';
      return out;
    }
    if (out.rows.some(function (x) { return x.beta > 1 + 1e-12; })) {
      out.error = 'A load is above the SWL';
      return out;
    }
    out.k = Math.cbrt(sum);
    return out;
  }

  /* inputs: { H, N, T, v, swl, loads:[{load,time}] } with numbers, or null when blank. */
  function calculate(inp) {
    var r = {
      tm: null, k: null, kRounded: null, totalTime: 0,
      spectrum: null, spectrumIndex: null,
      duty: null, dutyIndex: null, iso: null,
      status: 'ok', message: '', warnings: []
    };

    var haveTm = [inp.H, inp.N, inp.T, inp.v].every(isNum);
    if (haveTm) r.tm = 2 * inp.H * inp.N * inp.T / (60 * inp.v);

    var kc = cubicK(inp.loads, inp.swl);
    r.totalTime = kc.totalTime;
    if (kc.error) { r.status = 'error'; r.message = kc.error; return r; }
    if (kc.k !== null) {
      r.k = kc.k; r.kRounded = round2(r.k);
      r.spectrumIndex = spectrumIndex(r.kRounded); r.spectrum = SPECTRA[r.spectrumIndex];
    }

    if (!haveTm || !isFinite(r.tm) || kc.incomplete || r.k === null) {
      r.status = 'incomplete'; r.message = 'Enter inputs';
      return r;
    }
    if (r.tm < 0) { r.status = 'error'; r.message = 'Check inputs'; return r; }

    r.dutyIndex = dutyIndex(r.spectrumIndex, r.tm);
    if (r.dutyIndex >= CLASSES.length) {
      r.status = 'beyond'; r.message = 'Beyond 5m';
      r.warnings.push('tm of ' + fmt(r.tm, 2) + ' h/day with a ' + r.spectrum.replace(/^\d /, '').toLowerCase() +
        ' spectrum is above 5m, the highest FEM 9.511 group. It needs a special design: check with the hoist manufacturer.');
      return r;
    }
    r.duty = CLASSES[r.dutyIndex];
    r.iso = ISO[r.duty];
    return r;
  }

  function fmt(x, d) {
    if (!isNum(x)) return '—';
    return x.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  var api = { calculate: calculate, cubicK: cubicK, round2: round2, fmt: fmt, SPECTRA: SPECTRA,
              K_RANGES: K_RANGES, CLASSES: CLASSES, BANDS: BANDS, ISO: ISO };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FEM = api;
})(this);
