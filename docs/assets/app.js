/* SupplyPulse web dashboard: tiny template runtime (no dependencies).
 * Templates use the same syntax as the design preview: {{path}} holes, <sc-for list="{{x}}" as="i">, <sc-if value="{{x}}">,
 * and onClick="{{fn}}" handlers. Each page is a class with renderVals(); setState() re-renders that page. */
(function () {
  'use strict';
  const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function parse(src) {
    const re = /<sc-(for|if)\b([^>]*)>|<\/sc-(for|if)>/g, root = { kids: [] }, stack = [root];
    let last = 0, m;
    while ((m = re.exec(src))) {
      if (m.index > last) stack[stack.length - 1].kids.push({ text: src.slice(last, m.index) });
      last = re.lastIndex;
      if (m[1]) {
        const attr = n => { const a = new RegExp(n + '="\\{\\{\\s*([^}]+?)\\s*\\}\\}"').exec(m[2]); return a && a[1]; };
        const asm = /\bas="(\w+)"/.exec(m[2]);
        const node = m[1] === 'for' ? { type: 'for', list: attr('list'), as: asm && asm[1], kids: [] } : { type: 'if', value: attr('value'), kids: [] };
        stack[stack.length - 1].kids.push(node); stack.push(node);
      } else stack.pop();
    }
    if (last < src.length) root.kids.push({ text: src.slice(last) });
    return root.kids;
  }

  function lookup(path, scopes) {
    path = path.trim();
    if (path === 'true') return true; if (path === 'false') return false;
    const parts = path.split('.');
    for (let i = scopes.length - 1; i >= 0; i--) {
      if (scopes[i] && Object.prototype.hasOwnProperty.call(scopes[i], parts[0])) {
        let v = scopes[i][parts[0]];
        for (let j = 1; j < parts.length; j++) v = v == null ? undefined : v[parts[j]];
        return v;
      }
    }
    return undefined;
  }

  function renderNodes(nodes, scopes, acts) {
    let out = '';
    for (const n of nodes) {
      if (n.text !== undefined) {
        out += n.text
          .replace(/onClick="\{\{\s*([^}]+?)\s*\}\}"/g, (_, p) => { const fn = lookup(p, scopes); acts.push(fn); return 'data-act="' + (acts.length - 1) + '"'; })
          .replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, p) => { const v = lookup(p, scopes); return v === undefined || v === null ? '' : esc(v); });
      } else if (n.type === 'if') {
        if (lookup(n.value, scopes)) out += renderNodes(n.kids, scopes, acts);
      } else {
        const list = lookup(n.list, scopes) || [];
        list.forEach((item, i) => { out += renderNodes(n.kids, scopes.concat([{ [n.as]: item, $index: i }]), acts); });
      }
    }
    return out;
  }

  class DCLogic {
    constructor(onChange) { this.state = {}; this._onChange = onChange; }
    setState(s) { this.state = Object.assign({}, this.state, s); if (this._onChange) this._onChange(); }
  }

  function mount(el, tplSrc, Page) {
    const tree = parse(tplSrc);
    const inst = new Page(() => draw());
    function draw() {
      const acts = [];
      el.innerHTML = renderNodes(tree, [inst.renderVals()], acts);
      el.querySelectorAll('[data-act]').forEach(b => {
        const fn = acts[+b.getAttribute('data-act')];
        if (typeof fn === 'function') b.addEventListener('click', e => { e.stopPropagation(); fn(); });
      });
    }
    draw();
    return inst;
  }

  window.SPRuntime = { DCLogic: DCLogic, mount: mount, parse: parse, renderNodes: renderNodes };
})();
(function () {
'use strict';
class Base extends SPRuntime.DCLogic {
  static DATA = window.SP_DATA;
  state = { wh: 'All', sup: 'All', act: 'All', period: 'Jan–Dec 2024', open: null };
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
}
class P_OVERVIEW extends Base {
  renderVals() {
    const s = this.st(), C = this.C(), D = this.D();
    const S = this.sales(s, false, true), I = this.inv(s, true, false);
    const t = this.agg(S), bm = this.byMonth(S), ia = this.invAgg(I);
    const rev = bm.map(x => x.rev), gp = bm.map(x => x.gp), un = bm.map(x => x.u), mg = bm.map(x => x.margin * 100), wp = bm.map(x => x.wape * 100);
    const pk = rev.indexOf(Math.max.apply(null, rev)), lowR = rev.indexOf(Math.min.apply(null, rev));
    const mgMin = Math.min.apply(null, mg), mgMax = Math.max.apply(null, mg);
    const kpis = [
      this.kpi('Revenue', this.fm(t.rev), 'Peak in ' + C.M[pk] + ' · 2024 total', { sp: this.spark(rev, C.PRI) }),
      this.kpi('Gross profit', this.fm(t.gp), 'Tracks revenue all year', { sp: this.spark(gp, C.SEC) }),
      this.kpi('Gross margin', this.pct(t.margin), mgMin.toFixed(1) + '–' + mgMax.toFixed(1) + '% every month', { sp: this.spark(mgMax - mgMin < 1 ? mg.map(() => 1) : mg, C.GRN) }),
      this.kpi('Forecast error', this.pct(t.wape), 'WAPE · lower is better', { sp: this.spark(wp, C.AMB) }),
      this.kpi('Inventory value', this.fm(ia.val, ia.val >= 1e6 ? 2 : 1), this.num(ia.units) + ' units on hand')];
    // area chart
    const W = 574, H = 226, L = 46, R = 12, Tp = 30, B = 22, pw = W - L - R, ph = H - Tp - B, ns = this.nice(Math.max.apply(null, rev.concat([1])) * 1.05);
    const X = i => L + pw * i / 11, Y = v => Tp + ph * (1 - v / ns.top);
    const ax = v => v === 0 ? '$0' : v >= 1e6 ? '$' + (v / 1e6).toFixed(ns.step >= 1e6 ? 0 : 1) + 'M' : '$' + Math.round(v / 1e3) + 'K';
    const grid = []; for (let i = 0; i <= 5; i++) { const v = ns.top * i / 5; grid.push({ y: Y(v), ty: Y(v) + 4, label: ax(v) }); }
    const line = a => a.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ');
    const area = a => X(0).toFixed(1) + ',' + Y(0).toFixed(1) + ' ' + line(a) + ' ' + X(11).toFixed(1) + ',' + Y(0).toFixed(1);
    const ann = [[pk, 'Peak · '], [lowR, 'Low · ']].map(p => { const i = p[0], label = p[1] + C.M[i] + ' ' + this.fm(rev[i], rev[i] >= 1e6 ? 2 : 1), tw = label.length * 6.3 + 14;
      const cx = X(i), cy = Y(rev[i]), px = Math.min(Math.max(cx, L + tw / 2), W - R - tw / 2), up = cy - 29 > 2;
      return { cx: cx, cy: cy, rx: px - tw / 2, ry: up ? cy - 29 : cy + 10, rw: tw, tx: px, ty: up ? cy - 15 : cy + 24, label: label }; });
    const ac = { grid: grid, months: C.M.map((m, i) => ({ x: X(i), label: m })), revLine: line(rev), revArea: area(rev), gpLine: line(gp), gpArea: area(gp), ann: ann };
    // insights
    let lo = pk; for (let i = pk; i < 12; i++) if (un[i] < un[lo]) lo = i;
    const pu = un.indexOf(Math.max.apply(null, un)); lo = pu; for (let i = pu; i < 12; i++) if (un[i] < un[lo]) lo = i;
    const drop = this.div(un[lo], un[pu]) - 1, rec = this.div(un[11], un[lo]) - 1;
    const ins = [
      { big: this.sgn(drop, 0), color: C.PRI, text: lo === pu ? 'Units peaked in ' + C.M[pu] + ' and did not fall below that point.' :
          lo === 11 ? 'Units fell from ' + C.M[pu] + ' to ' + C.M[lo] + ' and had not recovered by year end.' :
          'Units fell from ' + C.M[pu] + ' to ' + C.M[lo] + ', then recovered ' + Math.round(rec * 100) + '% by December.' },
      { big: this.pct(t.margin), color: C.GRN, text: mgMax - mgMin < 1 ? 'Gross margin held steady all year, so the dip was volume, not price.' : 'Gross margin moved between ' + mgMin.toFixed(1) + '% and ' + mgMax.toFixed(1) + '% across the year.' },
      ia.cnt[0] ? { big: ia.cnt[0] + ' of ' + ia.n, color: C.RED, text: 'positions run out before a new order can arrive.' }
                : { big: '0 of ' + ia.n, color: C.GRN, text: 'positions are at risk of running out before resupply.' }];
    // donut + urgent
    const order = [0, 1, 2, 3];
    const urgent = I.filter(r => r[9] !== 3).sort((a, b) => a[8] - b[8]).slice(0, 3).map(r => { const g = this.gapStyle(r[8]);
      return { title: 'SKU_' + r[0] + ' · ' + D.W[r[1]], sub: r[6].toFixed(1) + ' days of stock vs ' + r[7] + '-day lead time', badge: (r[8] >= 0 ? '+' : '−') + Math.abs(r[8]).toFixed(1) + ' d', bfg: g.fg, bbg: g.bg }; });
    return { f: this.ddWrap(s, [this.dd(s, 'wh', 'Warehouse', this.whOpts()), this.dd(s, 'sup', 'Supplier', this.supOpts())]),
      kpis: kpis, ac: ac, ins: ins,
      donut: { arcs: this.donut(order.map(i => ({ v: ia.cnt[i], c: C.ACOL[i] })), 150), big: String(ia.review), small: 'of ' + ia.n + ' need action' },
      legend: order.map(i => ({ label: C.SHORT[i], color: C.ACOL[i], count: ia.cnt[i] })),
      urgent: urgent, noUrgent: urgent.length === 0 };
  }
}
class P_INVENTORY extends Base {
  renderVals() {
    const s = this.st(), C = this.C(), D = this.D();
    const I = this.inv(s, true, true), ia = this.invAgg(I);
    const kpis = [
      this.kpi('Positions to review', String(ia.review), this.pct(this.div(ia.review, ia.n)) + ' of ' + ia.n + ' positions', { prog: this.div(ia.review, ia.n) * 100 }),
      this.kpi('Replenishment review', String(ia.cnt[0]), 'Runs out before resupply', { dot: C.RED }),
      this.kpi('Monitor', String(ia.cnt[1]), '0–7 days of buffer', { dot: C.AMB }),
      this.kpi('Excess inventory', String(ia.cnt[2]), 'Over 35 days of supply', { dot: C.PRI }),
      this.kpi('Est. excess value', this.fm(ia.exVal), this.pct(this.div(ia.exVal, ia.val)) + ' of inventory value')];
    const edges = [0, 14, 21, 35, 50, 1e9], bands = [0, 0, 0, 0, 0];
    I.forEach(r => { for (let b = 0; b < 5; b++) if (r[6] >= edges[b] && r[6] < edges[b + 1]) bands[b]++; });
    const dos = this.columns(['<14 d', '14–21 d', '21–35 d', '35–50 d', '50+ d'], bands, [C.RED, C.SEC, C.SEC, C.PRI, C.PRI], 386, 140, v => String(v));
    const whs = s.wh === 'All' ? [0, 1, 2, 3, 4] : [D.W.indexOf(s.wh)];
    const vmax = [0, 1, 2].map(a => Math.max(1, Math.max.apply(null, whs.map(w => I.filter(r => r[1] === w && r[9] === a).length))));
    const hex = n => ('0' + Math.round(n).toString(16)).slice(-2).toUpperCase();
    const heat = whs.map(w => { const cells = [0, 1, 2].map(a => { const v = I.filter(r => r[1] === w && r[9] === a).length;
        return { v: v, bg: v ? C.ACOL[a] + hex(30 + 200 * v / vmax[a]) : 'transparent', fg: v ? C.INK : C.MUTED, fw: v ? 600 : 400 }; });
      return { wh: D.W[w], c0: cells[0], c1: cells[1], c2: cells[2], total: cells[0].v + cells[1].v + cells[2].v }; });
    const act = I.filter(r => r[9] !== 3).sort((a, b) => a[8] - b[8]);
    const rows = act.slice(0, 13).map(r => { const g = this.gapStyle(r[8]);
      return { sku: 'SKU_' + r[0], wh: D.W[r[1]], sup: D.S[r[2]], act: C.SHORT[r[9]], ac: C.ACOL[r[9]], abg: C.ACOL[r[9]] + '1F',
        dosW: (Math.min(r[6] / 50, 1) * 100).toFixed(1), dos: r[6].toFixed(1), lt: r[7], gap: (r[8] >= 0 ? '+' : '−') + Math.abs(r[8]).toFixed(1), gbg: g.bg, gfg: g.fg }; });
    return { f: this.ddWrap(s, [this.dd(s, 'wh', 'Warehouse', this.whOpts()), this.dd(s, 'sup', 'Supplier', this.supOpts()), this.dd(s, 'act', 'Action', ['All'].concat(C.ACT))]),
      kpis: kpis, dos: dos, heat: heat, rows: rows, empty: rows.length === 0,
      foot: rows.length ? 'Showing ' + rows.length + ' of ' + act.length + ', most urgent first.' + (act.length > rows.length ? ' Scroll for the rest.' : '') : 'No positions need a decision with these filters.' };
  }
}
class P_WAREHOUSES extends Base {
  renderVals() {
    const s = this.st(), C = this.C(), D = this.D();
    const S = this.sales(s, true, true), I = this.inv(s, true, false);
    let ws = [0, 1, 2, 3, 4].map(w => { const a = this.agg(S.filter(r => r[1] === w)), b = this.invAgg(I.filter(r => r[1] === w)); return { w: w, a: a, b: b }; });
    ws.sort((x, y) => y.a.rev - x.a.rev);
    let bm = 0; ws.forEach((x, i) => { if (x.a.margin > ws[bm].a.margin) bm = i; });
    const tiles = ws.map((x, i) => ({ wh: D.W[x.w], rev: this.mm(x.a.rev), margin: this.pct(x.a.margin), inv: this.kk(x.b.val), dos: x.b.dos.toFixed(1),
      r: x.b.cnt[0], m: x.b.cnt[1], e: x.b.cnt[2], hasTag: i === 0 || i === bm,
      tag: i === 0 ? (i === bm ? '#1 · best margin' : '#1 revenue') : 'Best margin', tfg: i === 0 ? C.PRI : C.GRN, tbg: i === 0 ? '#E3ECF2' : '#E1F0E8' }));
    const money = v => v === 0 ? '$0' : v >= 1e6 ? '$' + (Math.abs(v / 1e6 - Math.round(v / 1e6)) < 1e-9 ? Math.round(v / 1e6) : (v / 1e6).toFixed(1)) + 'M' : '$' + Math.round(v / 1e3) + 'K';
    const c1 = this.combo(ws.map(x => D.W[x.w]), ws.map(x => x.a.rev), ws.map(x => x.a.margin * 100), 476, 300, money, v => v.toFixed(1) + '%');
    const wi = ws.slice().sort((x, y) => y.b.val - x.b.val);
    const c2 = this.combo(wi.map(x => D.W[x.w]), wi.map(x => x.b.val), wi.map(x => x.b.dos), 476, 300, money, v => v.toFixed(1));
    return { f: this.ddWrap(s, [this.dd(s, 'period', 'Period', C.PERIODS.map(p => p[0])), this.dd(s, 'sup', 'Supplier', this.supOpts())]),
      period: s.period, tiles: tiles, c1: c1, c2: c2 };
  }
}
class P_SUPPLIERS extends Base {
  renderVals() {
    const s = this.st(), C = this.C(), D = this.D();
    const I = this.inv(s, false, false), S = this.sales(s, false, false), all = this.invAgg(I);
    let sp = D.S.map((name, j) => { const b = this.invAgg(I.filter(r => r[2] === j)), a = this.agg(S.filter(r => r[2] === j)); return { name: name, a: a, b: b }; }).filter(x => x.b.n > 0);
    sp.sort((x, y) => y.b.ltAvg - x.b.ltAvg);
    const lt = this.hbar(sp.map(x => ({ cat: x.name, v: x.b.ltAvg, label: x.b.ltAvg.toFixed(1) + ' d', fill: x.b.ltAvg > all.ltAvg ? C.PRI : C.SEC })), 300, 184, 52, all.ltAvg);
    const sc = this.scatter(sp.map(x => ({ x: x.b.ltAvg, y: x.b.dos, s: x.b.val, label: x.name })), 340, 184, all.ltAvg, all.dos);
    const st = this.stacked(sp.map(x => ({ cat: x.name, parts: [x.b.cnt[0], x.b.cnt[1], x.b.cnt[2]] })), 264, 184, 52);
    const rmax = Math.max.apply(null, sp.map(x => x.a.rev).concat([1]));
    const rows = sp.map(x => ({ sup: x.name, watch: x.b.ltAvg > all.ltAvg && x.b.dos < all.dos, pos: x.b.n, revW: (x.a.rev / rmax * 100).toFixed(1), rev: this.mm(x.a.rev),
      gp: this.mm(x.a.gp), inv: this.kk(x.b.val), lt: x.b.ltAvg.toFixed(1), dos: x.b.dos.toFixed(1), r: x.b.cnt[0], m: x.b.cnt[1], e: x.b.cnt[2] }));
    return { f: this.ddWrap(s, [this.dd(s, 'wh', 'Warehouse', this.whOpts())]),
      ltSub: 'Dashed line = average (' + all.ltAvg.toFixed(1) + ' days)', lt: lt, sc: sc, st: st, rows: rows };
  }
}
class P_FORECAST extends Base {
  renderVals() {
    const s = this.st(), C = this.C();
    const S = this.sales(s, true, false), ms = this.months(s), t = this.agg(S);
    const bm = ms.map(m => this.agg(S.filter(r => r[0] === m)));
    const P1 = this.agg(S.filter(r => r[3] === 1)), P0 = this.agg(S.filter(r => r[3] === 0));
    const bias = this.div(t.fc - t.u, t.u), uLift = this.div(this.div(P1.u, P1.n), this.div(P0.u, P0.n)) - 1, rLift = this.div(this.div(P1.rev, P1.n), this.div(P0.rev, P0.n)) - 1;
    const kpis = [
      this.kpi('Forecast error (WAPE)', this.pct(t.wape), 'Lower is better', { sp: this.spark(bm.map(x => x.wape), C.AMB) }),
      this.kpi('Forecast bias', this.sgn(bias), 'Forecast vs actual units', { sp: this.spark(bm.map(x => this.div(x.fc - x.u, x.u)), C.PRI) }),
      this.kpi('Promo lift', this.pct(uLift), 'Avg daily units, promo vs not', { dot: C.GRN }),
      this.kpi('WAPE on promo days', this.pct(P1.wape), this.num(P1.n) + ' promo rows', { dot: C.PRI }),
      this.kpi('WAPE on other days', this.pct(P0.wape), this.num(P0.n) + ' other rows', { dot: C.SEC })];
    const combo = this.combo(ms.map(m => C.M[m]), bm.map(x => x.u), bm.map(x => x.wape * 100), 574, 226, v => v === 0 ? '0' : Math.round(v / 1e3) + 'K', v => v.toFixed(1) + '%');
    const ae = bm.map(x => x.ae), wa = bm.map(x => x.wape), uu = bm.map(x => x.u);
    const wi = wa.indexOf(Math.max.apply(null, wa)), ui = uu.indexOf(Math.min.apply(null, uu)), avgAe = ae.reduce((a, b) => a + b, 0) / Math.max(1, ae.length);
    const ins = [
      { big: '~' + Math.round(avgAe / 1e3) + 'K units', color: C.PRI, text: 'Monthly forecast error stays between ' + (Math.min.apply(null, ae) / 1e3).toFixed(1) + 'K and ' + (Math.max.apply(null, ae) / 1e3).toFixed(1) + 'K units.' },
      { big: this.pct(wa[wi]), color: C.RED, text: 'Worst month is ' + C.M[ms[wi]] + (wi === ui ? ', when sales volume was lowest.' : '.') },
      { big: this.sgn(bias), color: Math.abs(bias) < 0.01 ? C.GRN : C.AMB, text: Math.abs(bias) < 0.01 ? 'Overall bias: the forecast is almost perfectly centred.' : bias > 0 ? 'Overall bias: the forecast runs high.' : 'Overall bias: the forecast runs low.' }];
    const pair = (title, a, b, fmt, badge, good) => { const mx = Math.max(a, b, 1e-9) * 1.1;
      return { title: title, badge: badge, bfg: good ? C.GRN : C.RED, bbg: good ? '#E1F0E8' : '#F8E3E0',
        av: fmt(a), aw: (a / mx * 100).toFixed(1), bv: fmt(b), bw: (b / mx * 100).toFixed(1) }; };
    const dW = P0.wape - P1.wape;
    const promo = [
      pair('Average daily units', this.div(P0.u, P0.n), this.div(P1.u, P1.n), v => v.toFixed(1), this.sgn(uLift), uLift >= 0),
      pair('Forecast error (WAPE)', P0.wape * 100, P1.wape * 100, v => v.toFixed(1) + '%', (Math.abs(dW) * 100).toFixed(1) + ' pts ' + (dW >= 0 ? 'better' : 'worse'), dW >= 0),
      pair('Average daily revenue', this.div(P0.rev, P0.n), this.div(P1.rev, P1.n), v => '$' + Math.round(v), this.sgn(rLift), rLift >= 0)];
    return { f: this.ddWrap(s, [this.dd(s, 'period', 'Period', C.PERIODS.map(p => p[0])), this.dd(s, 'wh', 'Warehouse', this.whOpts())]),
      period: s.period, kpis: kpis, combo: combo, ins: ins, promo: promo,
      note: 'Promotions cover ' + Math.round(this.div(P1.n, t.n) * 100) + '% of rows and ' + this.pct(this.div(P1.rev, t.rev)) + ' of revenue. Lift is descriptive: it does not control for SKU, warehouse or season.' };
  }
}
const PAGES = {'overview': { cls: P_OVERVIEW, title: 'Overview' }, 'inventory': { cls: P_INVENTORY, title: 'Inventory Risk' }, 'warehouses': { cls: P_WAREHOUSES, title: 'Warehouses' }, 'suppliers': { cls: P_SUPPLIERS, title: 'Suppliers' }, 'forecast': { cls: P_FORECAST, title: 'Forecast & Promotions' }};
const stage = document.getElementById('stage'), viewport = document.getElementById('viewport'), mounted = {};
let current = null;
function show() {
  const key = PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'overview';
  Object.keys(mounted).forEach(k => { mounted[k].el.style.display = k === key ? 'block' : 'none'; });
  if (!mounted[key]) {
    const el = document.createElement('div'); el.className = 'sp-page'; stage.appendChild(el);
    mounted[key] = { el: el, inst: SPRuntime.mount(el, document.getElementById('tpl-' + key).textContent, PAGES[key].cls) };
  }
  current = mounted[key];
  document.title = 'SupplyPulse · ' + PAGES[key].title;
}
function fit() {
  const s = Math.min(1, (document.documentElement.clientWidth - 32) / 1280);
  stage.style.transform = 'scale(' + s + ')'; viewport.style.width = (1280 * s) + 'px'; viewport.style.height = (720 * s) + 'px';
}
document.addEventListener('click', () => { if (current && current.inst.state.open) current.inst.setState({ open: null }); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && current && current.inst.state.open) current.inst.setState({ open: null }); });
window.addEventListener('hashchange', show); window.addEventListener('resize', fit);
show(); fit();
})();
