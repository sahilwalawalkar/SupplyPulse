-- ============================================================
-- SupplyPulse: Supply Chain & Inventory Analytics
-- File: 03_business_queries.sql
-- Purpose: Business analysis using PostgreSQL
-- ============================================================


-- ============================================================
-- 1. DATA VALIDATION
-- ============================================================

-- Check total number of records
SELECT COUNT(*) AS total_records
FROM supply_chain_enriched;


-- Check date range
SELECT
    MIN(date) AS start_date,
    MAX(date) AS end_date
FROM supply_chain_enriched;


-- Check key business dimensions
SELECT
    COUNT(DISTINCT sku_id) AS total_skus,
    COUNT(DISTINCT warehouse_id) AS total_warehouses,
    COUNT(DISTINCT supplier_id) AS total_suppliers,
    COUNT(DISTINCT region) AS total_regions
FROM supply_chain_enriched;

-- ============================================================
-- 2. EXECUTIVE BUSINESS PERFORMANCE
-- ============================================================

-- Overall commercial performance
SELECT
    SUM(units_sold) AS total_units_sold,
    ROUND(SUM(revenue), 2) AS total_revenue,
    ROUND(SUM(cogs), 2) AS total_cogs,
    ROUND(SUM(gross_profit), 2) AS total_gross_profit,
    ROUND(
        (SUM(gross_profit) / NULLIF(SUM(revenue), 0)) * 100,
        2
    ) AS gross_margin_pct
FROM supply_chain_enriched;

-- ============================================================
-- 3. MONTHLY PERFORMANCE & MONTH-OVER-MONTH GROWTH
-- ============================================================

WITH monthly_sales AS (
    SELECT
        DATE_TRUNC('month', date)::DATE AS month,
        SUM(units_sold) AS units_sold,
        ROUND(SUM(revenue), 2) AS revenue,
        ROUND(SUM(gross_profit), 2) AS gross_profit
    FROM supply_chain_enriched
    GROUP BY DATE_TRUNC('month', date)
),

monthly_growth AS (
    SELECT
        month,
        units_sold,
        revenue,
        gross_profit,
        LAG(revenue) OVER (ORDER BY month) AS previous_month_revenue
    FROM monthly_sales
)

SELECT
    month,
    units_sold,
    revenue,
    gross_profit,
    ROUND(
        ((revenue - previous_month_revenue)
        / NULLIF(previous_month_revenue, 0)) * 100,
        2
    ) AS revenue_mom_growth_pct
FROM monthly_growth
ORDER BY month;

-- ============================================================
-- 4. WAREHOUSE PERFORMANCE & RANKING
-- ============================================================

WITH warehouse_performance AS (
    SELECT
        warehouse_id,
        SUM(units_sold) AS total_units_sold,
        ROUND(SUM(revenue), 2) AS total_revenue,
        ROUND(SUM(gross_profit), 2) AS total_gross_profit,

        ROUND(
            (SUM(gross_profit) / NULLIF(SUM(revenue), 0)) * 100,
            2
        ) AS gross_margin_pct

    FROM supply_chain_enriched
    GROUP BY warehouse_id
)

SELECT
    warehouse_id,
    total_units_sold,
    total_revenue,
    total_gross_profit,
    gross_margin_pct,

    RANK() OVER (
        ORDER BY total_revenue DESC
    ) AS revenue_rank,

    RANK() OVER (
        ORDER BY gross_margin_pct DESC
    ) AS margin_rank

FROM warehouse_performance
ORDER BY revenue_rank;

-- ============================================================
-- 5. SUPPLIER PERFORMANCE
-- ============================================================

WITH supplier_performance AS (
    SELECT
        supplier_id,
        COUNT(*) AS total_records,
        COUNT(DISTINCT sku_id) AS skus_supported,
        ROUND(AVG(supplier_lead_time_days), 2) AS avg_lead_time_days,
        SUM(units_sold) AS total_units_sold,
        ROUND(SUM(revenue), 2) AS total_revenue,
        ROUND(SUM(gross_profit), 2) AS total_gross_profit
    FROM supply_chain_enriched
    GROUP BY supplier_id
)

SELECT
    supplier_id,
    skus_supported,
    avg_lead_time_days,
    total_units_sold,
    total_revenue,
    total_gross_profit,

    RANK() OVER (
        ORDER BY avg_lead_time_days ASC
    ) AS lead_time_rank,

    RANK() OVER (
        ORDER BY total_revenue DESC
    ) AS revenue_rank

FROM supplier_performance
ORDER BY lead_time_rank;

-- ============================================================
-- 6. DEMAND FORECAST ACCURACY
-- ============================================================

-- Overall forecast accuracy using WAPE
SELECT
    SUM(units_sold) AS actual_demand,
    ROUND(SUM(demand_forecast), 2) AS forecast_demand,
    ROUND(SUM(absolute_forecast_error), 2) AS total_absolute_error,

    ROUND(
        (
            SUM(absolute_forecast_error)
            / NULLIF(SUM(units_sold), 0)
        ) * 100,
        2
    ) AS wape_pct

FROM supply_chain_enriched;

-- SKU-level forecast accuracy
WITH sku_forecast_accuracy AS (
    SELECT
        sku_id,
        SUM(units_sold) AS actual_demand,
        ROUND(SUM(demand_forecast), 2) AS forecast_demand,
        ROUND(SUM(absolute_forecast_error), 2) AS absolute_error,

        ROUND(
            (
                SUM(absolute_forecast_error)
                / NULLIF(SUM(units_sold), 0)
            ) * 100,
            2
        ) AS wape_pct

    FROM supply_chain_enriched
    GROUP BY sku_id
)

SELECT
    sku_id,
    actual_demand,
    forecast_demand,
    absolute_error,
    wape_pct,

    RANK() OVER (
        ORDER BY wape_pct DESC
    ) AS forecast_error_rank

FROM sku_forecast_accuracy
ORDER BY forecast_error_rank
LIMIT 10;

-- ============================================================
-- 7. INVENTORY RISK & DAYS OF SUPPLY
-- ============================================================

WITH latest_inventory AS (
    SELECT
        sku_id,
        warehouse_id,
        supplier_id,
        inventory_level,
        reorder_point,
        supplier_lead_time_days,
        unit_cost
    FROM supply_chain_enriched
    WHERE date = (
        SELECT MAX(date)
        FROM supply_chain_enriched
    )
),

demand_30d AS (
    SELECT
        sku_id,
        warehouse_id,
        SUM(units_sold) AS units_sold_30d,
        ROUND(SUM(units_sold) / 30.0, 2) AS avg_daily_demand_30d
    FROM supply_chain_enriched
    WHERE date > (
        SELECT MAX(date) - INTERVAL '30 days'
        FROM supply_chain_enriched
    )
    GROUP BY
        sku_id,
        warehouse_id
),

inventory_metrics AS (
    SELECT
        i.sku_id,
        i.warehouse_id,
        i.supplier_id,
        i.inventory_level,
        i.reorder_point,
        i.supplier_lead_time_days,
        d.avg_daily_demand_30d,

        ROUND(
            i.inventory_level /
            NULLIF(d.avg_daily_demand_30d, 0),
            2
        ) AS days_of_supply

    FROM latest_inventory i

    JOIN demand_30d d
        ON i.sku_id = d.sku_id
        AND i.warehouse_id = d.warehouse_id
)

SELECT
    sku_id,
    warehouse_id,
    supplier_id,
    inventory_level,
    reorder_point,
    avg_daily_demand_30d,
    days_of_supply,
    supplier_lead_time_days,

    ROUND(
        days_of_supply - supplier_lead_time_days,
        2
    ) AS lead_time_coverage_gap,

    CASE
        WHEN days_of_supply < supplier_lead_time_days
            THEN 'At Risk'

        WHEN days_of_supply - supplier_lead_time_days <= 7
            THEN 'Low Buffer'

        ELSE 'Healthy'
    END AS inventory_risk

FROM inventory_metrics

ORDER BY
    lead_time_coverage_gap ASC;


    WITH latest_inventory AS (
    SELECT
        sku_id,
        warehouse_id,
        supplier_id,
        inventory_level,
        reorder_point,
        supplier_lead_time_days
    FROM supply_chain_enriched
    WHERE date = (
        SELECT MAX(date)
        FROM supply_chain_enriched
    )
),

demand_30d AS (
    SELECT
        sku_id,
        warehouse_id,
        ROUND(SUM(units_sold) / 30.0, 2) AS avg_daily_demand_30d
    FROM supply_chain_enriched
    WHERE date > (
        SELECT MAX(date) - INTERVAL '30 days'
        FROM supply_chain_enriched
    )
    GROUP BY
        sku_id,
        warehouse_id
),

inventory_metrics AS (
    SELECT
        i.sku_id,
        i.warehouse_id,
        i.supplier_id,
        i.inventory_level,
        i.reorder_point,
        i.supplier_lead_time_days,
        d.avg_daily_demand_30d,

        ROUND(
            i.inventory_level /
            NULLIF(d.avg_daily_demand_30d, 0),
            2
        ) AS days_of_supply

    FROM latest_inventory i
    JOIN demand_30d d
        ON i.sku_id = d.sku_id
        AND i.warehouse_id = d.warehouse_id
),

risk_classification AS (
    SELECT
        *,
        CASE
            WHEN days_of_supply < supplier_lead_time_days
                THEN 'At Risk'
            WHEN days_of_supply - supplier_lead_time_days <= 7
                THEN 'Low Buffer'
            ELSE 'Healthy'
        END AS inventory_risk
    FROM inventory_metrics
)

SELECT
    inventory_risk,
    COUNT(*) AS position_count
FROM risk_classification
GROUP BY inventory_risk
ORDER BY position_count;

-- ============================================================
-- 8. REORDER POLICY MISMATCH
-- ============================================================

WITH latest_inventory AS (
    SELECT
        sku_id,
        warehouse_id,
        supplier_id,
        inventory_level,
        reorder_point,
        supplier_lead_time_days
    FROM supply_chain_enriched
    WHERE date = (
        SELECT MAX(date)
        FROM supply_chain_enriched
    )
),

demand_30d AS (
    SELECT
        sku_id,
        warehouse_id,
        ROUND(SUM(units_sold) / 30.0, 2) AS avg_daily_demand_30d
    FROM supply_chain_enriched
    WHERE date > (
        SELECT MAX(date) - INTERVAL '30 days'
        FROM supply_chain_enriched
    )
    GROUP BY
        sku_id,
        warehouse_id
),

inventory_metrics AS (
    SELECT
        i.sku_id,
        i.warehouse_id,
        i.supplier_id,
        i.inventory_level,
        i.reorder_point,
        i.supplier_lead_time_days,
        d.avg_daily_demand_30d,

        ROUND(
            i.inventory_level /
            NULLIF(d.avg_daily_demand_30d, 0),
            2
        ) AS days_of_supply

    FROM latest_inventory i
    JOIN demand_30d d
        ON i.sku_id = d.sku_id
        AND i.warehouse_id = d.warehouse_id
)

SELECT
    sku_id,
    warehouse_id,
    supplier_id,
    inventory_level,
    reorder_point,
    avg_daily_demand_30d,
    days_of_supply,
    supplier_lead_time_days,

    ROUND(
        days_of_supply - supplier_lead_time_days,
        2
    ) AS lead_time_coverage_gap,

    CASE
        WHEN inventory_level <= reorder_point
            THEN 'Reorder Triggered'
        ELSE 'Above Reorder Point'
    END AS reorder_status,

    CASE
        WHEN
            days_of_supply < supplier_lead_time_days
            AND inventory_level > reorder_point
        THEN 'Review'
        ELSE 'No Issue'
    END AS policy_mismatch

FROM inventory_metrics
ORDER BY lead_time_coverage_gap ASC;

-- ============================================================
-- 9. EXCESS INVENTORY OPPORTUNITY
-- ============================================================

WITH latest_inventory AS (
    SELECT
        sku_id,
        warehouse_id,
        supplier_id,
        inventory_level,
        supplier_lead_time_days,
        unit_cost
    FROM supply_chain_enriched
    WHERE date = (
        SELECT MAX(date)
        FROM supply_chain_enriched
    )
),

demand_30d AS (
    SELECT
        sku_id,
        warehouse_id,
        ROUND(SUM(units_sold) / 30.0, 2) AS avg_daily_demand_30d
    FROM supply_chain_enriched
    WHERE date > (
        SELECT MAX(date) - INTERVAL '30 days'
        FROM supply_chain_enriched
    )
    GROUP BY
        sku_id,
        warehouse_id
),

inventory_metrics AS (
    SELECT
        i.sku_id,
        i.warehouse_id,
        i.supplier_id,
        i.inventory_level,
        i.unit_cost,
        i.supplier_lead_time_days,
        d.avg_daily_demand_30d,

        ROUND(
            i.inventory_level /
            NULLIF(d.avg_daily_demand_30d, 0),
            2
        ) AS days_of_supply

    FROM latest_inventory i
    JOIN demand_30d d
        ON i.sku_id = d.sku_id
        AND i.warehouse_id = d.warehouse_id
),

excess_candidates AS (
    SELECT
        *,
        ROUND(
            days_of_supply - supplier_lead_time_days,
            2
        ) AS lead_time_coverage_gap,

        ROUND(
            avg_daily_demand_30d * 35,
            2
        ) AS target_inventory_35d

    FROM inventory_metrics
)

SELECT
    sku_id,
    warehouse_id,
    supplier_id,
    inventory_level,
    avg_daily_demand_30d,
    days_of_supply,
    supplier_lead_time_days,
    lead_time_coverage_gap,
    target_inventory_35d,

    ROUND(
        GREATEST(
            inventory_level - target_inventory_35d,
            0
        ),
        2
    ) AS estimated_excess_units,

    ROUND(
        GREATEST(
            inventory_level - target_inventory_35d,
            0
        ) * unit_cost,
        2
    ) AS estimated_excess_value

FROM excess_candidates

WHERE
    days_of_supply > 35
    AND lead_time_coverage_gap > 21

ORDER BY estimated_excess_value DESC;

-- ============================================================
-- 10. EXCESS INVENTORY BY WAREHOUSE
-- ============================================================

WITH latest_inventory AS (
    SELECT
        sku_id,
        warehouse_id,
        inventory_level,
        supplier_lead_time_days,
        unit_cost
    FROM supply_chain_enriched
    WHERE date = (
        SELECT MAX(date)
        FROM supply_chain_enriched
    )
),

demand_30d AS (
    SELECT
        sku_id,
        warehouse_id,
        SUM(units_sold) / 30.0 AS avg_daily_demand_30d
    FROM supply_chain_enriched
    WHERE date > (
        SELECT MAX(date) - INTERVAL '30 days'
        FROM supply_chain_enriched
    )
    GROUP BY
        sku_id,
        warehouse_id
),

inventory_metrics AS (
    SELECT
        i.*,
        d.avg_daily_demand_30d,

        i.inventory_level /
        NULLIF(d.avg_daily_demand_30d, 0)
            AS days_of_supply

    FROM latest_inventory i

    JOIN demand_30d d
        ON i.sku_id = d.sku_id
        AND i.warehouse_id = d.warehouse_id
),

excess_inventory AS (
    SELECT
        *,

        GREATEST(
            inventory_level - (avg_daily_demand_30d * 35),
            0
        ) AS estimated_excess_units

    FROM inventory_metrics

    WHERE
        days_of_supply > 35
        AND
        days_of_supply - supplier_lead_time_days > 21
)

SELECT
    warehouse_id,

    COUNT(*) AS excess_positions,

    ROUND(
        SUM(estimated_excess_units),
        2
    ) AS estimated_excess_units,

    ROUND(
        SUM(estimated_excess_units * unit_cost),
        2
    ) AS estimated_excess_value

FROM excess_inventory

GROUP BY warehouse_id

ORDER BY estimated_excess_value DESC;

-- ============================================================
-- 11. INVENTORY ACTION PRIORITIZATION
-- ============================================================

WITH latest_inventory AS (
    SELECT
        sku_id,
        warehouse_id,
        supplier_id,
        inventory_level,
        reorder_point,
        supplier_lead_time_days,
        unit_cost
    FROM supply_chain_enriched
    WHERE date = (
        SELECT MAX(date)
        FROM supply_chain_enriched
    )
),

demand_30d AS (
    SELECT
        sku_id,
        warehouse_id,
        SUM(units_sold) / 30.0 AS avg_daily_demand_30d
    FROM supply_chain_enriched
    WHERE date > (
        SELECT MAX(date) - INTERVAL '30 days'
        FROM supply_chain_enriched
    )
    GROUP BY
        sku_id,
        warehouse_id
),

inventory_metrics AS (
    SELECT
        i.sku_id,
        i.warehouse_id,
        i.supplier_id,
        i.inventory_level,
        i.reorder_point,
        i.supplier_lead_time_days,
        i.unit_cost,
        d.avg_daily_demand_30d,

        i.inventory_level /
        NULLIF(d.avg_daily_demand_30d, 0)
            AS days_of_supply

    FROM latest_inventory i

    JOIN demand_30d d
        ON i.sku_id = d.sku_id
        AND i.warehouse_id = d.warehouse_id
),

action_logic AS (
    SELECT
        *,

        days_of_supply - supplier_lead_time_days
            AS lead_time_coverage_gap,

        inventory_level * unit_cost
            AS inventory_value

    FROM inventory_metrics
)

SELECT
    sku_id,
    warehouse_id,
    supplier_id,
    inventory_level,
    ROUND(inventory_value, 2) AS inventory_value,
    ROUND(avg_daily_demand_30d, 2) AS avg_daily_demand_30d,
    ROUND(days_of_supply, 2) AS days_of_supply,
    supplier_lead_time_days,
    ROUND(lead_time_coverage_gap, 2) AS lead_time_coverage_gap,
    reorder_point,

    CASE
        WHEN inventory_level <= reorder_point
            THEN 'Reorder Triggered'
        ELSE 'Above Reorder Point'
    END AS reorder_status,

    CASE
        WHEN
            lead_time_coverage_gap < 0
            AND inventory_level > reorder_point
        THEN 'Review'
        ELSE 'No Issue'
    END AS policy_mismatch,

    CASE
        WHEN lead_time_coverage_gap < 0
            THEN 'Replenishment Review'

        WHEN
            days_of_supply > 35
            AND lead_time_coverage_gap > 21
            THEN 'Excess Inventory Review'

        WHEN
            lead_time_coverage_gap BETWEEN 0 AND 7
            THEN 'Monitor'

        ELSE 'No Immediate Action'
    END AS recommended_action

FROM action_logic

ORDER BY
    CASE
        WHEN lead_time_coverage_gap < 0 THEN 1
        WHEN days_of_supply > 35
             AND lead_time_coverage_gap > 21 THEN 2
        WHEN lead_time_coverage_gap BETWEEN 0 AND 7 THEN 3
        ELSE 4
    END,
    lead_time_coverage_gap ASC;

    -- ============================================================
-- 12. INVENTORY ACTION SUMMARY
-- ============================================================

WITH latest_inventory AS (
    SELECT
        sku_id,
        warehouse_id,
        inventory_level,
        supplier_lead_time_days
    FROM supply_chain_enriched
    WHERE date = (
        SELECT MAX(date)
        FROM supply_chain_enriched
    )
),

demand_30d AS (
    SELECT
        sku_id,
        warehouse_id,
        SUM(units_sold) / 30.0 AS avg_daily_demand_30d
    FROM supply_chain_enriched
    WHERE date > (
        SELECT MAX(date) - INTERVAL '30 days'
        FROM supply_chain_enriched
    )
    GROUP BY sku_id, warehouse_id
),

inventory_metrics AS (
    SELECT
        i.*,
        i.inventory_level /
        NULLIF(d.avg_daily_demand_30d, 0) AS days_of_supply
    FROM latest_inventory i
    JOIN demand_30d d
        ON i.sku_id = d.sku_id
        AND i.warehouse_id = d.warehouse_id
),

actions AS (
    SELECT
        *,
        days_of_supply - supplier_lead_time_days
            AS lead_time_coverage_gap,

        CASE
            WHEN days_of_supply - supplier_lead_time_days < 0
                THEN 'Replenishment Review'

            WHEN days_of_supply > 35
                 AND days_of_supply - supplier_lead_time_days > 21
                THEN 'Excess Inventory Review'

            WHEN days_of_supply - supplier_lead_time_days
                 BETWEEN 0 AND 7
                THEN 'Monitor'

            ELSE 'No Immediate Action'
        END AS recommended_action

    FROM inventory_metrics
)

SELECT
    recommended_action,
    COUNT(*) AS position_count,

    ROUND(
        COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (),
        2
    ) AS pct_of_positions

FROM actions

GROUP BY recommended_action
ORDER BY position_count;