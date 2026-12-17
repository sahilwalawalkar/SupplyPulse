import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_JS = ROOT / "docs" / "assets" / "data.js"
SUMMARY = ROOT / "data" / "processed" / "executive_summary.json"
ACTIONS = ["Replenishment Review", "Monitor", "Excess Inventory Review", "No Immediate Action"]


class DashboardDataTests(unittest.TestCase):
    """The live dashboard's embedded data must reconcile with the pipeline outputs."""

    @classmethod
    def setUpClass(cls) -> None:
        text = DATA_JS.read_text(encoding="utf-8").strip()
        cls.data = json.loads(text[len("window.SP_DATA = "):].rstrip(";"))
        cls.summary = json.loads(SUMMARY.read_text(encoding="utf-8"))

    def test_sales_totals_match_pipeline(self) -> None:
        sales = self.data["sales"]  # [month, warehouse, supplier, promo, rows, units, revenue, cogs, forecast, abs_error]
        self.assertEqual(sum(r[4] for r in sales), self.summary["records"])
        self.assertEqual(sum(r[5] for r in sales), self.summary["total_units_sold"])
        self.assertAlmostEqual(sum(r[6] for r in sales), self.summary["total_revenue"], delta=1.0)
        wape = sum(r[9] for r in sales) / sum(r[5] for r in sales) * 100
        self.assertAlmostEqual(wape, self.summary["wape_pct"], places=1)

    def test_inventory_positions_match_pipeline(self) -> None:
        inv = self.data["inv"]  # [sku, warehouse, supplier, units, value, demand, dos, lead_time, gap, action, unit_cost, triggered]
        self.assertEqual(len(inv), 250)
        self.assertAlmostEqual(sum(r[4] for r in inv), self.summary["latest_inventory_value"], delta=1.0)
        counts = {name: sum(1 for r in inv if r[9] == i) for i, name in enumerate(ACTIONS)}
        self.assertEqual(counts, self.summary["action_counts"])


if __name__ == "__main__":
    unittest.main()
