//@@OVERVIEW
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
//@@INVENTORY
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
//@@WAREHOUSES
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
//@@SUPPLIERS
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
//@@FORECAST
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
