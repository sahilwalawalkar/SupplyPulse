# SupplyPulse Power BI build guide

Last updated 17 Dec 2026

## Overview

This guide builds a 5-page Power BI report on top of the [SupplyPulse](https://github.com/sahilwalawalkar/SupplyPulse) pipeline outputs. Every number comes from two processed CSVs, so the report matches the README and the tests exactly.

The report answers three questions, in this order: how is the business doing, which stock positions need a decision, and why (warehouse, supplier, forecast).

| Page | Question it answers | Main visuals |
| --- | --- | --- |
| 1. Overview | How did 2024 go, and how much needs attention? | 5 KPI cards with sparklines, revenue and profit area chart, action donut, most urgent list, insight tiles |
| 2. Inventory Risk | Which SKU at which warehouse needs action? | Action KPI cards, days-of-supply bands, action heatmap, planner table |
| 3. Warehouses | Which locations earn most and hold most stock? | Five warehouse tiles, two combo charts |
| 4. Suppliers | Do long lead times line up with thin stock cover? | Lead time bar with average line, quadrant scatter, actions by supplier, scorecard with Watch flags |
| 5. Forecast and Promotions | How accurate is the forecast, and do promos help? | KPI cards, units vs forecast error combo chart, insight tiles, promo comparison |

**Kit files** (in this folder):

- [`supplypulse_theme.json`](supplypulse_theme.json): the colour theme, checked against Microsoft’s report theme schema (v2.160).
- [`supplypulse_measures.dax`](supplypulse_measures.dax): every calculated table, column and measure, each with the value it should show.

The [live web dashboard](https://sahilwalawalkar.github.io/SupplyPulse/) shows all five pages drawn from the same data, with working filters. Build each Power BI page to match it.

## Step 1: Load the data in Power Query

Load two CSVs as fact tables and derive three small dimension tables from them. Run `python src/analysis.py` first only if you changed the raw data; the repo already ships the outputs.

1. **Get data > Text/CSV** > `data/processed/supply_chain_enriched.csv` > **Transform Data**. Rename the query `Fact Sales`.
2. Repeat for `data/processed/inventory_health.csv`. Rename it `Fact Inventory`.
3. Check the column types in both queries:
   - `Date` = Date; every `*_ID` column and `Region`, `Recommended_Action`, `Inventory_Risk`, `Reorder_Status`, `Policy_Mismatch` = Text.
   - Units, inventory, lead time, reorder point, order quantity, both flags = Whole number.
   - Cost, price, revenue, profit, forecast, error, days of supply, coverage gap, daily demand = Decimal number.
4. Build the dimensions: right-click `Fact Sales` > **Reference**, then paste this in the Advanced Editor and name it `Dim SKU`.

```
let
    Source   = #"Fact Sales",
    Kept     = Table.SelectColumns(Source, {"SKU_ID"}),
    Distinct = Table.Distinct(Kept),
    Numbered = Table.AddColumn(Distinct, "SKU Number",
                 each Number.From(Text.AfterDelimiter([SKU_ID], "_")), Int64.Type)
in
    Numbered
```

5. Repeat for `Dim Warehouse` (swap in `Warehouse_ID`, column `Warehouse Number`) and `Dim Supplier` (`Supplier_ID`, column `Supplier Number`). Expect 50, 5 and 10 rows.
6. **Close & Apply**. Then, in the Data view, sort `SKU_ID` by `SKU Number` (and the same for warehouse and supplier) so SKU\_2 comes before SKU\_10.

Do not build a Region dimension. Region changes from row to row (every warehouse appears in all four regions), so it only works as a plain slicer on `Fact Sales`.

## Step 2: Build the model

The model is a star with two fact tables: daily sales (91,250 rows) and the inventory snapshot (250 rows, one per SKU at each warehouse, on 30 Dec 2024). The three ID dimensions filter both facts. The Date table filters sales only, so a date slicer never blanks out the inventory pages.

```mermaid
flowchart TB
    SKU["Dim SKU (50)"] --> FS["Fact Sales (91,250 daily rows)"]
    WH["Dim Warehouse (5)"] --> FS
    SUP["Dim Supplier (10)"] --> FS
    SKU --> FI["Fact Inventory (250 positions, 30 Dec 2024)"]
    WH --> FI
    SUP --> FI
    DATE["Date (2024)"] --> FS
    ACT["Dim Action (4)"] --> FI
    BAND["DoS Band (5)"] --> FI
```

Every relationship is one-to-many, single direction, from the lookup table to the fact. Date filters sales only.

1. **Calculated tables**: in Modeling > New table, paste `Date`, `Dim Action` and `DoS Band` from section A of `supplypulse_measures.dax`. Mark `Date` as the date table and set the three sort-by-column rules noted under each table.
2. **Calculated column**: on `Fact Inventory`, add the `DoS Band` column from section B.
3. **Relationships**: in Model view, drag each key from the dimension (one side) to the fact (many side). All are one-to-many, single direction. Delete any relationship Power BI auto-detects between the two fact tables.
4. **Measures table**: Home > Enter data, name it `_Measures`, load it, then add every measure from sections C to G. Delete its empty `Column1` once it holds a measure, so it moves to the top of the field list.
5. **Tidy the field list**: hide the ID columns in both facts (users pick IDs from the dimensions) and hide `Dim Action[Action Order]`, `Action Color` and `DoS Band[Band Order]`.
6. **Formats**: apply the format strings listed at the end of `supplypulse_measures.dax`. This is what makes cards read `$33.4M` and `11.9%` instead of long decimals.

## Step 3: Apply the design rules

The look is a navy sidebar beside a light grey canvas of white, rounded cards with a soft shadow. One steel-blue accent runs through it, and colour is reserved for meaning: red, amber and blue for the three inventory actions.

1. **Theme**: View > Themes > Browse for themes > `supplypulse_theme.json`. It sets the grey page, 12 px rounded cards, the soft shadow, solid light gridlines and the palette.
2. **Sidebar**: Insert > Shapes > Rectangle at x 0, y 0, 200 × 720, fill #17212E, no border. Build it once on page 1, then duplicate the page so every page shares it.
3. **Logo**: a 30 × 30 rounded rectangle (#2E5E7E, radius 8) next to a text box with “SupplyPulse” (white, Segoe UI Semibold 15) and “Supply chain analytics” (#9AA7B6, 10.5).
4. **Navigation**: Insert > Buttons > Navigator > Page navigator. Set the layout to vertical, button height 36, radius 8, text 13 in #B4BFCC on a transparent fill. In the Selected state, set the fill to #33445A and the text to white and bold.
5. **Filters in the sidebar**: dropdown slicers under the navigator. Set the header to 11 pt uppercase #9AA7B6, the values box to fill #223044 with text #E8ECF1 and border #33445A. Then use View > Sync slicers so a warehouse picked on one page follows you to the next.
6. **Content area**: starts at x 224 with 24 px margins and 16 px gaps. The header is a 22 pt title and a 12.5 pt subtitle (#5B6472). On the right sit two pill labels, “FY 2024” and the `Inventory Snapshot Label` measure, each a white rounded shape with a thin #E5E7EB border.
7. **KPI cards with sparklines**: a card for the number, plus a 64 × 28 line chart layered at its right edge. On the line chart, turn off axes, gridlines, title and background, and turn on Shade area. The built-in KPI visual with a trend axis is a quicker alternative.
8. **Insight tiles**: a rounded #F8FAFC shape holding a text box. The big number is 20 pt Semibold in the colour of its story, with one plain sentence under it.

| Colour | Hex | Use it for |
| --- | --- | --- |
| Navy | #17212E / #223044 / #33445A | Sidebar, slicer boxes, selected page |
| Steel blue (accent) | #2E5E7E | Main series, Excess Inventory Review |
| Light steel | #8DB3C9 | Second series, column bars in combo charts |
| Red | #C0564A | Replenishment Review, worst values, the Watch flag |
| Amber | #D19A3E | Monitor, medium values, days-of-supply line |
| Green | #3F8A64 | Good news only (margin, promo lift) |
| Light grey | #D7DDE4 | No Immediate Action |
| Page / card / border | #F3F4F6 / #FFFFFF / #E5E7EB | Canvas, visual background, outlines |

## Step 4: Build the pages

Every page shares the same frame: sidebar on the left, header across the top, then cards. Field names are `Table[Column]` or a measure from `_Measures`. Put `Date[Month]` on every monthly axis.

### Page 1: Overview

Subtitle: *How 2024 went, and how much stock needs a decision*. Sidebar slicers: warehouse, supplier.

| Visual | Type | Fields | Notes |
| --- | --- | --- | --- |
| KPI row | 5 cards with sparklines | Revenue, Gross Profit, Gross Margin %, WAPE %, Inventory Value | Sparkline axis `Date[Month]`; sparkline colours: steel, light steel, green, amber; Inventory Value has none (it is a snapshot) |
| Revenue and gross profit by month | Area chart | X: `Date[Month]` · Y: Revenue, Gross Profit, Revenue Peak or Low | Peak or Low: line width 0, markers and data labels on, so only March and September are labelled |
| What stands out | 3 insight tiles | Text | −67% (units Mar to Sep, then +73% by Dec) · 33.2% (margin steady all year) · 2 of 250 (positions run out before resupply) |
| Inventory positions by action | Donut | Legend: `Dim Action[Recommended_Action]` · Values: Positions | Slice colours by hand; inner radius about 70%; a card on top in the centre shows Positions to Review with “of 250 need action” |
| Most urgent | Table, no header | `Dim SKU[SKU_ID]`, `Dim Warehouse[Warehouse_ID]`, Coverage Gap (days) | Visual filter: Top 3 SKU by Coverage Gap, ascending; gap cell coloured with the rules from page 2 |

### Page 2: Inventory Risk

Subtitle: *Which SKU, at which warehouse, needs a decision now*. Sidebar slicers: warehouse, supplier, `Dim Action[Recommended_Action]`. No date slicer here.

| Visual | Type | Fields | Notes |
| --- | --- | --- | --- |
| KPI row | 5 cards | Positions to Review, Replenishment Reviews, Monitor Positions, Excess Reviews, Est. Excess Value | Small coloured dot in each action card’s label; under Positions to Review, a thin 100% stacked bar of Positions to Review + Positions OK |
| Days of supply across 250 positions | Column chart | X: `DoS Band[Band]` · Y: Positions | Colour the Under 14 bar red and both 35+ bars steel blue; the rest light steel |
| Action heatmap by warehouse | Matrix | Rows: `Dim Warehouse[Warehouse_ID]` · Columns: `Dim Action[Recommended_Action]` · Values: Positions | Filter out No Immediate Action; Background colour > Gradient, white to the action’s colour |
| Positions to review | Table | `Dim SKU[SKU_ID]`, `Dim Warehouse[Warehouse_ID]`, `Dim Supplier[Supplier_ID]`, `Dim Action[Recommended_Action]`, Days of Supply, Avg Lead Time (days), Coverage Gap (days) | Filter: not No Immediate Action; data bars on Days of Supply (light steel); gap rules: below 0 = #F8E3E0, 0 to 7 = #F8EEDC, above 21 = #E3ECF2; sort by gap ascending |

### Page 3: Warehouses

Subtitle: *Which locations earn the most, and where the stock sits*. Sidebar slicers: `Date[Date]` (Between), supplier.

| Visual | Type | Fields | Notes |
| --- | --- | --- | --- |
| Warehouse tiles | 5 cards, one per warehouse | Revenue, Gross Margin %, Inventory Value, Days of Supply, Replenishment Reviews, Monitor Positions, Excess Reviews | Each card gets a visual-level filter on one warehouse; ordered by revenue (WH\_2, WH\_5, WH\_3, WH\_4, WH\_1); a small text label “#1 revenue” on WH\_2 and “Best margin” on WH\_5 |
| Revenue and gross margin | Line and clustered column chart | X: `Dim Warehouse[Warehouse_ID]` · Columns: Revenue · Line: Gross Margin % | Columns light steel, line steel blue; line data labels on; secondary axis 0–40% |
| Inventory value and days of supply | Line and clustered column chart | X: warehouse · Columns: Inventory Value · Line: Days of Supply | Line in amber; sort by inventory value |

### Page 4: Suppliers

Subtitle: *Do long lead times line up with thin stock cover?* Sidebar slicer: warehouse.

| Visual | Type | Fields | Notes |
| --- | --- | --- | --- |
| Average lead time | Bar | Y: `Dim Supplier[Supplier_ID]` · X: Avg Lead Time (days) | Analytics pane > Average line, dashed navy; bars above average steel, below light steel |
| Lead time vs days of supply | Scatter | X: Avg Lead Time (days) · Y: Days of Supply · Values: supplier · Size: Inventory Value | Analytics pane: X and Y average lines; a text box “Long wait, thin cover” in the lower-right quadrant; colour bubbles red where Supplier Watch = “Watch” |
| Actions by supplier | Stacked bar | Y: supplier · X: Positions · Legend: `Dim Action[Recommended_Action]` | Filter out No Immediate Action; same action colours |
| Supplier scorecard | Table | Supplier, Supplier Watch, Positions, Revenue, Gross Profit, Inventory Value, Avg Lead Time (days), Days of Supply, Replenishment Reviews, Monitor Positions, Excess Reviews | Data bars on Revenue; Supplier Watch font red and bold; sort by lead time, longest first |

### Page 5: Forecast and Promotions

Subtitle: *How accurate the forecast is, and what promotions change*. Sidebar slicers: `Date[Date]` (Between), warehouse.

| Visual | Type | Fields | Notes |
| --- | --- | --- | --- |
| KPI row | 5 cards | WAPE %, Forecast Bias %, Promo Lift %, WAPE % (Promo), WAPE % (No Promo) | Sparklines on the first two (amber, steel) |
| Units sold vs forecast error | Line and clustered column chart | X: `Date[Month]` · Columns: Units Sold · Line: WAPE % | Columns light steel, line red with data labels; this one chart tells the main story |
| What stands out | 3 insight tiles | Text | \~18K units (monthly error barely moves) · 22.8% (worst month, September) · +0.1% (bias almost zero) |
| Promotion vs no promotion | 3 small clustered bar charts stacked in one card | `Fact Sales[Promo Status]` against Avg Daily Units, WAPE %, and Avg Daily Revenue (Promo) / (No Promo) | Badges: Promo Lift % (+27.7%), WAPE difference (2.7 pts better), Promo Revenue Lift % (+28.3%); footnote that the lift is descriptive |

## Step 5: Check the numbers

With no slicers applied, the report should match these values exactly; they come from the pipeline’s own outputs. If one is off, the cause is almost always a wrong data type or a missing relationship.

| Where | Measure or visual | Expected |
| --- | --- | --- |
| Page 1 | Revenue / Gross Profit / Gross Margin % | $33.43M / $11.09M / 33.2% |
| Page 1 | Units Sold / WAPE % / Inventory Value | 1,829,979 / 11.9% / $1.40M |
| Page 1 | Positions by action | Replenishment 2, Monitor 14, Excess 30, No action 204 |
| Page 1 | Revenue line | Peaks in March ($4.23M), lowest in September ($1.39M) |
| Page 2 | Days of Supply / Est. Excess Value | 25.9 days / $21.3K |
| Page 2 | Days-of-supply bands | Under 14: 6 · 14–21: 67 · 21–35: 146 · 35–50: 31 |
| Page 2 | Replenishment rows | SKU\_44 at WH\_3 (gap −1.2), SKU\_50 at WH\_4 (gap −0.7) |
| Page 3 | Top revenue / best margin | WH\_2 at $7.40M / WH\_5 at 34.6% |
| Page 4 | Longest / shortest lead time | SUP\_4 at 8.6 days / SUP\_5 at 7.0 days |
| Page 5 | WAPE promo vs no promo / Promo Lift % | 9.5% vs 12.2% / 27.7% |
| Page 5 | Highest monthly WAPE | September, 22.8% |

**Common pitfalls**

- Never sum `Inventory_Level` from `Fact Sales`. It holds a daily balance, so a sum across 365 days is meaningless. Inventory always comes from `Fact Inventory`.
- Don’t relate `Date` to `Fact Inventory`. The snapshot is a single day, so a date slicer would blank the inventory pages.
- Use the `Days of Supply` measure, not an average of the column. The measure weights by demand, so warehouse and supplier totals stay correct.
- Skip a “WAPE by SKU” chart. All 50 SKUs sit between 11.4% and 12.3%, so it shows no real difference. The month view tells the story.
- If decimals load as text, check File > Options > Regional settings is set to English (United States) for this file.
