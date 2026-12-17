# SupplyPulse

SupplyPulse is an end-to-end supply-chain analytics project that turns daily sales, inventory, supplier, and forecast data into practical replenishment and inventory decisions.

**[Open the live dashboard →](https://sahilwalawalkar.github.io/SupplyPulse/)**

[![SupplyPulse dashboard overview](docs/assets/screenshots/overview.png)](https://sahilwalawalkar.github.io/SupplyPulse/)

The live dashboard has five pages (Overview, Inventory Risk, Warehouses, Suppliers, Forecast & Promotions) with working warehouse, supplier, action and period filters. It is a static site built from the pipeline outputs and served by GitHub Pages.

<details>
<summary>More screenshots</summary>

| Inventory Risk | Warehouses |
| --- | --- |
| ![Inventory Risk](docs/assets/screenshots/inventory.png) | ![Warehouses](docs/assets/screenshots/warehouses.png) |
| **Suppliers** | **Forecast & Promotions** |
| ![Suppliers](docs/assets/screenshots/suppliers.png) | ![Forecast & Promotions](docs/assets/screenshots/forecast.png) |

</details>

## Summary

The project analyzes 91,250 daily observations covering 50 SKUs, five warehouses, and ten suppliers. It combines a reproducible Python pipeline, exploratory notebooks, PostgreSQL queries, tested analytical outputs, and Power BI-ready datasets.

SupplyPulse helps an analyst answer three core questions:

1. How accurately are we forecasting demand?
2. Which SKU–warehouse positions require replenishment, monitoring, or excess-inventory review?
3. How are warehouses and suppliers performing financially and operationally?

## Overview

The pipeline validates the raw data, calculates commercial and forecast metrics, evaluates the latest inventory position against recent demand and supplier lead time, and exports decision-ready scorecards. All reported metrics can be regenerated from the included source dataset with one command.

The project is designed as a portfolio demonstration of supply-chain analytics rather than a production replenishment engine. Its business thresholds are transparent and configurable, and its limitations are documented below.

## Product highlights

- **Forecast performance:** Measures WAPE overall, monthly, by SKU, and by promotion status.
- **Inventory health:** Calculates 30-day demand, days of supply, and lead-time coverage for every SKU–warehouse position.
- **Action prioritization:** Classifies positions as replenishment review, monitor, excess-inventory review, or no immediate action.
- **Policy diagnostics:** Identifies positions where reorder-point policy and demand-based coverage disagree.
- **Performance scorecards:** Summarizes warehouse and supplier financial contribution, inventory exposure, lead time, and action counts.
- **Reusable outputs:** Produces stable CSV datasets for PostgreSQL, Power BI, or downstream reporting.
- **Quality controls:** Validates required columns, nulls, duplicates, ranges, flags, and business-grain uniqueness before analysis.

## Verified results

| Metric | Result |
|---|---:|
| Date range | 2024-01-01 to 2024-12-30 |
| Units sold | 1,829,979 |
| Revenue | $33.43M |
| Gross profit | $11.09M |
| Gross margin | 33.17% |
| Forecast WAPE | 11.87% |
| Latest inventory value | $1.40M |
| Replenishment reviews | 2 positions |
| Monitor | 14 positions |
| Excess inventory reviews | 30 positions |

## Analytical approach

1. **Validate the source data**
   - Confirm the required schema, valid flags, nonnegative measures, and one row per date–SKU–warehouse combination.
2. **Create financial measures**
   - Calculate revenue, COGS, gross profit, gross margin, and monthly growth.
3. **Evaluate forecasts**
   - Compare actual and forecast demand using weighted absolute percentage error (WAPE).
4. **Measure inventory coverage**
   - Use the latest inventory snapshot and the most recent 30 days of demand to calculate average daily demand and days of supply.
5. **Compare coverage with lead time**
   - Calculate the lead-time coverage gap and classify inventory risk.
6. **Prioritize actions**
   - Flag replenishment risk, low buffers, policy mismatches, and excess-inventory candidates using explicit business rules.
7. **Build scorecards and exports**
   - Generate SKU, warehouse, supplier, forecast, promotion, and inventory outputs.
8. **Test reconciliations**
   - Verify record counts, financial totals, action counts, warehouse coverage, and dataset constraints.

Metric definitions and field descriptions are available in the [data dictionary](docs/data_dictionary.md).

## Technologies

| Technology | Use |
|---|---|
| Python 3.10+ | Reproducible analytical pipeline |
| pandas | Data validation, transformation, aggregation, and exports |
| NumPy | Vectorized classification and safe calculations |
| Jupyter Notebook | Exploratory analysis and business-analysis walkthrough |
| PostgreSQL / SQL | Analytical schema, data load, and business queries |
| Power BI | Report theme, DAX measures and build guide in `powerbi/` |
| HTML, CSS, JavaScript | Live dashboard on GitHub Pages (no frameworks; charts drawn as SVG) |
| `unittest` | Data-contract and reconciliation tests |
| Git and GitHub | Version control and project distribution |

## Project structure

```text
SupplyPulse/
├── data/
│   ├── raw/                         # Supplied source dataset
│   └── processed/                   # Reproducible analytical outputs
├── dashboard/
│   ├── build_dashboard.py           # Builds the live dashboard from data/processed
│   └── src/                         # Template runtime, chart engine, page logic
├── docs/                            # GitHub Pages site (generated) + data dictionary
│   ├── index.html
│   ├── assets/
│   └── data_dictionary.md           # Fields, formulas, and business rules
├── notebooks/
│   ├── 01_data_understanding.ipynb
│   └── 02_business_analysis.ipynb
├── powerbi/
│   ├── README.md                    # Power BI kit overview
│   ├── BUILD_GUIDE.md               # Step-by-step report build
│   ├── supplypulse_theme.json       # Report theme
│   └── supplypulse_measures.dax     # DAX tables, columns and measures
├── sql/
│   ├── 01_create_schema.sql
│   ├── 02_load_data.sql
│   └── 03_business_queries.sql
├── src/
│   └── analysis.py                  # Main analytical pipeline
├── tests/
│   └── test_analysis.py             # Validation and reconciliation tests
├── requirements.txt
└── README.md
```

## How to start the project

### 1. Clone the repository

```bash
git clone https://github.com/sahilwalawalkar/SupplyPulse.git
cd SupplyPulse
```

### 2. Create a virtual environment

```bash
python -m venv .venv
```

Activate it on Windows PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

Or on macOS/Linux:

```bash
source .venv/bin/activate
```

### 3. Install dependencies

```bash
python -m pip install -r requirements.txt
```

### 4. Run the pipeline

```bash
python src/analysis.py
```

The command reads `data/raw/supply_chain_dataset1.csv` and regenerates all analytical outputs in `data/processed/`. Custom paths are also supported:

```bash
python src/analysis.py --input path/to/input.csv --output path/to/output-folder
```

### 5. Rebuild the live dashboard (optional)

```bash
python dashboard/build_dashboard.py
```

This regenerates `docs/index.html` and `docs/assets/` from `data/processed/`. Open `docs/index.html` in a browser to view it locally.

### 6. Run the tests

```bash
python -m unittest discover -s tests -v
```

## PostgreSQL workflow

After running the Python pipeline, execute the SQL files from the repository root in numeric order:

```bash
psql -d your_database -f sql/01_create_schema.sql
psql -d your_database -f sql/02_load_data.sql
psql -d your_database -f sql/03_business_queries.sql
```

The load script uses the `psql` client-side `\copy` command and expects `data/processed/supply_chain_enriched.csv`.

## Roadmap

- [x] Build and validate the reproducible analytics pipeline.
- [x] Add forecast, inventory, supplier, warehouse, and promotion analysis.
- [x] Add PostgreSQL schema, loading workflow, and business queries.
- [x] Add automated data-contract and reconciliation tests.
- [x] Build and publish the interactive web dashboard (GitHub Pages).
- [x] Add the Power BI theme, DAX measures, and build guide.
- [ ] Build the Power BI `.pbix` report from the kit.
- [ ] Add ABC/XYZ SKU segmentation and forecast-bias analysis.
- [ ] Add configurable safety-stock and reorder-point scenarios.
- [ ] Add inventory carrying-cost and excess-inventory opportunity scenarios.
- [ ] Validate SQL outputs against a hosted PostgreSQL instance.

## Analytical caveats

- The dataset appears synthetic, and no external source or license was included with the supplied files.
- `Stockout_Flag` contains no positive observations. SupplyPulse therefore identifies inventory exposure through days of supply and lead-time coverage; it does **not** claim to train or validate a stockout-prediction model.
- The 27.74% observed promotion lift is descriptive, not causal. It does not control for SKU mix, warehouse, seasonality, or promotion selection.
- Thresholds such as 35 days of supply and a seven-day buffer are prioritization rules, not universally optimal inventory policies.

## Author

**Sahil Walawalkar**

GitHub: [@sahilwalawalkar](https://github.com/sahilwalawalkar)
