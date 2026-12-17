-- SupplyPulse
-- File: 01_create_schema.sql
-- Purpose: Create main analytical table

DROP TABLE IF EXISTS supply_chain_enriched;

CREATE TABLE supply_chain_enriched (
    date DATE,
    sku_id VARCHAR(50),
    warehouse_id VARCHAR(50),
    supplier_id VARCHAR(50),
    region VARCHAR(50),
    units_sold INTEGER,
    inventory_level INTEGER,
    supplier_lead_time_days INTEGER,
    reorder_point INTEGER,
    order_quantity INTEGER,
    unit_cost NUMERIC(10,2),
    unit_price NUMERIC(10,2),
    promotion_flag INTEGER,
    stockout_flag INTEGER,
    demand_forecast NUMERIC(12,2),
    revenue NUMERIC(14,2),
    cogs NUMERIC(14,2),
    gross_profit NUMERIC(14,2),
    gross_margin_pct NUMERIC(10,4),
    forecast_error NUMERIC(12,4),
    absolute_forecast_error NUMERIC(12,4)
);