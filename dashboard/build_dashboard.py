"""Build the SupplyPulse web dashboard (GitHub Pages) from the pipeline outputs.

Usage (from the repository root, after `python src/analysis.py`):
    python dashboard/build_dashboard.py

Reads data/processed/*.csv and writes the static site to docs/:
    docs/index.html          page shell, styles and the five page templates
    docs/assets/app.js       template runtime, chart engine and page logic (dashboard/src/*.js)
    docs/assets/data.js      compact data: sales by month/warehouse/supplier/promo + 250 inventory positions
"""
import json, sys, re
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "processed"; OUT = ROOT / "docs"; (OUT / "assets").mkdir(parents=True, exist_ok=True)
HERE = Path(__file__).resolve().parent / "src"
ENGINE = (HERE / "engine.js").read_text(encoding="utf-8")
RUNTIME = (HERE / "runtime.js").read_text(encoding="utf-8")
PAGEJS = {m.group(1): m.group(2) for m in re.finditer(r"//@@(\w+)\n(.*?)(?=//@@|\Z)", (HERE / "pages.js").read_text(encoding="utf-8"), re.S)}

e = pd.read_csv(DATA / "supply_chain_enriched.csv", parse_dates=["Date"])
inv = pd.read_csv(DATA / "inventory_health.csv")
W = [f"WH_{i}" for i in range(1, 6)]; SU = [f"SUP_{i}" for i in range(1, 11)]
ACT = ["Replenishment Review", "Monitor", "Excess Inventory Review", "No Immediate Action"]
e["m"] = e.Date.dt.month - 1
g = e.groupby(["m", "Warehouse_ID", "Supplier_ID", "Promotion_Flag"]).agg(n=("Units_Sold", "size"), u=("Units_Sold", "sum"), rev=("Revenue", "sum"),
                                                                       cogs=("COGS", "sum"), fc=("Demand_Forecast", "sum"), ae=("Absolute_Forecast_Error", "sum")).reset_index()
sales = [[int(r.m), W.index(r.Warehouse_ID), SU.index(r.Supplier_ID), int(r.Promotion_Flag), int(r.n), int(r.u), round(r.rev, 2), round(r.cogs, 2), round(r.fc, 2), round(r.ae, 2)]
         for r in g.itertuples()]
invd = [[int(r.SKU_ID.split("_")[1]), W.index(r.Warehouse_ID), SU.index(r.Supplier_ID), int(r.Inventory_Level), round(r.Inventory_Value, 2),
         round(r.Avg_Daily_Demand_30D, 4), round(r.Days_of_Supply, 4), int(r.Supplier_Lead_Time_Days), round(r.Lead_Time_Coverage_Gap, 4),
         ACT.index(r.Recommended_Action), round(r.Unit_Cost, 2), 1 if r.Reorder_Status == "Reorder Triggered" else 0] for r in inv.itertuples()]
DJSON = json.dumps({"W": W, "S": SU, "sales": sales, "inv": invd}, separators=(",", ":"))

NAVY, NAVY2, NAVY3 = "#17212E", "#223044", "#33445A"
INK, GREY, MUTED, LINE, GRID, BG = "#111827", "#5B6472", "#6B7280", "#E5E7EB", "#EEF0F3", "#F3F4F6"
PRI, SEC, AMB, RED, GRN = "#2E5E7E", "#8DB3C9", "#D19A3E", "#C0564A", "#3F8A64"
SHADOW = "box-shadow: 0 1px 2px rgba(16, 24, 40, 0.05), 0 1px 3px rgba(16, 24, 40, 0.04)"

ICONS = {
    "overview": '<rect x="2" y="2" width="5" height="5" rx="1"></rect><rect x="9" y="2" width="5" height="5" rx="1"></rect><rect x="2" y="9" width="5" height="5" rx="1"></rect><rect x="9" y="9" width="5" height="5" rx="1"></rect>',
    "inventory": '<path d="M8 2L14.5 13.5H1.5Z"></path><path d="M8 6.5V9.5"></path><circle cx="8" cy="11.5" r="0.4"></circle>',
    "warehouses": '<path d="M1.5 6.5L8 2.5L14.5 6.5V14H1.5Z"></path><path d="M5 14V9.5H11V14"></path>',
    "suppliers": '<path d="M1.5 4H10V11.5H1.5Z"></path><path d="M10 6.5H13L14.5 9V11.5H10"></path><circle cx="4.5" cy="12.5" r="1.3"></circle><circle cx="12" cy="12.5" r="1.3"></circle>',
    "forecast": '<path d="M1.5 12.5L5.5 8.5L8.5 10.5L14.5 4"></path><path d="M10.5 4H14.5V8"></path>',
}
ROUTE = {"overview": "overview", "inventory": "inventory", "warehouses": "warehouses", "suppliers": "suppliers", "forecast": "forecast"}
PAGES = [("overview", "Overview"), ("inventory", "Inventory Risk"), ("warehouses", "Warehouses"),
         ("suppliers", "Suppliers"), ("forecast", "Forecast &amp; Promos")]

def icon(f, color):
    return f'<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="{color}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round">{ICONS[f]}</svg>'

def sidebar(active):
    nav = []
    for f, name in PAGES:
        on = f == active
        st = f"background: {NAVY3}; color: #FFFFFF; font-weight: 600" if on else "background: transparent; color: #B4BFCC"
        cur = ' aria-current="page"' if on else ""
        nav.append(f'<a href="#{ROUTE[f]}"{cur} style="{st}; display: flex; align-items: center; gap: 10px; height: 36px; padding: 0 12px; border-radius: 8px; text-decoration: none; font-size: 13px">{icon(f, "#FFFFFF" if on else "#8E9BAA")}{name}</a>')
    dd = f"""<div style="display: flex; flex-direction: column; gap: 14px">
<sc-for list="{{{{f.dds}}}}" as="d" hint-placeholder-count="2">
<div style="position: relative; display: flex; flex-direction: column; gap: 6px">
<div style="font-size: 11px; color: #9AA7B6; letter-spacing: 0.04em; text-transform: uppercase">{{{{d.label}}}}</div>
<button type="button" class="ddb" onClick="{{{{d.toggle}}}}" aria-haspopup="listbox" aria-expanded="{{{{d.open}}}}" style="display: flex; align-items: center; justify-content: space-between; height: 32px; padding: 0 10px; background: {NAVY2}; border: 1px solid {NAVY3}; border-radius: 8px; font: inherit; font-size: 12px; color: #E8ECF1; cursor: pointer">{{{{d.value}}}}<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5L5 6.5L8 3.5" fill="none" stroke="#9AA7B6" stroke-width="1.4"></path></svg></button>
<sc-if value="{{{{d.open}}}}" hint-placeholder-val="{{{{ false }}}}">
<div role="listbox" aria-label="{{{{d.label}}}}" style="position: absolute; top: 58px; left: 0; right: 0; z-index: 20; background: {NAVY2}; border: 1px solid {NAVY3}; border-radius: 8px; padding: 4px; max-height: 232px; overflow-y: auto; box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35); display: flex; flex-direction: column; gap: 2px">
<sc-for list="{{{{d.options}}}}" as="o" hint-placeholder-count="4"><button type="button" role="option" class="opt" onClick="{{{{o.pick}}}}" style="flex-shrink: 0; text-align: left; height: 30px; padding: 0 10px; border: none; border-radius: 6px; font: inherit; font-size: 12px; color: #E8ECF1; cursor: pointer; background: {{{{o.bg}}}}; font-weight: {{{{o.fw}}}}">{{{{o.label}}}}</button></sc-for>
</div>
</sc-if>
</div>
</sc-for>
<sc-if value="{{{{f.anyActive}}}}" hint-placeholder-val="{{{{ false }}}}"><button type="button" onClick="{{{{f.clear}}}}" style="align-self: flex-start; background: transparent; border: none; padding: 2px 0; font: inherit; font-size: 12px; color: {SEC}; cursor: pointer; text-decoration: underline">Clear filters</button></sc-if>
</div>"""
    return (f'<aside style="width: 200px; flex-shrink: 0; background: {NAVY}; box-sizing: border-box; padding: 22px 14px 18px; display: flex; flex-direction: column; gap: 24px">'
            f'<div style="display: flex; align-items: center; gap: 10px; padding: 0 6px">'
            f'<div style="width: 30px; height: 30px; border-radius: 8px; background: {PRI}; display: flex; align-items: center; justify-content: center">'
            f'<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 9.5H5L7 4.5L10.5 13.5L12.5 9.5H16.5"></path></svg></div>'
            f'<div style="display: flex; flex-direction: column"><div style="font-size: 15px; font-weight: 600; color: #FFFFFF; line-height: 18px">SupplyPulse</div>'
            f'<div style="font-size: 10.5px; color: #9AA7B6">Supply chain analytics</div></div></div>'
            f'<nav aria-label="Report pages" style="display: flex; flex-direction: column; gap: 4px">{"".join(nav)}</nav>'
            f'<div style="height: 1px; background: {NAVY3}"></div>{dd}'
            f'<div style="flex: 1 1 auto"></div>'
            f'<div style="font-size: 10.5px; line-height: 15px; color: #8E9BAA; padding: 0 6px">50 SKUs · 5 warehouses · 10 suppliers<br>Filters apply to this page · <a href="https://github.com/sahilwalawalkar/SupplyPulse" style="color: #B4BFCC">Source</a></div></aside>')

def card(title, body, style="", sub=""):
    sb = f'<div style="font-size: 11px; color: {MUTED}">{sub}</div>' if sub else ""
    return (f'<div style="background: #FFFFFF; border: 1px solid {LINE}; border-radius: 12px; padding: 14px 16px; box-sizing: border-box; {SHADOW}; '
            f'display: flex; flex-direction: column; gap: 10px; min-width: 0; {style}">'
            f'<div style="display: flex; flex-direction: column; gap: 2px"><div style="font-size: 13px; font-weight: 600; color: {INK}">{title}</div>{sb}</div>{body}</div>')

KPIS = f"""<div style="display: flex; gap: 16px; height: 104px; flex-shrink: 0">
<sc-for list="{{{{kpis}}}}" as="k" hint-placeholder-count="5">
<div style="flex: 1 1 0; min-width: 0; background: #FFFFFF; border: 1px solid {LINE}; border-radius: 12px; {SHADOW}; padding: 12px 16px; box-sizing: border-box; display: flex; flex-direction: column; gap: 4px">
<div style="display: flex; align-items: center; gap: 6px; font-size: 11.5px; color: {MUTED}"><sc-if value="{{{{k.hasDot}}}}" hint-placeholder-val="{{{{ false }}}}"><span style="width: 8px; height: 8px; border-radius: 4px; display: inline-block; background: {{{{k.dot}}}}"></span></sc-if>{{{{k.label}}}}</div>
<div style="display: flex; align-items: flex-end; justify-content: space-between; gap: 8px">
<div style="font-size: 25px; font-weight: 600; color: {INK}; line-height: 32px; white-space: nowrap">{{{{k.value}}}}</div>
<sc-if value="{{{{k.sp.show}}}}" hint-placeholder-val="{{{{ false }}}}"><svg width="64" height="28" viewBox="0 0 64 28" aria-hidden="true" style="display: block"><polygon points="{{{{k.sp.area}}}}" fill="{{{{k.sp.color}}}}" fill-opacity="0.10"></polygon><polyline points="{{{{k.sp.line}}}}" fill="none" stroke="{{{{k.sp.color}}}}" stroke-width="1.6"></polyline><circle cx="{{{{k.sp.cx}}}}" cy="{{{{k.sp.cy}}}}" r="2.2" fill="{{{{k.sp.color}}}}"></circle></svg></sc-if>
<sc-if value="{{{{k.hasProg}}}}" hint-placeholder-val="{{{{ false }}}}"><div style="width: 64px; height: 6px; border-radius: 3px; background: {GRID}; margin-bottom: 10px; overflow: hidden"><div style="height: 6px; background: {PRI}; width: {{{{k.prog}}}}%"></div></div></sc-if>
</div>
<div style="font-size: 11px; color: {MUTED}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{{{k.caption}}}}</div>
</div>
</sc-for>
</div>"""

INSIGHTS = f"""<div style="display: flex; gap: 12px; height: 116px">
<sc-for list="{{{{ins}}}}" as="i" hint-placeholder-count="3">
<div style="flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 6px; padding: 12px 14px; border-radius: 10px; background: #F8FAFC; border: 1px solid {GRID}">
<div style="font-size: 20px; font-weight: 600; line-height: 24px; color: {{{{i.color}}}}">{{{{i.big}}}}</div>
<div style="font-size: 12px; line-height: 17px; color: #374151">{{{{i.text}}}}</div>
</div>
</sc-for>
</div>"""

def T(x, y, s, size=11, fill=MUTED, anchor="start", weight=400, extra=""):
    return f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill}" text-anchor="{anchor}" font-weight="{weight}"{extra}>{s}</text>'

def legend(items, x=0, y=10):
    b = []; lx = x
    for name, c in items:
        b.append(f'<rect x="{lx:.0f}" y="{y-7}" width="9" height="9" rx="2" fill="{c}"></rect>'); b.append(T(f"{lx+13:.0f}", y + 1, name)); lx += 13 + len(name) * 6.1 + 16
    return "".join(b)

def combo_t(key, w, h, names, bar_c, line_c, label):
    L, R = 46, 44
    return (f'<svg width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="{label}" style="display: block; font-family: inherit">'
            + legend([(names[0], bar_c), (names[1], line_c)], L, 10)
            + f'<sc-for list="{{{{{key}.grid}}}}" as="g" hint-placeholder-count="6"><line x1="{L}" x2="{w-R}" y1="{{{{g.y}}}}" y2="{{{{g.y}}}}" stroke="{GRID}"></line>'
            + T(L - 8, "{{g.ty}}", "{{g.lb}}", anchor="end") + T(w - R + 8, "{{g.ty}}", "{{g.rb}}") + "</sc-for>"
            + f'<sc-for list="{{{{{key}.bars}}}}" as="b" hint-placeholder-count="5"><rect x="{{{{b.x}}}}" y="{{{{b.y}}}}" width="{{{{b.w}}}}" height="{{{{b.h}}}}" rx="4" fill="{bar_c}"></rect>'
            + T("{{b.cx}}", "{{b.cy}}", "{{b.cat}}", size=10.5, anchor="middle") + "</sc-for>"
            + f'<polyline points="{{{{{key}.line}}}}" fill="none" stroke="{line_c}" stroke-width="2.2"></polyline>'
            + f'<sc-for list="{{{{{key}.dots}}}}" as="d" hint-placeholder-count="5"><circle cx="{{{{d.x}}}}" cy="{{{{d.y}}}}" r="3.5" fill="#FFFFFF" stroke="{line_c}" stroke-width="2"></circle>'
            + T("{{d.x}}", "{{d.ly}}", "{{d.label}}", size=10, fill=INK, anchor="middle", weight=600, extra=' stroke="#FFFFFF" stroke-width="3" paint-order="stroke"') + "</sc-for></svg>")

STYLE = f"""a{{{{color:{PRI}}}}}a:hover{{{{color:{INK}}}}}
.opt:hover{{{{outline:1px solid #4A5D75}}}}
.ddb:hover{{{{border-color:#4A5D75}}}}
.ddb:focus-visible,.opt:focus-visible,nav a:focus-visible{{{{outline:2px solid {SEC};outline-offset:1px}}}}
.t{{{{width:100%;border-collapse:separate;border-spacing:0;overflow:clip;font-size:11.5px;color:{INK}}}}}
.t th{{{{text-align:left;font-weight:600;color:{MUTED};font-size:11px;padding:7px 10px;border-bottom:1px solid {LINE};background:#F9FAFB}}}}
.t td{{{{padding:4px 10px;border-bottom:1px solid {GRID}}}}}
.t tbody tr:last-child td{{{{border-bottom:none}}}}"""

def page(fname, title, subtitle, body, chip1="FY 2024"):
    ch = "".join(f'<span style="display: inline-flex; align-items: center; height: 28px; padding: 0 12px; border-radius: 14px; background: #FFFFFF; border: 1px solid {LINE}; font-size: 12px; color: #374151">{t}</span>'
                 for t in [chip1, "Snapshot · 30 Dec 2024"])
    return f"""<div style="width: 1280px; height: 720px; display: flex; background: {BG}; font-family: 'Segoe UI', Inter, system-ui, sans-serif; color: {INK}; overflow: hidden">
{sidebar(fname)}
<main style="flex: 1 1 auto; min-width: 0; box-sizing: border-box; padding: 22px 24px 24px; display: flex; flex-direction: column; gap: 16px">
<div style="display: flex; align-items: center; justify-content: space-between; height: 46px; flex-shrink: 0">
<div style="display: flex; flex-direction: column; gap: 2px"><h1 style="margin: 0; font-size: 22px; font-weight: 600; line-height: 28px; color: {INK}">{title}</h1>
<div style="font-size: 12.5px; color: {GREY}">{subtitle}</div></div>
<div style="display: flex; gap: 8px">{ch}</div>
</div>
{body}
</main>
</div>"""

def row(items, h, gap=16): return f'<div style="display: flex; gap: {gap}px; height: {h}px; flex-shrink: 0">{"".join(items)}</div>'
def col(items, w, gap=16): return f'<div style="display: flex; flex-direction: column; gap: {gap}px; width: {w}px; flex-shrink: 0">{"".join(items)}</div>'

pages = {}
ACOL = [RED, AMB, PRI, "#D7DDE4"]

# ---------- Overview ----------
area = (f'<svg width="574" height="226" viewBox="0 0 574 226" role="img" aria-label="Revenue and gross profit by month" style="display: block; font-family: inherit">'
        + legend([("Revenue", PRI), ("Gross profit", SEC)], 46, 10)
        + f'<sc-for list="{{{{ac.grid}}}}" as="g" hint-placeholder-count="6"><line x1="46" x2="562" y1="{{{{g.y}}}}" y2="{{{{g.y}}}}" stroke="{GRID}"></line>' + T(38, "{{g.ty}}", "{{g.label}}", anchor="end") + "</sc-for>"
        + '<sc-for list="{{ac.months}}" as="m" hint-placeholder-count="12">' + T("{{m.x}}", 221, "{{m.label}}", anchor="middle") + "</sc-for>"
        + f'<polygon points="{{{{ac.revArea}}}}" fill="{PRI}" fill-opacity="0.12"></polygon><polyline points="{{{{ac.revLine}}}}" fill="none" stroke="{PRI}" stroke-width="2.2"></polyline>'
        + f'<polygon points="{{{{ac.gpArea}}}}" fill="{SEC}" fill-opacity="0.18"></polygon><polyline points="{{{{ac.gpLine}}}}" fill="none" stroke="{SEC}" stroke-width="2.2"></polyline>'
        + f'<sc-for list="{{{{ac.ann}}}}" as="a" hint-placeholder-count="2"><circle cx="{{{{a.cx}}}}" cy="{{{{a.cy}}}}" r="4.5" fill="#FFFFFF" stroke="{PRI}" stroke-width="2"></circle>'
        + f'<rect x="{{{{a.rx}}}}" y="{{{{a.ry}}}}" width="{{{{a.rw}}}}" height="20" rx="10" fill="{NAVY}"></rect>' + T("{{a.tx}}", "{{a.ty}}", "{{a.label}}", fill="#FFFFFF", anchor="middle", weight=600) + "</sc-for></svg>")
donut = (f'<div style="display: flex; align-items: center; gap: 20px"><svg width="150" height="150" viewBox="0 0 150 150" role="img" aria-label="Positions by recommended action" style="display: block; font-family: inherit">'
         f'<circle cx="75" cy="75" r="65" fill="none" stroke="{GRID}" stroke-width="18"></circle>'
         '<sc-for list="{{donut.arcs}}" as="a" hint-placeholder-count="4"><path d="{{a.d}}" fill="none" stroke="{{a.c}}" stroke-width="18"></path></sc-for>'
         + T(75, 79, "{{donut.big}}", size=26, fill=INK, anchor="middle", weight=600) + T(75, 97, "{{donut.small}}", anchor="middle") + "</svg>"
         f'<div style="display: flex; flex-direction: column; gap: 10px; flex: 1 1 auto"><sc-for list="{{{{legend}}}}" as="l" hint-placeholder-count="4">'
         f'<div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 12px"><span style="display: inline-flex; align-items: center; gap: 8px; color: #374151">'
         '<span style="width: 9px; height: 9px; border-radius: 2px; display: inline-block; background: {{l.color}}"></span>{{l.label}}</span><span style="font-weight: 600">{{l.count}}</span></div></sc-for></div></div>')
urgent = (f'<div style="display: flex; flex-direction: column"><sc-for list="{{{{urgent}}}}" as="u" hint-placeholder-count="3">'
          f'<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 0; border-top: 1px solid {GRID}">'
          f'<div style="display: flex; flex-direction: column; gap: 1px"><span style="font-size: 12.5px; font-weight: 600">{{{{u.title}}}}</span><span style="font-size: 11px; color: {MUTED}">{{{{u.sub}}}}</span></div>'
          '<span style="display: inline-flex; align-items: center; height: 20px; padding: 0 8px; border-radius: 10px; font-size: 11px; font-weight: 600; color: {{u.bfg}}; background: {{u.bbg}}">{{u.badge}}</span></div></sc-for>'
          f'<sc-if value="{{{{noUrgent}}}}" hint-placeholder-val="{{{{ false }}}}"><div style="font-size: 12px; color: {MUTED}; padding: 7px 0">No positions need a decision with these filters.</div></sc-if></div>')
p1 = KPIS + row([col([card("Revenue and gross profit by month", area, "height: 304px"), card("What stands out", INSIGHTS, "height: 172px")], 606),
                 col([card("Inventory positions by action", donut, "height: 236px", "One position = one SKU at one warehouse"),
                      card("Most urgent", urgent, "height: 240px", "Smallest gap between stock cover and lead time")], 410)], 492)
pages["overview"] = page("overview", "Overview", "How 2024 went, and how much stock needs a decision", p1)

# ---------- Inventory ----------
dos = (f'<svg width="386" height="140" viewBox="0 0 386 140" role="img" aria-label="Positions by days of supply" style="display: block; font-family: inherit">'
       f'<line x1="8" x2="{{{{dos.x2}}}}" y1="{{{{dos.baseY}}}}" y2="{{{{dos.baseY}}}}" stroke="{LINE}"></line>'
       '<sc-for list="{{dos.bars}}" as="b" hint-placeholder-count="5"><rect x="{{b.x}}" y="{{b.y}}" width="{{b.w}}" height="{{b.h}}" rx="4" fill="{{b.fill}}"></rect>'
       + T("{{b.cx}}", "{{b.ly}}", "{{b.label}}", fill=INK, anchor="middle", weight=600) + T("{{b.cx}}", "{{b.cy}}", "{{b.cat}}", size=10.5, anchor="middle") + "</sc-for></svg>")
def hcell(k): return f'<td style="text-align: center; background: {{{{h.{k}.bg}}}}; color: {{{{h.{k}.fg}}}}; font-weight: {{{{h.{k}.fw}}}}">{{{{h.{k}.v}}}}</td>'
heat = ('<table class="t"><thead><tr><th scope="col" style="width: 28%">Warehouse</th><th scope="col" style="width: 18%; text-align: center">Replenish</th>'
        '<th scope="col" style="width: 18%; text-align: center">Monitor</th><th scope="col" style="width: 18%; text-align: center">Excess</th><th scope="col" style="width: 18%; text-align: center">Total</th></tr></thead>'
        '<tbody><sc-for list="{{heat}}" as="h" hint-placeholder-count="5"><tr><td style="font-weight: 600">{{h.wh}}</td>' + hcell("c0") + hcell("c1") + hcell("c2")
        + '<td style="text-align: center; font-weight: 600">{{h.total}}</td></tr></sc-for></tbody></table>')
tbl = ('<table class="t"><thead><tr><th scope="col" style="width: 12%">SKU</th><th scope="col" style="width: 13%">Warehouse</th><th scope="col" style="width: 12%">Supplier</th>'
       '<th scope="col" style="width: 19%">Action</th><th scope="col" style="width: 22%; text-align: right">Days of supply</th><th scope="col" style="width: 10%; text-align: right">Lead time</th>'
       '<th scope="col" style="width: 12%; text-align: right">Gap (d)</th></tr></thead><tbody><sc-for list="{{rows}}" as="r" hint-placeholder-count="13"><tr>'
       '<td style="font-weight: 600">{{r.sku}}</td><td>{{r.wh}}</td><td>{{r.sup}}</td>'
       '<td><span style="display: inline-flex; align-items: center; gap: 6px; height: 20px; padding: 0 8px; border-radius: 10px; font-size: 11px; font-weight: 600; background: {{r.abg}}">'
       '<span style="width: 7px; height: 7px; border-radius: 4px; display: inline-block; background: {{r.ac}}"></span>{{r.act}}</span></td>'
       f'<td style="text-align: right"><span style="display: inline-flex; align-items: center; justify-content: flex-end; gap: 8px; width: 100%"><span style="width: 70px; height: 8px; border-radius: 4px; background: {GRID}; overflow: hidden; display: inline-flex">'
       f'<span style="height: 8px; display: inline-block; background: {SEC}; width: {{{{r.dosW}}}}%"></span></span><span style="width: 34px; text-align: right">{{{{r.dos}}}}</span></span></td>'
       '<td style="text-align: right">{{r.lt}}</td><td style="text-align: right"><span style="display: inline-block; min-width: 42px; padding: 1px 6px; border-radius: 6px; font-weight: 600; text-align: right; '
       'background: {{r.gbg}}; color: {{r.gfg}}">{{r.gap}}</span></td></tr></sc-for></tbody></table>'
       f'<div style="font-size: 11px; color: {MUTED}">{{{{foot}}}}</div>')
p2 = KPIS + row([col([card("Days of supply across positions", dos, "height: 238px", "Red = under 14 days · blue = 35+ days"),
                      card("Action heatmap by warehouse", heat, "height: 238px")], 418),
                 card("Positions to review", tbl, "flex: 1 1 0", "Gap = days of stock left after the supplier's lead time")], 492)
pages["inventory"] = page("inventory", "Inventory Risk", "Which SKU, at which warehouse, needs a decision now", p2)

# ---------- Warehouses ----------
def stat(lab, hole): return f'<div style="display: flex; justify-content: space-between; font-size: 11.5px"><span style="color: {MUTED}">{lab}</span><span style="font-weight: 600">{{{{t.{hole}}}}}</span></div>'
tiles = (f'<div style="display: flex; gap: 14px; height: 190px; flex-shrink: 0"><sc-for list="{{{{tiles}}}}" as="t" hint-placeholder-count="5">'
         f'<div style="flex: 1 1 0; min-width: 0; background: #FFFFFF; border: 1px solid {LINE}; border-radius: 12px; {SHADOW}; padding: 12px 14px; box-sizing: border-box; display: flex; flex-direction: column; gap: 6px">'
         '<div style="display: flex; align-items: center; justify-content: space-between; height: 20px"><span style="font-size: 13px; font-weight: 600">{{t.wh}}</span>'
         '<sc-if value="{{t.hasTag}}" hint-placeholder-val="{{ false }}"><span style="display: inline-flex; align-items: center; height: 20px; padding: 0 8px; border-radius: 10px; font-size: 11px; font-weight: 600; color: {{t.tfg}}; background: {{t.tbg}}">{{t.tag}}</span></sc-if></div>'
         '<div style="font-size: 22px; font-weight: 600; line-height: 28px">{{t.rev}}</div>'
         + stat("Gross margin", "margin") + stat("Inventory value", "inv") + stat("Days of supply", "dos")
         + f'<div style="height: 1px; background: {GRID}"></div><div style="display: flex; justify-content: space-between; align-items: center"><span style="font-size: 11px; color: {MUTED}">Actions</span><div style="display: flex; gap: 6px">'
         + "".join(f'<span style="display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: #374151"><span style="width: 7px; height: 7px; border-radius: 4px; background: {c}; display: inline-block"></span>{{{{t.{k}}}}}</span>'
                   for k, c in [("r", RED), ("m", AMB), ("e", PRI)]) + "</div></div></div></sc-for></div>")
p3 = tiles + row([card("Revenue and gross margin", combo_t("c1", 476, 300, ["Revenue", "Gross margin %"], SEC, PRI, "Revenue and gross margin by warehouse"), "flex: 1 1 0", "Bars = revenue · line = gross margin %"),
                  card("Inventory value and days of supply", combo_t("c2", 476, 300, ["Inventory value", "Days of supply"], SEC, AMB, "Inventory value and days of supply by warehouse"), "flex: 1 1 0", "Bars = inventory value · line = days of supply")], 406)
pages["warehouses"] = page("warehouses", "Warehouses", "Which locations earn the most, and where the stock sits", p3, chip1="{{period}}")

# ---------- Suppliers ----------
lt = (f'<svg width="300" height="184" viewBox="0 0 300 184" role="img" aria-label="Average lead time by supplier" style="display: block; font-family: inherit">'
      '<sc-for list="{{lt.rows}}" as="r" hint-placeholder-count="10">' + T(44, "{{r.ly}}", "{{r.cat}}", fill=INK, anchor="end")
      + '<rect x="52" y="{{r.by}}" width="{{r.bw}}" height="{{r.bh}}" rx="3" fill="{{r.fill}}"></rect>' + T(298, "{{r.ly}}", "{{r.val}}", fill=INK, anchor="end") + "</sc-for>"
      f'<line x1="{{{{lt.refX}}}}" x2="{{{{lt.refX}}}}" y1="0" y2="184" stroke="{NAVY}" stroke-width="1.2" stroke-dasharray="3 3"></line></svg>')
sc = (f'<svg width="340" height="184" viewBox="0 0 340 184" role="img" aria-label="Lead time vs days of supply" style="display: block; font-family: inherit">'
      f'<rect x="{{{{sc.q.x}}}}" y="{{{{sc.q.y}}}}" width="{{{{sc.q.w}}}}" height="{{{{sc.q.h}}}}" fill="{RED}" fill-opacity="0.06"></rect>'
      + ""
      + f'<sc-for list="{{{{sc.yt}}}}" as="y" hint-placeholder-count="4"><line x1="40" x2="326" y1="{{{{y.y}}}}" y2="{{{{y.y}}}}" stroke="{GRID}"></line>' + T(34, "{{y.ty}}", "{{y.label}}", anchor="end") + "</sc-for>"
      + '<sc-for list="{{sc.xt}}" as="x" hint-placeholder-count="4">' + T("{{x.x}}", "{{x.y}}", "{{x.label}}", anchor="middle") + "</sc-for>"
      + f'<line x1="{{{{sc.vx}}}}" x2="{{{{sc.vx}}}}" y1="10" y2="150" stroke="{NAVY}" stroke-dasharray="3 3"></line><line x1="40" x2="326" y1="{{{{sc.hy}}}}" y2="{{{{sc.hy}}}}" stroke="{NAVY}" stroke-dasharray="3 3"></line>'
      + T(183, 181, "Avg lead time (days)", size=10.5, anchor="middle")
      + f'<text x="11" y="80" font-size="10.5" fill="{MUTED}" text-anchor="middle" transform="rotate(-90 11 80)">Days of supply</text>'
      + '<sc-for list="{{sc.pts}}" as="p" hint-placeholder-count="10"><circle cx="{{p.cx}}" cy="{{p.cy}}" r="{{p.r}}" fill="{{p.fill}}" fill-opacity="0.22" stroke="{{p.fill}}" stroke-width="1.3"></circle>'
      + f'<text x="{{{{p.lx}}}}" y="{{{{p.ly}}}}" font-size="10" fill="{INK}" text-anchor="{{{{p.anchor}}}}" font-weight="{{{{p.fw}}}}">{{{{p.label}}}}</text></sc-for></svg>')
stk = (f'<svg width="264" height="184" viewBox="0 0 264 184" role="img" aria-label="Actions by supplier" style="display: block; font-family: inherit">'
       + legend([("Replenish", RED), ("Monitor", AMB), ("Excess", PRI)], 52, 10)
       + '<sc-for list="{{st}}" as="r" hint-placeholder-count="10">' + T(44, "{{r.ly}}", "{{r.cat}}", fill=INK, anchor="end")
       + '<sc-for list="{{r.segs}}" as="g" hint-placeholder-count="2"><rect x="{{g.x}}" y="{{g.y}}" width="{{g.w}}" height="{{g.h}}" fill="{{g.fill}}" stroke="#FFFFFF" stroke-width="1"></rect></sc-for>'
       + T("{{r.tx}}", "{{r.ly}}", "{{r.total}}", fill=INK) + "</sc-for></svg>")
stb = ('<table class="t"><thead><tr>' + "".join(f'<th scope="col" style="width: {w}%; text-align: {a}">{h}</th>' for h, w, a in
       [("Supplier", 14, "left"), ("Positions", 8, "right"), ("Revenue", 18, "right"), ("Gross profit", 10, "right"), ("Inventory", 9, "right"), ("Lead time (d)", 10, "right"),
        ("Days of supply", 10, "right"), ("Replenish", 7, "right"), ("Monitor", 7, "right"), ("Excess", 7, "right")])
       + '</tr></thead><tbody><sc-for list="{{rows}}" as="r" hint-placeholder-count="10"><tr><td style="font-weight: 600">{{r.sup}} '
       f'<sc-if value="{{{{r.watch}}}}" hint-placeholder-val="{{{{ false }}}}"><span style="display: inline-flex; align-items: center; height: 18px; padding: 0 7px; border-radius: 9px; background: #F8E3E0; color: {RED}; font-size: 10.5px; font-weight: 600">Watch</span></sc-if></td>'
       '<td style="text-align: right">{{r.pos}}</td>'
       f'<td style="text-align: right"><span style="display: inline-flex; align-items: center; justify-content: flex-end; gap: 8px; width: 100%"><span style="width: 80px; height: 8px; border-radius: 4px; background: {GRID}; overflow: hidden; display: inline-flex">'
       f'<span style="height: 8px; display: inline-block; background: {SEC}; width: {{{{r.revW}}}}%"></span></span><span style="width: 46px; text-align: right">{{{{r.rev}}}}</span></span></td>'
       + "".join(f'<td style="text-align: right">{{{{r.{k}}}}}</td>' for k in ["gp", "inv", "lt", "dos", "r", "m", "e"]) + "</tr></sc-for></tbody></table>")
p4 = row([card("Average lead time", lt, "width: 332px; flex-shrink: 0", "{{ltSub}}"), card("Lead time vs days of supply", sc, "flex: 1 1 0", "Bubble = inventory value · red zone = long wait, thin cover"),
          card("Actions by supplier", stk, "width: 296px; flex-shrink: 0", "Positions needing a decision")], 256) + \
     row([card("Supplier scorecard", stb, "flex: 1 1 0", "Watch = longer lead time than average and thinner stock cover than average")], 340)
pages["suppliers"] = page("suppliers", "Suppliers", "Do long lead times line up with thin stock cover?", p4)

# ---------- Forecast ----------
promo = (f'<sc-for list="{{{{promo}}}}" as="p" hint-placeholder-count="3"><div style="display: flex; flex-direction: column; gap: 10px; padding: 12px 14px; border-radius: 10px; background: #F8FAFC; border: 1px solid {GRID}">'
         '<div style="display: flex; justify-content: space-between; align-items: center"><span style="font-size: 12.5px; font-weight: 600">{{p.title}}</span>'
         '<span style="display: inline-flex; align-items: center; height: 20px; padding: 0 8px; border-radius: 10px; font-size: 11px; font-weight: 600; color: {{p.bfg}}; background: {{p.bbg}}">{{p.badge}}</span></div>'
         + "".join(f'<div style="display: flex; flex-direction: column; gap: 4px"><div style="display: flex; justify-content: space-between; font-size: 12px"><span style="color: #374151">{lab}</span>'
                   f'<span style="font-weight: 600">{{{{p.{k}v}}}}</span></div><div style="height: 10px; border-radius: 5px; background: {GRID}; overflow: hidden"><div style="height: 10px; background: {c}; width: {{{{p.{k}w}}}}%"></div></div></div>'
                   for lab, k, c in [("No promotion", "a", SEC), ("Promotion", "b", PRI)]) + "</div></sc-for>"
         f'<div style="font-size: 11px; line-height: 16px; color: {MUTED}">{{{{note}}}}</div>')
p5 = KPIS + row([col([card("Units sold vs forecast error", combo_t("combo", 574, 226, ["Units sold", "Forecast error (WAPE)"], SEC, RED, "Units sold vs forecast error by month"), "height: 304px",
                           "The error stays flat in units, so it rises as a share when volume drops"), card("What stands out", INSIGHTS, "height: 172px")], 606),
                 card("Promotion vs no promotion", promo, "width: 410px; flex-shrink: 0")], 492)
pages["forecast"] = page("forecast", "Forecast &amp; Promotions", "How accurate the forecast is, and what promotions change", p5, chip1="{{period}}")

CLASSNAME = {"overview": "OVERVIEW", "inventory": "INVENTORY", "warehouses": "WAREHOUSES", "suppliers": "SUPPLIERS", "forecast": "FORECAST"}
TITLES = {"overview": "Overview", "inventory": "Inventory Risk", "warehouses": "Warehouses", "suppliers": "Suppliers", "forecast": "Forecast & Promotions"}

app = [RUNTIME, "(function () {\n'use strict';\nclass Base extends SPRuntime.DCLogic {\n  static DATA = window.SP_DATA;\n"
       "  state = { wh: 'All', sup: 'All', act: 'All', period: 'Jan–Dec 2024', open: null };\n" + ENGINE + "}\n"]
for f, key in CLASSNAME.items():
    app.append(f"class P_{key} extends Base {{\n{PAGEJS[key]}}}\n")
app.append("const PAGES = {" + ", ".join(f"'{ROUTE[f]}': {{ cls: P_{k}, title: '{TITLES[f]}' }}" for f, k in CLASSNAME.items()) + "};\n")
app.append(r"""const stage = document.getElementById('stage'), viewport = document.getElementById('viewport'), mounted = {};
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
""")
(OUT / "assets" / "app.js").write_text("".join(app), encoding="utf-8")
(OUT / "assets" / "data.js").write_text("window.SP_DATA = " + DJSON + ";\n", encoding="utf-8")
(OUT / ".nojekyll").write_text("", encoding="utf-8")
tpls = "\n".join(f'<script type="text/x-template" id="tpl-{ROUTE[f]}">\n{html}\n</script>' for f, html in pages.items())
index = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SupplyPulse · Supply chain dashboard</title>
<meta name="description" content="Interactive supply-chain dashboard: sales, forecast accuracy, inventory risk, warehouses and suppliers for 50 SKUs across 5 warehouses (2024).">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&amp;display=swap" rel="stylesheet">
<style>
html,body{{margin:0;background:#E9ECF0;font-family:'Segoe UI',Inter,system-ui,sans-serif}}
#wrap{{display:flex;flex-direction:column;align-items:center;padding:16px 16px 24px;gap:12px}}
#viewport{{position:relative;overflow:hidden;border-radius:14px;box-shadow:0 12px 40px rgba(16,24,40,.18)}}
#stage{{position:absolute;top:0;left:0;width:1280px;height:720px;transform-origin:0 0}}
footer{{font-size:12px;color:#5B6472;text-align:center;line-height:18px;max-width:1280px}}
footer a{{color:#2E5E7E}}
{STYLE}
</style>
</head>
<body>
<div id="wrap">
<div id="viewport"><div id="stage"></div></div>
<footer>SupplyPulse · synthetic 2024 supply-chain data (91,250 daily rows, 50 SKUs, 5 warehouses, 10 suppliers) ·
built from the <a href="https://github.com/sahilwalawalkar/SupplyPulse">SupplyPulse pipeline</a> outputs ·
the Power BI version of this report is documented in <a href="https://github.com/sahilwalawalkar/SupplyPulse/tree/main/powerbi">/powerbi</a></footer>
</div>
<noscript><p style="text-align:center">This dashboard needs JavaScript.</p></noscript>
{tpls}
<script src="assets/data.js"></script>
<script src="assets/app.js"></script>
</body>
</html>
"""
(OUT / "index.html").write_text(index, encoding="utf-8")
print("Wrote", OUT / "index.html", "and assets:", {p.name: p.stat().st_size for p in (OUT / "assets").iterdir()})
