/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 2 (controle da demonstração): `demo_meta`, `demo_change` e os gatilhos que a mantêm.
 */
import type { CollectionName } from 'petshop-backend-domain';
import { LOAD_ORDER } from '../tables';
import { C } from './sql-helpers';

/** A expressão da chave de uma linha (texto) na tabela de alterações. */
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
  // um gatilho por comando: grava as chaves tocadas (as tabelas de transição dão as linhas); calado na carga
  `CREATE FUNCTION demo_track() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    IF current_setting('petshop.seeding', true) = 'on' THEN
      RETURN NULL;
    END IF;
    IF TG_OP = 'DELETE' THEN
      EXECUTE format('INSERT INTO demo_change (collection, key) SELECT %L, %s FROM old_rows ON CONFLICT DO NOTHING', TG_TABLE_NAME, TG_ARGV[0]);
    ELSE
      EXECUTE format('INSERT INTO demo_change (collection, key) SELECT %L, %s FROM new_rows ON CONFLICT DO NOTHING', TG_TABLE_NAME, TG_ARGV[0]);
    END IF;
    RETURN NULL;
  END
  $$`,
  ...LOAD_ORDER.flatMap((table) => {
    const key = (KEY_TEXT[table] ?? 'id::text').replaceAll("'", "''");
    return [
      `CREATE TRIGGER ${table}_track_insert AFTER INSERT ON ${table} REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION demo_track('${key}')`,
      `CREATE TRIGGER ${table}_track_update AFTER UPDATE ON ${table} REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION demo_track('${key}')`,
      `CREATE TRIGGER ${table}_track_delete AFTER DELETE ON ${table} REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION demo_track('${key}')`,
    ];
  }),
];
