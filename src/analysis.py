"""Reproducible SupplyPulse analytics pipeline."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_INPUT = PROJECT_ROOT / "data" / "raw" / "supply_chain_dataset1.csv"
DEFAULT_OUTPUT = PROJECT_ROOT / "data" / "processed"

REQUIRED_COLUMNS = {
    "Date",
    "SKU_ID",
    "Warehouse_ID",
    "Supplier_ID",
    "Region",
    "Units_Sold",
    "Inventory_Level",
    "Supplier_Lead_Time_Days",
    "Reorder_Point",
    "Order_Quantity",
    "Unit_Cost",
    "Unit_Price",
    "Promotion_Flag",
    "Stockout_Flag",
    "Demand_Forecast",
}

ACTION_CATEGORIES = [
    "Replenishment Review",
    "Excess Inventory Review",
    "Monitor",
    "No Immediate Action",
]


def load_and_validate(input_path: Path) -> pd.DataFrame:
    """Load the raw dataset and fail early when its contract is violated."""
    df = pd.read_csv(input_path)

    missing_columns = REQUIRED_COLUMNS.difference(df.columns)
    if missing_columns:
        raise ValueError(f"Missing required columns: {sorted(missing_columns)}")
    if df.empty:
        raise ValueError("Input dataset is empty")
    if df[list(REQUIRED_COLUMNS)].isna().any().any():
        null_counts = df[list(REQUIRED_COLUMNS)].isna().sum()
        raise ValueError(f"Required columns contain nulls:\n{null_counts[null_counts > 0]}")

    df["Date"] = pd.to_datetime(df["Date"], errors="raise")
    grain = ["Date", "SKU_ID", "Warehouse_ID"]
    duplicate_count = int(df.duplicated(grain).sum())
    if duplicate_count:
        raise ValueError(f"Found {duplicate_count} duplicate rows at the {grain} grain")

    nonnegative_columns = [
        "Units_Sold",
        "Inventory_Level",
        "Supplier_Lead_Time_Days",
        "Reorder_Point",
        "Order_Quantity",
        "Unit_Cost",
        "Unit_Price",
        "Demand_Forecast",
    ]
    if (df[nonnegative_columns] < 0).any().any():
        raise ValueError("Nonnegative measures contain negative values")

    for flag in ["Promotion_Flag", "Stockout_Flag"]:
        invalid = set(df[flag].unique()).difference({0, 1})
        if invalid:
            raise ValueError(f"{flag} contains invalid values: {sorted(invalid)}")

    return df.sort_values(grain).reset_index(drop=True)


def build_outputs(df: pd.DataFrame) -> tuple[dict[str, pd.DataFrame], dict[str, object]]:
    """Calculate financial, forecast, inventory, supplier, and promotion outputs."""
    enriched = df.copy()
    enriched["Revenue"] = enriched["Units_Sold"] * enriched["Unit_Price"]
    enriched["COGS"] = enriched["Units_Sold"] * enriched["Unit_Cost"]
    enriched["Gross_Profit"] = enriched["Revenue"] - enriched["COGS"]
    enriched["Gross_Margin_Pct"] = np.where(
        enriched["Revenue"].ne(0),
        enriched["Gross_Profit"] / enriched["Revenue"] * 100,
        np.nan,
    )
    enriched["Forecast_Error"] = enriched["Units_Sold"] - enriched["Demand_Forecast"]
    enriched["Absolute_Forecast_Error"] = enriched["Forecast_Error"].abs()

    total_units = int(enriched["Units_Sold"].sum())
    total_revenue = float(enriched["Revenue"].sum())
    total_cogs = float(enriched["COGS"].sum())
    total_profit = float(enriched["Gross_Profit"].sum())
    wape = float(enriched["Absolute_Forecast_Error"].sum() / total_units * 100)

    monthly = (
        enriched.assign(Month=enriched["Date"].dt.to_period("M").astype(str))
        .groupby("Month", as_index=False)
        .agg(
            Units_Sold=("Units_Sold", "sum"),
            Revenue=("Revenue", "sum"),
            COGS=("COGS", "sum"),
            Gross_Profit=("Gross_Profit", "sum"),
        )
    )
    monthly["Gross_Margin_Pct"] = monthly["Gross_Profit"] / monthly["Revenue"] * 100
    for metric in ["Units_Sold", "Revenue", "Gross_Profit"]:
        monthly[f"{metric}_MoM_Pct"] = monthly[metric].pct_change() * 100

    monthly_demand = (
        enriched.assign(Month=enriched["Date"].dt.to_period("M").astype(str))
        .groupby("Month", as_index=False)
        .agg(
            Actual_Units=("Units_Sold", "sum"),
            Forecast_Units=("Demand_Forecast", "sum"),
            Absolute_Error=("Absolute_Forecast_Error", "sum"),
        )
    )
    monthly_demand["Forecast_Error"] = (
        monthly_demand["Actual_Units"] - monthly_demand["Forecast_Units"]
    )
    monthly_demand["WAPE_Pct"] = (
        monthly_demand["Absolute_Error"] / monthly_demand["Actual_Units"] * 100
    )

    sku_forecast = (
        enriched.groupby("SKU_ID", as_index=False)
        .agg(
            Actual_Units=("Units_Sold", "sum"),
            Forecast_Units=("Demand_Forecast", "sum"),
            Absolute_Error=("Absolute_Forecast_Error", "sum"),
        )
    )
    sku_forecast["WAPE_Pct"] = (
        sku_forecast["Absolute_Error"] / sku_forecast["Actual_Units"] * 100
    )
    sku_forecast = sku_forecast.sort_values("WAPE_Pct", ascending=False)

    latest_date = enriched["Date"].max()
    latest_inventory = enriched.loc[enriched["Date"].eq(latest_date)].copy()
    latest_inventory["Inventory_Value"] = (
        latest_inventory["Inventory_Level"] * latest_inventory["Unit_Cost"]
    )

    lookback_days = 30
    start_date = latest_date - pd.Timedelta(days=lookback_days - 1)
    recent = enriched.loc[enriched["Date"].between(start_date, latest_date)]
    demand_30d = (
        recent.groupby(["SKU_ID", "Warehouse_ID"], as_index=False)
        .agg(Units_Sold_30D=("Units_Sold", "sum"))
    )
    demand_30d["Avg_Daily_Demand_30D"] = demand_30d["Units_Sold_30D"] / lookback_days

    inventory = latest_inventory.merge(
        demand_30d,
        on=["SKU_ID", "Warehouse_ID"],
        how="left",
        validate="one_to_one",
    )
    inventory["Days_of_Supply"] = np.where(
        inventory["Avg_Daily_Demand_30D"].gt(0),
        inventory["Inventory_Level"] / inventory["Avg_Daily_Demand_30D"],
        np.nan,
    )
    inventory["Lead_Time_Coverage_Gap"] = (
        inventory["Days_of_Supply"] - inventory["Supplier_Lead_Time_Days"]
    )
    inventory["Inventory_Risk"] = np.select(
        [
            inventory["Lead_Time_Coverage_Gap"].lt(0),
            inventory["Lead_Time_Coverage_Gap"].le(7),
        ],
        ["At Risk", "Low Buffer"],
        default="Healthy",
    )
    inventory["Reorder_Gap"] = inventory["Inventory_Level"] - inventory["Reorder_Point"]
    inventory["Reorder_Status"] = np.where(
        inventory["Inventory_Level"].le(inventory["Reorder_Point"]),
        "Reorder Triggered",
        "Above Reorder Point",
    )
    inventory["Policy_Mismatch"] = np.where(
        inventory["Lead_Time_Coverage_Gap"].lt(0)
        & inventory["Inventory_Level"].gt(inventory["Reorder_Point"]),
        "Review",
        "No Issue",
    )
    inventory["Excess_Inventory_Candidate"] = np.where(
        inventory["Days_of_Supply"].gt(35)
        & inventory["Lead_Time_Coverage_Gap"].gt(21),
        "Review",
        "Normal",
    )
    inventory["Recommended_Action"] = np.select(
        [
            inventory["Lead_Time_Coverage_Gap"].lt(0),
            inventory["Days_of_Supply"].gt(35)
            & inventory["Lead_Time_Coverage_Gap"].gt(21),
            inventory["Lead_Time_Coverage_Gap"].between(0, 7),
        ],
        ACTION_CATEGORIES[:3],
        default=ACTION_CATEGORIES[3],
    )

    risk_summary = (
        inventory.groupby("Inventory_Risk", as_index=False)
        .agg(
            SKU_Warehouse_Positions=("SKU_ID", "size"),
            Inventory_Units=("Inventory_Level", "sum"),
            Inventory_Value=("Inventory_Value", "sum"),
        )
    )
    risk_summary["Pct_of_Positions"] = (
        risk_summary["SKU_Warehouse_Positions"] / len(inventory) * 100
    )

    action_columns = [
        "SKU_ID",
        "Warehouse_ID",
        "Supplier_ID",
        "Inventory_Level",
        "Inventory_Value",
        "Avg_Daily_Demand_30D",
        "Days_of_Supply",
        "Supplier_Lead_Time_Days",
        "Lead_Time_Coverage_Gap",
        "Reorder_Point",
        "Reorder_Status",
        "Policy_Mismatch",
        "Recommended_Action",
    ]
    action_table = inventory.loc[
        inventory["Recommended_Action"].ne("No Immediate Action"), action_columns
    ].sort_values(["Recommended_Action", "Lead_Time_Coverage_Gap"])

    warehouse_financial = (
        enriched.groupby("Warehouse_ID", as_index=False)
        .agg(
            Units_Sold=("Units_Sold", "sum"),
            Revenue=("Revenue", "sum"),
            COGS=("COGS", "sum"),
            Gross_Profit=("Gross_Profit", "sum"),
        )
    )
    warehouse_financial["Gross_Margin_Pct"] = (
        warehouse_financial["Gross_Profit"] / warehouse_financial["Revenue"] * 100
    )
    warehouse_inventory = (
        inventory.groupby("Warehouse_ID", as_index=False)
        .agg(
            Current_Inventory_Units=("Inventory_Level", "sum"),
            Current_Inventory_Value=("Inventory_Value", "sum"),
            Avg_Days_of_Supply=("Days_of_Supply", "mean"),
            Avg_Lead_Time=("Supplier_Lead_Time_Days", "mean"),
            Avg_Coverage_Gap=("Lead_Time_Coverage_Gap", "mean"),
        )
    )
    warehouse_actions = pd.crosstab(
        inventory["Warehouse_ID"], inventory["Recommended_Action"]
    ).reindex(columns=ACTION_CATEGORIES, fill_value=0).reset_index()
    warehouse_scorecard = (
        warehouse_financial.merge(warehouse_inventory, on="Warehouse_ID", validate="one_to_one")
        .merge(warehouse_actions, on="Warehouse_ID", validate="one_to_one")
        .sort_values("Revenue", ascending=False)
    )

    supplier_financial = (
        enriched.groupby("Supplier_ID", as_index=False)
        .agg(
            Records=("Supplier_ID", "size"),
            SKUs=("SKU_ID", "nunique"),
            Warehouses=("Warehouse_ID", "nunique"),
            Avg_Lead_Time_All_Rows=("Supplier_Lead_Time_Days", "mean"),
            Units_Sold=("Units_Sold", "sum"),
            Revenue=("Revenue", "sum"),
            Gross_Profit=("Gross_Profit", "sum"),
        )
    )
    supplier_inventory = (
        inventory.groupby("Supplier_ID", as_index=False)
        .agg(
            SKU_Warehouse_Positions=("SKU_ID", "size"),
            Current_Inventory_Units=("Inventory_Level", "sum"),
            Current_Inventory_Value=("Inventory_Value", "sum"),
            Avg_Days_of_Supply=("Days_of_Supply", "mean"),
            Avg_Current_Lead_Time=("Supplier_Lead_Time_Days", "mean"),
            Avg_Coverage_Gap=("Lead_Time_Coverage_Gap", "mean"),
        )
    )
    supplier_actions = pd.crosstab(
        inventory["Supplier_ID"], inventory["Recommended_Action"]
    ).reindex(columns=ACTION_CATEGORIES, fill_value=0).reset_index()
    supplier_scorecard = (
        supplier_financial.merge(supplier_inventory, on="Supplier_ID", validate="one_to_one")
        .merge(supplier_actions, on="Supplier_ID", validate="one_to_one")
        .sort_values("Avg_Current_Lead_Time")
    )

    promotion_summary = (
        enriched.groupby("Promotion_Flag", as_index=False)
        .agg(
            Observations=("Promotion_Flag", "size"),
            Avg_Units_Sold=("Units_Sold", "mean"),
            Avg_Demand_Forecast=("Demand_Forecast", "mean"),
            Avg_Revenue=("Revenue", "mean"),
            Avg_Gross_Profit=("Gross_Profit", "mean"),
        )
    )
    promotion_forecast = (
        enriched.groupby("Promotion_Flag", as_index=False)
        .agg(
            Actual_Units=("Units_Sold", "sum"),
            Forecast_Units=("Demand_Forecast", "sum"),
            Absolute_Error=("Absolute_Forecast_Error", "sum"),
        )
    )
    promotion_forecast["WAPE_Pct"] = (
        promotion_forecast["Absolute_Error"] / promotion_forecast["Actual_Units"] * 100
    )

    outputs = {
        "supply_chain_enriched.csv": enriched,
        "monthly_performance.csv": monthly,
        "monthly_demand_forecast.csv": monthly_demand,
        "sku_forecast_accuracy.csv": sku_forecast,
        "inventory_health.csv": inventory,
        "inventory_risk_summary.csv": risk_summary,
        "inventory_action_table.csv": action_table,
        "warehouse_scorecard.csv": warehouse_scorecard,
        "supplier_scorecard.csv": supplier_scorecard,
        "promotion_summary.csv": promotion_summary,
        "promotion_forecast_accuracy.csv": promotion_forecast,
    }

    promo_avg = promotion_summary.set_index("Promotion_Flag")["Avg_Units_Sold"]
    promotion_lift = float((promo_avg.loc[1] / promo_avg.loc[0] - 1) * 100)
    metrics: dict[str, object] = {
        "records": len(enriched),
        "date_start": enriched["Date"].min().date().isoformat(),
        "date_end": latest_date.date().isoformat(),
        "skus": int(enriched["SKU_ID"].nunique()),
        "warehouses": int(enriched["Warehouse_ID"].nunique()),
        "suppliers": int(enriched["Supplier_ID"].nunique()),
        "total_units_sold": total_units,
        "total_revenue": round(total_revenue, 2),
        "total_cogs": round(total_cogs, 2),
        "total_gross_profit": round(total_profit, 2),
        "gross_margin_pct": round(total_profit / total_revenue * 100, 2),
        "wape_pct": round(wape, 2),
        "latest_inventory_units": int(latest_inventory["Inventory_Level"].sum()),
        "latest_inventory_value": round(float(latest_inventory["Inventory_Value"].sum()), 2),
        "promotion_lift_pct_observational": round(promotion_lift, 2),
        "stockout_positive_rows": int(enriched["Stockout_Flag"].sum()),
        "action_counts": {
            key: int(value)
            for key, value in inventory["Recommended_Action"].value_counts().to_dict().items()
        },
    }
    return outputs, metrics


def run_pipeline(input_path: Path = DEFAULT_INPUT, output_dir: Path = DEFAULT_OUTPUT) -> dict[str, object]:
    """Run the full pipeline and write deterministic CSV and JSON outputs."""
    df = load_and_validate(input_path)
    outputs, metrics = build_outputs(df)
    output_dir.mkdir(parents=True, exist_ok=True)
    for filename, frame in outputs.items():
        frame.to_csv(output_dir / filename, index=False, date_format="%Y-%m-%d")
    (output_dir / "executive_summary.json").write_text(
        json.dumps(metrics, indent=2) + "\n", encoding="utf-8"
    )
    return metrics


def main() -> None:
    parser = argparse.ArgumentParser(description="Run the SupplyPulse analytics pipeline")
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    metrics = run_pipeline(args.input, args.output)
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
