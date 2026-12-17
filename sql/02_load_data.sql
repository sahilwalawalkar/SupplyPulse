-- Run from the repository root with psql after 01_create_schema.sql.
-- \copy reads the CSV from the client machine and preserves the file's column order.

\copy supply_chain_enriched FROM 'data/processed/supply_chain_enriched.csv' WITH (FORMAT csv, HEADER true);

ANALYZE supply_chain_enriched;
