# SupplyPulse

SupplyPulse is a reproducible supply-chain analytics project for demand forecasting, inventory health, replenishment prioritization, warehouse performance, and supplier analysis. It processes 91,250 daily observations covering 50 SKUs, five warehouses, and ten suppliers.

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

## What the project does

- Validates the source-data contract before analysis.
- Calculates revenue, COGS, gross profit, margin, and monthly growth.
- Evaluates demand forecasts overall, monthly, by SKU, and by promotion status.
- Calculates 30-day demand, days of supply, and lead-time coverage for each SKU–warehouse position.
- Flags replenishment risk, low buffers, policy mismatches, and excess-inventory candidates.
- Produces stable warehouse, supplier, inventory, forecast, and promotion outputs for SQL or Power BI.

## Run locally

Python 3.10 or later is recommended.

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python src/analysis.py
python -m unittest discover -s tests -v
```

The pipeline reads `data/raw/supply_chain_dataset1.csv` and regenerates the files in `data/processed/`. It can also use custom locations:

```powershell
python src/analysis.py --input path/to/input.csv --output path/to/output-folder
```

## Repository layout

```text
SupplyPulse/
├── data/
│   ├── raw/                 # Supplied source dataset
│   └── processed/           # Reproducible analytical outputs
├── docs/                    # Data dictionary and metric definitions
├── notebooks/               # Exploratory and business-analysis notebooks
├── powerbi/                 # Power BI handoff notes
├── sql/                     # PostgreSQL schema, load, and business queries
├── src/analysis.py          # Production-style analytical pipeline
└── tests/                   # Data-contract and reconciliation tests
```

## PostgreSQL workflow

After running the Python pipeline, execute the SQL files from the repository root in numeric order:

```powershell
psql -d your_database -f sql/01_create_schema.sql
psql -d your_database -f sql/02_load_data.sql
psql -d your_database -f sql/03_business_queries.sql
```

The load script uses the `psql` client-side `\copy` command and expects the generated enriched CSV at `data/processed/supply_chain_enriched.csv`.

## Analytical caveats

- The dataset appears synthetic and no external source or license was included with the supplied files.
- `Stockout_Flag` contains no positive observations. The project therefore identifies inventory exposure through days of supply and lead-time coverage; it does **not** claim to train or validate a stockout-prediction model.
- The 27.74% observed promotion lift is descriptive, not causal. It does not control for SKU mix, warehouse, seasonality, or promotion selection.
- Thresholds such as 35 days of supply and a seven-day buffer are business rules used for prioritization, not universally optimal policies.

See [the data dictionary](docs/data_dictionary.md) for field definitions and formulas.
