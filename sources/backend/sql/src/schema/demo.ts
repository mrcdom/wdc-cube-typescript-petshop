/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 2 (demo control): `demo_meta`, `demo_change` and the triggers that maintain it.
 */
import { CHILD_TABLES, type CollectionName } from 'petshop-backend-domain';
import { LOAD_ORDER } from '../tables';
import { snake } from '../table/table-mapping';
import { C } from './sql-helpers';

/** The expression of a row's key (text) in the change table. */
const KEY_TEXT: Partial<Record<CollectionName, string>> = { stock_levels: `product_id::text || '/' || unit_id::text` };

export const DEMO: string[] = [
  `CREATE TABLE demo_meta (
    id integer NOT NULL PRIMARY KEY CHECK (id = 1),
    anchor date NOT NULL,
    seed_version integer NOT NULL,
    seed_ms integer NOT NULL,
    config jsonb NOT NULL
  )`,
  `CREATE TABLE demo_change (
    collection text ${C} NOT NULL,
    key text ${C} NOT NULL,
    PRIMARY KEY (collection, key)
  )`,
  // one trigger per statement: records the touched keys (the transition tables give the rows); silent during the load
  `CREATE FUNCTION demo_track() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    IF current_setting('petshop.seeding', true) = 'on' THEN
      RETURN NULL;
    END IF;
    IF TG_OP = 'DELETE' THEN
      EXECUTE format('INSERT INTO demo_change (collection, key) SELECT %L, %s FROM old_rows ON CONFLICT DO NOTHING', TG_ARGV[0], TG_ARGV[1]);
    ELSE
      EXECUTE format('INSERT INTO demo_change (collection, key) SELECT %L, %s FROM new_rows ON CONFLICT DO NOTHING', TG_ARGV[0], TG_ARGV[1]);
    END IF;
    RETURN NULL;
  END
  $$`,
  // a child table's rows count as a change of their parent record (`pet_weights` → `pets`, the pet's key)
  ...[
    ...LOAD_ORDER.map((table) => ({ table, collection: table, key: KEY_TEXT[table] ?? 'id::text' })),
    ...CHILD_TABLES.map((child) => ({
      table: child.table,
      collection: child.collection,
      key: `${snake(child.parent)}::text`,
    })),
  ].flatMap(({ table, collection, key }) => {
    const args = `'${collection}', '${key.replaceAll("'", "''")}'`;
    return [
      `CREATE TRIGGER ${table}_track_insert AFTER INSERT ON ${table} REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION demo_track(${args})`,
      `CREATE TRIGGER ${table}_track_update AFTER UPDATE ON ${table} REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION demo_track(${args})`,
      `CREATE TRIGGER ${table}_track_delete AFTER DELETE ON ${table} REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION demo_track(${args})`,
    ];
  }),
];
