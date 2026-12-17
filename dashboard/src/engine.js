  // ---------- shared engine (methods of Component) ----------
  C() {
    return { NAVY: '#17212E', INK: '#111827', MUTED: '#6B7280', GRID: '#EEF0F3', LINE: '#E5E7EB',
      PRI: '#2E5E7E', SEC: '#8DB3C9', AMB: '#D19A3E', RED: '#C0564A', GRN: '#3F8A64', NONE: '#D7DDE4',
      M: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      ACT: ['Replenishment Review', 'Monitor', 'Excess Inventory Review', 'No Immediate Action'],
      SHORT: ['Replenish', 'Monitor', 'Excess', 'No action'],
      ACOL: ['#C0564A', '#D19A3E', '#2E5E7E', '#D7DDE4'],
      PERIODS: [['Jan–Dec 2024', [0,1,2,3,4,5,6,7,8,9,10,11]], ['Q1 2024', [0,1,2]], ['Q2 2024', [3,4,5]], ['Q3 2024', [6,7,8]],
        ['Q4 2024', [9,10,11]], ['H1 2024', [0,1,2,3,4,5]], ['H2 2024', [6,7,8,9,10,11]]] };
  }
  D() { return this.constructor.DATA; }
  st() { return Object.assign({ wh: 'All', sup: 'All', act: 'All', period: 'Jan–Dec 2024', open: null }, this.state || {}); }
  fm(v, d) { d = d === undefined ? 1 : d; const a = Math.abs(v);
    if (a >= 1e6) return '$' + (v / 1e6).toFixed(d) + 'M'; if (a >= 1e3) return '$' + (v / 1e3).toFixed(d) + 'K'; return '$' + Math.round(v); }
  mm(v) { return '$' + (v / 1e6).toFixed(2) + 'M'; }
  kk(v) { return '$' + Math.round(v / 1e3) + 'K'; }
  pct(v, d) { return (v * 100).toFixed(d === undefined ? 1 : d) + '%'; }
  sgn(v, d) { const s = (v * 100).toFixed(d === undefined ? 1 : d); return (v >= 0 ? '+' : '−') + s.replace('-', '') + '%'; }
  num(v) { return Math.round(v).toLocaleString('en-US'); }
  div(a, b) { return b ? a / b : 0; }
  months(s) { const p = this.C().PERIODS.find(x => x[0] === s.period); return p ? p[1] : this.C().PERIODS[0][1]; }
  whIdx(s) { return s.wh === 'All' ? -1 : this.D().W.indexOf(s.wh); }
  supIdx(s) { return s.sup === 'All' ? -1 : this.D().S.indexOf(s.sup); }
  sales(s, usePeriod, useSup) {
    const w = this.whIdx(s), p = this.supIdx(s), ms = usePeriod ? this.months(s) : null;
    return this.D().sales.filter(r => (w < 0 || r[1] === w) && (!useSup || p < 0 || r[2] === p) && (!ms || ms.indexOf(r[0]) >= 0));
  }
  inv(s, useSup, useAct) {
    const w = this.whIdx(s), p = this.supIdx(s), a = s.act === 'All' ? -1 : this.C().ACT.indexOf(s.act);
    return this.D().inv.filter(r => (w < 0 || r[1] === w) && (!useSup || p < 0 || r[2] === p) && (!useAct || a < 0 || r[9] === a));
  }
  agg(rows) { const o = { n: 0, u: 0, rev: 0, cogs: 0, fc: 0, ae: 0 };
    rows.forEach(r => { o.n += r[4]; o.u += r[5]; o.rev += r[6]; o.cogs += r[7]; o.fc += r[8]; o.ae += r[9]; });
    o.gp = o.rev - o.cogs; o.margin = this.div(o.gp, o.rev); o.wape = this.div(o.ae, o.u); return o; }
  byMonth(rows) { const out = []; for (let m = 0; m < 12; m++) out.push(this.agg(rows.filter(r => r[0] === m))); return out; }
  invAgg(rows) { const o = { n: rows.length, units: 0, val: 0, dem: 0, lt: 0, cnt: [0, 0, 0, 0], exVal: 0, exU: 0 };
    rows.forEach(r => { o.units += r[3]; o.val += r[4]; o.dem += r[5]; o.lt += r[7]; o.cnt[r[9]]++;
      if (r[9] === 2) { const x = Math.max(0, r[3] - r[5] * 35); o.exU += x; o.exVal += x * r[10]; } });
    o.dos = this.div(o.units, o.dem); o.ltAvg = this.div(o.lt, o.n); o.review = o.n - o.cnt[3]; return o; }
  nice(max) { if (!(max > 0)) return { top: 1, step: 0.2 }; const raw = max / 5, mag = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / mag;
    const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag; return { top: step * Math.ceil(max / step - 1e-9), step: step }; }
  niceStep(raw) { if (!(raw > 0)) return 1; const mag = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / mag;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag; }
  // ---------- dropdowns ----------
  dd(s, key, label, options) {
    const self = this;
    return { key: key, label: label, value: s[key], open: s.open === key,
      toggle: () => self.setState({ open: s.open === key ? null : key }),
      options: options.map(o => ({ label: o, bg: o === s[key] ? '#33445A' : 'transparent', fw: o === s[key] ? 600 : 400,
        pick: () => self.setState({ [key]: o, open: null }) })) };
  }
  ddWrap(s, list) { const self = this; const active = list.some(d => d.value !== d.options[0].label);
    return { dds: list, anyActive: active, clear: () => self.setState({ wh: 'All', sup: 'All', act: 'All', period: 'Jan–Dec 2024', open: null }) }; }
  whOpts() { return ['All'].concat(this.D().W); }
  supOpts() { return ['All'].concat(this.D().S); }
  // ---------- small parts ----------
  spark(vals, color) { const w = 64, h = 28; if (vals.length < 2) return { show: false, area: '', line: '', cx: 0, cy: 0, color: color };
    let lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals); if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
    const X = i => 2 + (w - 4) * i / (vals.length - 1), Y = v => 3 + (h - 6) * (1 - (v - lo) / (hi - lo));
    const pts = vals.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ');
    return { show: true, line: pts, area: '2,' + h + ' ' + pts + ' ' + (w - 2) + ',' + h, cx: X(vals.length - 1), cy: Y(vals[vals.length - 1]), color: color }; }
  kpi(label, value, caption, o) { o = o || {};
    return { label: label, value: value, caption: caption, hasDot: !!o.dot, dot: o.dot || '#000', sp: o.sp || { show: false, area: '', line: '', cx: 0, cy: 0, color: '#000' },
      hasProg: o.prog !== undefined, prog: (o.prog || 0).toFixed(1) }; }
  // ---------- charts ----------
  columns(cats, vals, colors, w, h, fmt) {
    const L = 8, R = 8, Tp = 18, B = 22, pw = w - L - R, ph = h - Tp - B, step = pw / cats.length, bw = step * 0.58;
    const ymax = Math.max(1, Math.max.apply(null, vals) * 1.18);
    return { baseY: Tp + ph, x2: w - R, bars: cats.map((c, i) => { const bh = ph * vals[i] / ymax, x = L + step * i + (step - bw) / 2;
      return { x: x, y: Tp + ph - bh, w: bw, h: bh, fill: colors[i], cx: x + bw / 2, ly: Tp + ph - bh - 6, label: fmt(vals[i]), cat: c, cy: h - 5 }; }) };
  }
  combo(cats, bars, line, w, h, bfmt, lfmt) {
    const L = 46, R = 44, Tp = 30, B = 22, pw = w - L - R, ph = h - Tp - B, step = pw / Math.max(1, cats.length), bw = step * 0.56;
    const bs = this.nice(Math.max.apply(null, bars.concat([0])) * 1.05), nb0 = Math.max(1, Math.round(bs.top / bs.step)), lmax = Math.max.apply(null, line.concat([0])) * 1.12, ls = { step: lmax / nb0 >= 1 ? Math.ceil(lmax / nb0) : this.niceStep(lmax / nb0) };
    const nb = Math.max(1, Math.round(bs.top / bs.step)), lt = ls.step * nb;
    const Yb = v => Tp + ph * (1 - v / bs.top), Yl = v => Tp + ph * (1 - v / lt), grid = [];
    for (let i = 0; i <= nb; i++) { const t = bs.step * i; grid.push({ y: Yb(t), ty: Yb(t) + 4, lb: bfmt(t), rb: lfmt(ls.step * i) }); }
    if (Math.max.apply(null, line.concat([0])) > lt * 0.98) { /* keep line inside */ }
    const bx = cats.map((c, i) => { const x = L + step * i + (step - bw) / 2;
      return { x: x, y: Yb(bars[i]), w: bw, h: Math.max(0, Tp + ph - Yb(bars[i])), cat: c, cx: x + bw / 2, cy: h - 5 }; });
    const dots = cats.map((c, i) => ({ x: bx[i].cx, y: Yl(line[i]), ly: Yl(line[i]) - 9, label: lfmt(line[i]) }));
    return { L: L, xr: w - R, rx: w - R + 8, grid: grid, bars: bx, line: dots.map(d => d.x.toFixed(1) + ',' + d.y.toFixed(1)).join(' '), dots: dots };
  }
  hbar(rows, w, h, labW, ref) {
    const step = h / Math.max(1, rows.length), bh = Math.min(14, step * 0.55), pw = w - labW - 44;
    const xmax = Math.max(10, Math.ceil(Math.max.apply(null, rows.map(r => r.v).concat([0])) * 1.15));
    return { refX: labW + pw * ref / xmax, rows: rows.map((r, i) => { const cy = step * i + step / 2;
      return { cat: r.cat, ly: cy + 4, by: cy - bh / 2, bh: bh, bw: Math.max(1, pw * r.v / xmax), fill: r.fill, val: r.label, lx: labW - 8, vx: w - 2 }; }) };
  }
  stacked(rows, w, h, labW) {
    const totals = rows.map(r => r.parts.reduce((a, b) => a + b, 0)), xmax = Math.max(1, Math.max.apply(null, totals) * 1.15);
    const Tp = 22, step = (h - Tp) / Math.max(1, rows.length), bh = Math.min(14, step * 0.6), pw = w - labW - 8, col = this.C().ACOL;
    return rows.map((r, i) => { const cy = Tp + step * i + step / 2; let x = labW; const segs = [];
      r.parts.forEach((v, j) => { const bw = pw * v / xmax; if (v) segs.push({ x: x, y: cy - bh / 2, w: bw, h: bh, fill: col[j] }); x += bw; });
      return { cat: r.cat, lx: labW - 8, ly: cy + 4, segs: segs, tx: x + 6, total: totals[i] }; });
  }
  scatter(pts, w, h, xavg, yavg) {
    const L = 40, R = 14, Tp = 10, B = 34, C = this.C();
    if (!pts.length) return { pts: [], xt: [], yt: [], q: { x: 0, y: 0, w: 0, h: 0 }, vx: 0, hy: 0, qx: 0, qy: 0, qa: 'start', ylab: (Tp + h - B) / 2, bx: L, ex: w - R, by: h - B };
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
    let x0 = Math.floor((Math.min.apply(null, xs) - 0.3) * 2) / 2, x1 = Math.ceil((Math.max.apply(null, xs) + 0.5) * 2) / 2, y0 = Math.floor(Math.min.apply(null, ys) - 1.2), y1 = Math.ceil(Math.max.apply(null, ys) + 1.2);
    const X = v => L + (w - L - R) * (v - x0) / (x1 - x0), Y = v => Tp + (h - Tp - B) * (1 - (v - y0) / (y1 - y0));
    const xstep = this.nice((x1 - x0) / 2).step, ystep = this.nice(y1 - y0).step, xt = [], yt = [];
    for (let t = Math.ceil(x0 / xstep) * xstep; t <= x1 + 1e-9; t += xstep) xt.push({ x: X(t), y: h - 19, label: (+t.toFixed(1)).toString() });
    for (let t = Math.ceil(y0 / ystep) * ystep; t <= y1 + 1e-9; t += ystep) yt.push({ y: Y(t), ty: Y(t) + 4, label: (+t.toFixed(1)).toString() });
    const smax = Math.max.apply(null, pts.map(p => p.s).concat([1]));
    const out = { bx: L, ex: w - R, by: h - B, ylab: (Tp + h - B) / 2, xt: xt, yt: yt, vx: X(xavg), hy: Y(yavg),
      q: { x: X(xavg), y: Y(yavg), w: Math.max(0, w - R - X(xavg)), h: Math.max(0, h - B - Y(yavg)) }, qx: X(xavg) + 6, qy: h - B - 6,
      pts: this.placeLabels(pts.map(p => { const r = 4 + 6 * p.s / smax, hot = p.x > xavg && p.y < yavg;
        return { cx: X(p.x), cy: Y(p.y), r: r, fill: hot ? C.RED : C.PRI, label: p.label, fw: hot ? 600 : 400 }; }), w - R) };
    const placed = out.pts, qw = 118, qx0 = X(xavg), qy0 = Y(yavg), boxes = placed.map(p => ({ x0: p.cx - p.r, x1: p.cx + p.r, y0: p.cy - p.r, y1: p.cy + p.r }))
      .concat(placed.map(p => { const tw = p.label.length * 5.8, x0 = p.anchor === 'start' ? p.lx : p.anchor === 'end' ? p.lx - tw : p.lx - tw / 2; return { x0: x0, x1: x0 + tw, y0: p.ly - 9, y1: p.ly + 2 }; }));
    const cands = [[qx0 + 6, h - B - 6, 'start'], [w - R - 4, h - B - 6, 'end'], [w - R - 4, qy0 + 14, 'end'], [qx0 + 6, qy0 + 14, 'start']];
    let pick = cands[0];
    for (const c of cands) { const x0 = c[2] === 'start' ? c[0] : c[0] - qw, bb = { x0: x0, x1: x0 + qw, y0: c[1] - 10, y1: c[1] + 2 };
      if (!boxes.some(o => bb.x0 < o.x1 && bb.x1 > o.x0 && bb.y0 < o.y1 && bb.y1 > o.y0)) { pick = c; break; } }
    out.qx = pick[0]; out.qy = pick[1]; out.qa = pick[2];
    return out;
  }
  placeLabels(pts, xmax) {
    const boxes = pts.map(p => ({ x0: p.cx - p.r, x1: p.cx + p.r, y0: p.cy - p.r, y1: p.cy + p.r })), hit = b => boxes.some(o => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
    return pts.map(p => { const tw = p.label.length * 5.8, cands = [['start', p.cx + p.r + 3, p.cy + 4], ['end', p.cx - p.r - 3, p.cy + 4], ['middle', p.cx, p.cy - p.r - 4], ['middle', p.cx, p.cy + p.r + 11]];
      let pick = cands[0];
      for (const c of cands) { const x0 = c[0] === 'start' ? c[1] : c[0] === 'end' ? c[1] - tw : c[1] - tw / 2, b = { x0: x0, x1: x0 + tw, y0: c[2] - 9, y1: c[2] + 2 };
        if (b.x1 <= xmax + 4 && b.x0 >= 0 && !hit(b)) { pick = c; boxes.push(b); break; } }
      return Object.assign(p, { anchor: pick[0], lx: pick[1], ly: pick[2] }); });
  }
  donut(parts, size) {
    const cx = size / 2, cy = size / 2, r = size / 2 - 10, total = parts.reduce((a, p) => a + p.v, 0), arcs = [];
    let a0 = -Math.PI / 2; const pt = a => (cx + r * Math.cos(a)).toFixed(2) + ' ' + (cy + r * Math.sin(a)).toFixed(2);
    parts.forEach(p => { if (!p.v || !total) return; const frac = p.v / total;
      if (frac > 0.9999) { arcs.push({ d: 'M' + pt(a0) + ' A' + r + ' ' + r + ' 0 1 1 ' + pt(a0 + Math.PI) + ' A' + r + ' ' + r + ' 0 1 1 ' + pt(a0), c: p.c }); return; }
      const a1 = a0 + 2 * Math.PI * frac; arcs.push({ d: 'M' + pt(a0) + ' A' + r + ' ' + r + ' 0 ' + (frac > 0.5 ? 1 : 0) + ' 1 ' + pt(a1), c: p.c }); a0 = a1; });
    return arcs;
  }
  gapStyle(g) { return g < 0 ? { bg: '#F8E3E0', fg: '#C0564A' } : g <= 7 ? { bg: '#F8EEDC', fg: '#8A5A12' } : g > 21 ? { bg: '#E3ECF2', fg: '#2E5E7E' } : { bg: '#F3F4F6', fg: '#374151' }; }
