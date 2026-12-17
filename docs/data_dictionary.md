# Data dictionary

The raw dataset contains one row per date, SKU, and warehouse. It covers 50 SKUs across five warehouses for 2024-01-01 through 2024-12-30.

| Field | Meaning |
|---|---|
| `Date` | Observation date |
| `SKU_ID` | Product identifier |
| `Warehouse_ID` | Warehouse identifier |
| `Supplier_ID` | Supplier identifier |
| `Region` | Warehouse region |
| `Units_Sold` | Actual daily demand fulfilled |
| `Inventory_Level` | On-hand units for the observation |
| `Supplier_Lead_Time_Days` | Supplier lead time in days |
| `Reorder_Point` | Policy threshold for replenishment |
| `Order_Quantity` | Suggested or recorded order quantity |
| `Unit_Cost` | Per-unit cost |
| `Unit_Price` | Per-unit selling price |
| `Promotion_Flag` | 1 when a promotion is active, otherwise 0 |
| `Stockout_Flag` | Stockout indicator; all provided rows are 0 |
| `Demand_Forecast` | Forecast daily units |

The Python pipeline adds revenue, COGS, gross profit, row-level margin, forecast error, and absolute forecast error. Inventory-health outputs also add 30-day demand, days of supply, lead-time coverage, reorder-policy checks, and recommended actions.

## Metric definitions

- **WAPE** = total absolute forecast error / total actual units.
- **Days of supply** = latest inventory / average daily units sold over the latest 30-day window.
- **Lead-time coverage gap** = days of supply - supplier lead time.
- **At risk** = coverage gap below zero.
- **Low buffer** = coverage gap from zero through seven days.
- **Excess inventory review** = more than 35 days of supply and more than 21 days of coverage beyond lead time.

Promotion lift is descriptive, not causal: it compares average units on promoted and non-promoted observations without controlling for product, location, seasonality, or selection effects.
