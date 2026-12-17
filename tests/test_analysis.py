from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import pandas as pd

from src.analysis import DEFAULT_INPUT, load_and_validate, run_pipeline


class SupplyPulsePipelineTests(unittest.TestCase):
    def test_source_data_contract(self) -> None:
        df = load_and_validate(DEFAULT_INPUT)
        self.assertEqual(len(df), 91_250)
        self.assertEqual(df["SKU_ID"].nunique(), 50)
        self.assertEqual(df["Warehouse_ID"].nunique(), 5)
        self.assertEqual(df["Supplier_ID"].nunique(), 10)

    def test_pipeline_outputs_and_reconciliations(self) -> None:
        with TemporaryDirectory() as temp_dir:
            output_dir = Path(temp_dir)
            metrics = run_pipeline(DEFAULT_INPUT, output_dir)

            enriched = pd.read_csv(output_dir / "supply_chain_enriched.csv")
            actions = pd.read_csv(output_dir / "inventory_action_table.csv")
            warehouses = pd.read_csv(output_dir / "warehouse_scorecard.csv")

            self.assertEqual(len(enriched), metrics["records"])
            self.assertAlmostEqual(enriched["Revenue"].sum(), metrics["total_revenue"], places=2)
            expected_actions = sum(
                count
                for action, count in metrics["action_counts"].items()
                if action != "No Immediate Action"
            )
            self.assertEqual(len(actions), expected_actions)
            self.assertEqual(len(warehouses), 5)
            self.assertEqual(int(enriched["Stockout_Flag"].sum()), 0)


if __name__ == "__main__":
    unittest.main()
