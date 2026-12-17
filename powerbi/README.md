# Power BI

This folder holds everything needed to build the SupplyPulse report in Power BI Desktop. No `.pbix` is committed yet; the report is built by hand from the kit below.

| File | What it is |
| --- | --- |
| [`BUILD_GUIDE.md`](BUILD_GUIDE.md) | Step-by-step guide: Power Query load, star-schema model, design rules, all five pages visual by visual, and the numbers to check against |
| [`supplypulse_theme.json`](supplypulse_theme.json) | Report theme (navy sidebar look, steel-blue accent, 12 px rounded cards, soft shadow). Import via View > Themes > Browse for themes |
| [`supplypulse_measures.dax`](supplypulse_measures.dax) | Calculated tables, columns and about 35 measures, each with the value it should return on the full dataset |

The [live web dashboard](https://sahilwalawalkar.github.io/SupplyPulse/) is the reference design: the same five pages, built from the same CSVs, with working filters.

## Report pages

1. **Overview**: revenue, gross profit, margin, forecast error and inventory value; monthly trend; inventory actions; most urgent positions.
2. **Inventory Risk**: days of supply, coverage gap against supplier lead time, action heatmap and the planner table.
3. **Warehouses**: financial and inventory performance per location.
4. **Suppliers**: lead time against stock cover, with a Watch flag for long-wait, thin-cover suppliers.
5. **Forecast and Promotions**: monthly forecast error (WAPE) against volume, and descriptive promotion lift.

## Data sources

Connect Power BI to `data/processed/supply_chain_enriched.csv` (daily facts) and `data/processed/inventory_health.csv` (inventory snapshot). Both are produced by `python src/analysis.py`.
