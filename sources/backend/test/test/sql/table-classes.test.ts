/*
 * The hand-written `Table` classes (`en_*.ts` of petshop-backend-persistence) against the migrated schema: the
 * framework's `generateTables` writes the classes of the database's catalog, and each table's structure — its columns,
 * their TypeScript types and nullability, the primary key, the sequences its columns own — must be the hand-written
 * class's. A migration that drifts from the classes (a column added, a type or a `NOT NULL` changed) fails here. The
 * hand-written classes keep their documentation; only the structure is compared.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { generateTables } from 'wdc-persistence-sql';
import { backendOn, newStore } from '../support/backends';

/** The persistence's sources, where the hand-written classes are. */
const SOURCES = fileURLToPath(new URL('../../../persistence/src', import.meta.url));

/** The tables with no class: the migrations' own bookkeeping and the demo's change log, written only by SQL of their own. */
const WITHOUT_CLASS = new Set(['schema_migrations', 'demo_change']);

/** A table's structure, as a class declares it. */
interface Structure {
  readonly table: string;
  /** `NAME column: type` (the type's spaces normalized), with ` (primary key)` for a column of the key. */
  readonly columns: readonly string[];
  /** The sequences named. */
  readonly sequences: readonly string[];
}

/** The structure a class's source declares (a generated one, or a hand-written one). */
function structureOf(source: string): Structure | undefined {
  const table = /super\('([^']+)'/.exec(source)?.[1];
  if (table === undefined) return undefined;
  const columns = [...source.matchAll(/readonly (\w+) = this\.column<([^>]*)>\('([^']+)'(, \{ primaryKey: true \})?\)/g)].map(
    ([, field, type, column, key]) => `${field} ${column}: ${type!.replace(/\s+/g, ' ').trim()}${key ? ' (primary key)' : ''}`,
  );
  const sequences = [...source.matchAll(/new Sequence\('([^']+)'/g)].map(([, name]) => name!);
  return { table, columns: columns.sort(), sequences: sequences.sort() };
}

/** The `en_*.ts` files under a folder. */
function handWritten(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? handWritten(join(dir, entry.name)) : /^en_.*\.ts$/.test(entry.name) ? [join(dir, entry.name)] : [],
  );
}

describe('the Table classes', () => {
  it('each table of the migrated schema has its hand-written class, of the structure the generator writes', async () => {
    const backend = backendOn(newStore());
    await backend.ready();
    const { rows } = await backend.executor.query(`SELECT current_schema() AS schema`, []);
    const schema = String(rows[0]!['schema']);
    const generated = new Map<string, Structure>();
    for (const file of await generateTables(backend.executor, { schema, qualify: false })) {
      const structure = structureOf(file.source);
      if (structure) generated.set(structure.table, structure);
    }
    const hand = new Map<string, Structure>();
    for (const path of handWritten(SOURCES)) {
      const structure = structureOf(readFileSync(path, 'utf8'));
      expect(structure, path).toBeDefined();
      expect(hand.has(structure!.table), `${structure!.table}: two classes`).toBe(false);
      hand.set(structure!.table, structure!);
    }
    // every difference at once: a table, then what the class has that the schema has not (-) and the reverse (+)
    const drift: string[] = [];
    for (const table of [...new Set([...hand.keys(), ...generated.keys()])].sort()) {
      const own = hand.get(table);
      const schema = generated.get(table);
      if (!schema) drift.push(`${table}: a class of no table`);
      else if (!own) {
        if (!WITHOUT_CLASS.has(table)) drift.push(`${table}: a table of no class`);
      } else {
        const lines = (a: Structure, b: Structure) =>
          [...a.columns, ...a.sequences.map((s) => `sequence ${s}`)].filter((x) => ![...b.columns, ...b.sequences.map((s) => `sequence ${s}`)].includes(x));
        for (const line of lines(own, schema)) drift.push(`${table}: - ${line}`);
        for (const line of lines(schema, own)) drift.push(`${table}: + ${line}`);
      }
    }
    expect(drift).toEqual([]);
  });
});
