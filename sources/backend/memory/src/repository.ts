/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The generic in-memory repository: the criteria and the order through the collection's query (`MemoryQuery`, see
 * `queries/build-queries.ts`) over the records with their lists (`AssembledSource`), the rows through the
 * `MemoryTable`s (writes tracked by the transaction; the lists split into their child tables) and the per-language
 * view through the core's rules (`localize`/`delocalize`). The rules every backend follows are in
 * `petshop-backend-domain/src/repositories.ts`.
 *
 * TEMPORARY: the bridge for the subjects not converted yet to the framework pattern (plan-repositories, phase 2);
 * the converted ones have their `XxxRepositoryImpl`.
 */
import {
  CHILD_LISTS,
  delocalize,
  keyOf,
  localize,
  type CollectionName,
  type Collections,
  type Key,
  type Locale,
  type PetshopRepository,
} from 'petshop-backend-domain';
import { InvalidRequestException, ReadOnlyRepository, RowCap, type Criteria, type Page } from 'wdc-framework-domain';
import { cloneRow, type MemoryQuery, type MemoryTable } from 'wdc-framework-memory';
import { deleteChildren, storeRecord, type AssembledSource } from './assembled-source';
import type { MemoryDb, StoredRow } from './tables';

/** What a repository of collection `N` uses. */
export interface RepositorySpec<N extends CollectionName> {
  readonly name: N;
  readonly db: MemoryDb;
  /** The stored rows (without the lists). */
  readonly table: MemoryTable<StoredRow<N>, Key>;
  /** The records with their lists. */
  readonly source: AssembledSource<N>;
  readonly query: MemoryQuery<Collections[N], Collections[N]>;
  readonly locale: Locale;
}

/**
 * Repository of a collection. `E` is the entity as the context sees it; `K`, the interface key (the table's, except
 * for stock: see `StockLevelRepository`).
 */
export class MemoryRepository<N extends CollectionName, E extends object, C extends Criteria, K> implements PetshopRepository<E, C, K> {
  constructor(
    protected readonly spec: RepositorySpec<N>,
    /** Interface key → table key. */
    protected readonly tableKey: (key: K) => Key = (key) => key as Key,
  ) {}

  /** The entity of a stored row: a copy, in the context's language. */
  protected entity(row: Readonly<Collections[N]>): E {
    return localize(this.spec.name, cloneRow(row as Collections[N]), this.spec.locale) as unknown as E;
  }

  async count(criteria: C): Promise<number> {
    return this.spec.query.count(criteria);
  }

  async fetch(criteria: C, offset = 0, limit = 0): Promise<E[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const rows = this.spec.query.rows(criteria).slice(offset, offset + queryLimit);
    return RowCap.fetched(
      limit,
      rows.map((row) => this.entity(row)),
    );
  }

  fetchPage(criteria: C, page: number, pageSize: number): Promise<Page<E>> {
    return ReadOnlyRepository.fetchPage(this, criteria, page, pageSize);
  }

  async fetchById(id: K): Promise<E | null> {
    const row = this.spec.source.get(this.tableKey(id));
    return row ? this.entity(row) : null;
  }

  async list(criteria: C): Promise<E[]> {
    return this.spec.query.rows(criteria).map((row) => this.entity(row));
  }

  /** Version stamp: the table (shared by the contexts) and its version (changes on every write). */
  version(): { owner: object; version: number } {
    // the lists are in child tables: their writes count too (every version only grows, so the sum does as well)
    const lists = (CHILD_LISTS[this.spec.name] ?? []).reduce((sum, list) => sum + this.spec.db.child(list.table).version, 0);
    return { owner: this.spec.table, version: this.spec.table.version + lists };
  }

  /** The projection is the whole entity (see the core): the value is ignored. */
  newProjection(): E {
    return {} as E;
  }

  async insert(bean: E): Promise<boolean> {
    const record = bean as unknown as Collections[N] & { id?: Key };
    if (record.id === undefined || record.id === 0) record.id = this.spec.table.nextId();
    this.#write(delocalize(this.spec.name, record, undefined, this.spec.locale), false);
    return true;
  }

  async update(newBean: E): Promise<boolean> {
    const key = keyOf(this.spec.name, newBean as unknown as Collections[N]);
    if (key === undefined || key === null) throw new InvalidRequestException(`update of ${this.spec.name} without the key`);
    const stored = this.spec.source.get(key);
    if (!stored) return false;
    const seen = localize(this.spec.name, stored as Collections[N], this.spec.locale);
    return this.#write(delocalize(this.spec.name, { ...seen, ...newBean } as Collections[N], stored as Collections[N], this.spec.locale), true);
  }

  /** Writes a record: the row and its lists (on update, the lists replace the stored ones). */
  #write(record: Collections[N], update: boolean): boolean {
    const row = storeRecord(this.spec.db, this.spec.name, record, update) as unknown as StoredRow<N>;
    return update ? this.spec.table.update(row) : (this.spec.table.insert(row), true);
  }

  async insertOrUpdate(newBean: E, oldBean?: E | null): Promise<boolean> {
    return oldBean == null ? this.insert(newBean) : this.update(newBean);
  }

  async delete(criteria: C): Promise<number> {
    let n = 0;
    for (const row of this.spec.query.rows(criteria)) {
      deleteChildren(this.spec.db, this.spec.name, (row as { id?: unknown }).id);
      if (this.spec.table.delete(keyOf(this.spec.name, row as Collections[N]))) n++;
    }
    return n;
  }

  async save(bean: E): Promise<E> {
    const key = keyOf(this.spec.name, bean as unknown as Collections[N]);
    const stored = this.spec.source.get(key);
    const record = delocalize(this.spec.name, bean as unknown as Collections[N], stored as Collections[N] | undefined, this.spec.locale);
    this.#write(record, !!stored);
    return this.entity(this.spec.source.get(key)!);
  }

  async create(fields: Omit<E, 'id'>): Promise<E> {
    return this.save({ ...fields, id: this.spec.table.nextId() } as unknown as E);
  }
}
