/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 4 (stock totals): the sums of every unit's stock levels stored on the product (`stock_total`,
 * `minimum_total`), kept by the stock levels' writes in the same transaction (`StockLevelRepositoryImpl`). The
 * product list filters and orders every product by them without aggregating the levels (20 000 rows) in each
 * statement.
 *
 * Keeping the totals is not a change of the product: the demo journal (`demo_change`, migration 2) records a
 * product's update only when a column other than the totals changed.
 */

/** Fills the totals of every product from its levels (the migration and the seed loading); 0 without levels. */
export const FILL_STOCK_TOTALS = `UPDATE products p SET stock_total = s.quantity, minimum_total = s.minimum
  FROM (SELECT product_id, sum(quantity)::int AS quantity, sum(minimum)::int AS minimum FROM stock_levels GROUP BY product_id) s
  WHERE s.product_id = p.id`;

/** The statements of migration 4. */
export const STOCK_TOTALS: readonly string[] = [
  `ALTER TABLE products ADD COLUMN stock_total integer NOT NULL DEFAULT 0, ADD COLUMN minimum_total integer NOT NULL DEFAULT 0`,
  FILL_STOCK_TOTALS,
  // the update of the products journals the rows whose columns other than the totals changed (old and new rows)
  `CREATE FUNCTION demo_track_update_except() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    IF current_setting('petshop.seeding', true) = 'on' THEN
      RETURN NULL;
    END IF;
    EXECUTE format(
      'INSERT INTO demo_change (collection, key) SELECT %L, %s FROM new_rows n WHERE NOT EXISTS ('
        || 'SELECT 1 FROM old_rows o WHERE o.id = n.id AND to_jsonb(o) - %L::text[] = to_jsonb(n) - %L::text[]) ON CONFLICT DO NOTHING',
      TG_ARGV[0], TG_ARGV[1], TG_ARGV[2], TG_ARGV[2]);
    RETURN NULL;
  END
  $$`,
  `DROP TRIGGER products_track_update ON products`,
  `CREATE TRIGGER products_track_update AFTER UPDATE ON products REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows
    FOR EACH STATEMENT EXECUTE FUNCTION demo_track_update_except('products', 'n.id::text', '{stock_total,minimum_total}')`,
];
