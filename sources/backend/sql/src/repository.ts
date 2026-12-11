/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The SQL repository, shared by the 21 collections, over the wdc-framework-sql typed model (`Table`/`Column`,
 * `select`, `insertInto`, `update`, `deleteFrom`) and the `CriterionTranslator`. The rules every backend follows are
 * in `petshop-backend-domain/src/repositories.ts`; the behavioral reference is the in-memory repository:
 *
 * - **Order:** without `orderBy` (the core requests none), the table's: `ORDER BY` the key (the sequence yields
 *   increasing ids, like memory's insertion order); for species, the `pos` column (identity).
 * - **Language:** the stored row has the translation columns; the entity comes out in the context's language
 *   (`localize`) and writes go through `delocalize`, as in memory. The translatable-text criterion compares
 *   `COALESCE(NULLIF(name_pt, ''), name)` (the language column, if filled; otherwise the default one).
 * - **Writing:** `update` merges with the stored row and writes the whole row; `save` inserts or replaces by key and
 *   rereads the row; `create` takes the next value of the table's sequence. A record field without a column is an
 *   error (memory would keep any field; here it would be silently lost).
 * - **Lists in child tables** (`CHILD_LISTS`): read as a JSON array by a correlated subquery; written by deleting the
 *   record's child rows and inserting the list again; deleted before the record.
 *
 * TEMPORARY: the bridge for the subjects not converted yet to the framework pattern (plan-repositories, phase 2);
 * the converted ones have their `XxxRepositoryImpl`.
 */
import { childRowsOf, delocalize, localize, type CollectionName, type Collections, type Locale, type PetshopRepository } from 'petshop-backend-domain';
import { InvalidRequestException, ReadOnlyRepository, RowCap, type Criteria, type Page } from 'wdc-framework-domain';
import {
  deleteFrom,
  fetchCount,
  insertInto,
  nextval,
  noCondition,
  select,
  selectCount,
  update,
  type Column,
  type Condition,
  type SqlExecutor,
} from 'wdc-framework-sql';
import { readExpr, toColumn } from './column-values';
import { conditions, ordering } from './sql-conditions';
import { checkColumns, keyCondition, storedOf, type Stored } from './stored-row';
import { insertChildRows } from './table/child-rows';
import { TABLES, type PetshopTable, type TableMapping } from './tables';

const ALIAS = 't';

/**
 * A collection's repository. `E` is the entity as the context sees it; `K`, the interface key (the `id`, except for
 * stock: `{ productId, unitId }`).
 */
export class SqlRepository<N extends CollectionName, E extends object, C extends Criteria, K> implements PetshopRepository<E, C, K> {
  readonly #map: TableMapping;

  constructor(
    readonly name: N,
    readonly executor: SqlExecutor,
    readonly locale: Locale,
  ) {
    this.#map = TABLES[name];
  }

  // :: Reading

  /** The stored record → the entity in the context's language. */
  #entity(stored: Stored): E {
    return localize(this.name, stored as unknown as Collections[N], this.locale) as unknown as E;
  }

  #conditions(t: PetshopTable, criteria: Criteria): Condition {
    return conditions(this.name, this.locale, t, criteria);
  }

  async #rows(criteria: Criteria, offset = 0, limit = 0): Promise<Stored[]> {
    const t = this.#map.as(ALIAS);
    const query = select(...this.#map.specs.map((s) => readExpr(t, s).as(s.column)))
      .from(t)
      .where(this.#conditions(t, criteria))
      .orderBy(ordering(this.name, t, criteria));
    if (limit > 0) query.limit(limit);
    if (offset > 0) query.offset(offset);
    return (await query.fetch(this.executor)).map((row) => storedOf(this.#map, row));
  }

  /** The interface key as a record: the `id`, or the composite key's fields. */
  #keyRecord(id: K): Record<string, unknown> {
    return typeof id === 'object' && id !== null ? (id as Record<string, unknown>) : { id };
  }

  async #storedByKey(source: Record<string, unknown>): Promise<Stored | null> {
    const t = this.#map.as(ALIAS);
    const rows = await select(...this.#map.specs.map((s) => readExpr(t, s).as(s.column)))
      .from(t)
      .where(keyCondition(this.name, this.#map, t, source))
      .fetch(this.executor);
    return rows[0] ? storedOf(this.#map, rows[0]) : null;
  }

  async count(criteria: C): Promise<number> {
    const t = this.#map.as(ALIAS);
    return fetchCount(this.executor, selectCount().from(t).where(this.#conditions(t, criteria)));
  }

  async fetch(criteria: C, offset = 0, limit = 0): Promise<E[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const rows = await this.#rows(criteria, offset, queryLimit);
    return RowCap.fetched(
      limit,
      rows.map((row) => this.#entity(row)),
    );
  }

  fetchPage(criteria: C, page: number, pageSize: number): Promise<Page<E>> {
    return ReadOnlyRepository.fetchPage(this, criteria, page, pageSize);
  }

  async fetchById(id: K): Promise<E | null> {
    const stored = await this.#storedByKey(this.#keyRecord(id));
    return stored ? this.#entity(stored) : null;
  }

  async list(criteria: C): Promise<E[]> {
    return (await this.#rows(criteria)).map((row) => this.#entity(row));
  }

  /** The projection is the whole entity (see the core): the value is ignored. */
  newProjection(): E {
    return {} as E;
  }

  // :: Writing

  async #insert(record: Record<string, unknown>): Promise<void> {
    checkColumns(this.name, this.#map, record);
    const statement = insertInto(this.#map.table);
    for (const spec of this.#map.specs) {
      if (spec.child) continue;
      const value = record[spec.field];
      // a missing key gets the column default (the sequence)
      if (spec.key && (value === undefined || value === null)) continue;
      statement.set(this.#map.table.cols[spec.column] as Column<unknown>, toColumn(spec, value));
    }
    await statement.execute(this.executor);
    await this.#writeChildren(record, false);
  }

  /** Writes the record's lists to their child tables (on update, replacing the rows the record had). */
  async #writeChildren(record: Record<string, unknown>, replace: boolean): Promise<void> {
    for (const child of this.#map.children) {
      if (replace) {
        const c = child.table;
        await deleteFrom(c).where(c.cols[child.parentColumn]!.eq(record['id'])).execute(this.executor);
      }
      await insertChildRows(this.executor, child, childRowsOf(child.list, record['id'], record));
    }
  }

  async #update(record: Record<string, unknown>): Promise<boolean> {
    checkColumns(this.name, this.#map, record);
    const t = this.#map.table;
    const statement = update(t);
    for (const spec of this.#map.specs) {
      if (spec.key || spec.child) continue;
      statement.set(t.cols[spec.column] as Column<unknown>, toColumn(spec, record[spec.field]));
    }
    statement.where(keyCondition(this.name, this.#map, t, record));
    const updated = (await statement.execute(this.executor)) > 0;
    if (updated) await this.#writeChildren(record, true);
    return updated;
  }

  async insert(bean: E): Promise<boolean> {
    const record = { ...bean } as Record<string, unknown>;
    if (this.#map.sequence && (record['id'] === undefined || record['id'] === 0)) record['id'] = await nextval(this.executor, this.#map.sequence);
    await this.#insert(delocalize(this.name, record as unknown as Collections[N], undefined, this.locale) as unknown as Record<string, unknown>);
    return true;
  }

  async update(newBean: E): Promise<boolean> {
    const stored = await this.#storedByKey(newBean as Record<string, unknown>);
    if (!stored) return false;
    const seen = localize(this.name, stored as unknown as Collections[N], this.locale);
    const merged = { ...seen, ...newBean } as unknown as Collections[N];
    return this.#update(delocalize(this.name, merged, stored as unknown as Collections[N], this.locale) as unknown as Record<string, unknown>);
  }

  async insertOrUpdate(newBean: E, oldBean?: E | null): Promise<boolean> {
    return oldBean == null ? this.insert(newBean) : this.update(newBean);
  }

  async delete(criteria: C): Promise<number> {
    const t = this.#map.table;
    const where = this.#conditions(t, criteria);
    for (const child of this.#map.children) {
      const c = child.table;
      await deleteFrom(c)
        .where(
          c.cols[child.parentColumn]!.in(
            select(t.cols['id']!)
              .from(t)
              .where(where ?? noCondition()),
          ),
        )
        .execute(this.executor);
    }
    return deleteFrom(t)
      .where(where ?? noCondition())
      .execute(this.executor);
  }

  async save(bean: E): Promise<E> {
    const source = bean as Record<string, unknown>;
    const stored = await this.#storedByKey(source);
    const record = delocalize(this.name, bean as unknown as Collections[N], (stored ?? undefined) as unknown as Collections[N] | undefined, this.locale);
    if (stored) await this.#update(record as unknown as Record<string, unknown>);
    else await this.#insert(record as unknown as Record<string, unknown>);
    return this.#entity((await this.#storedByKey(source))!);
  }

  async create(fields: Omit<E, 'id'>): Promise<E> {
    const sequence = this.#map.sequence;
    if (!sequence) throw new InvalidRequestException(`${this.name}: no sequence`);
    return this.save({ ...fields, id: await nextval(this.executor, sequence) } as unknown as E);
  }
}
