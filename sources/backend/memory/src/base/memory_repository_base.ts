/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The base of the in-memory repositories (`XxxRepositoryImpl extends MemoryRepositoryBase implements XxxRepository`),
 * the counterpart of `SqlRepositoryBase`:
 *
 * - **The database and the request's context**: each repository instance belongs to one request
 *   (`MemoryBackend.open`): the backend's tables (`db`) and the language and today of the context. The mapping
 *   (`static QUERY`) is shared by every request and every backend.
 * - **Running a query**: `inScope` runs a query (or a write) in the request's `MemoryScope`, where the static mappings
 *   find the tables, the language and the reference day.
 * - **Value helpers**: `decimal`, `requireKey`, `hasAnyCriterion`, `projectionFrom` (the same as SQL's).
 * - **Translatable columns** (`name`, `name_pt`, `name_it` in the row): `translated` reads in the request's language
 *   (the language's column when filled, otherwise the default one); `setTranslated` writes the language's column (a
 *   new record also the default one: the rules of `localized.ts`).
 * - **Cascade over owned child tables** (phones, weights...): `insertChildren`, `replaceChildren`, `deleteChildren`.
 * - The framework defaults: `fetchPage` and `insertOrUpdate`.
 */
import { columnOf, localizedValue, type ChildRow, type Locale, type PetshopCriteria, type RepoContext } from 'petshop-backend-domain';
import { InvalidRequestException, ProjectionValues, ReadOnlyRepository, Repository, type Criteria, type Page } from 'wdc-framework-domain';
import type { MemoryTable } from 'wdc-framework-memory';
import { childKey, type MemoryDb } from '../tables';
import { MemoryScope } from './memory_scope';

const PV = ProjectionValues.INSTANCE;

export abstract class MemoryRepositoryBase<E, C extends PetshopCriteria<E>, K> implements Repository<E, C, K> {
  constructor(
    /** The backend's tables. */
    protected readonly db: MemoryDb,
    /** The request's data context (language, today, user). */
    protected readonly context: RepoContext,
  ) {}

  /** The request's language. */
  get locale(): Locale {
    return this.context.locale;
  }

  // :: The framework's contract

  abstract count(criteria: C): Promise<number>;
  abstract fetch(criteria: C, offset?: number, limit?: number): Promise<E[]>;
  abstract fetchById(id: K, projection?: E | null): Promise<E | null>;
  abstract newProjection(): E;
  abstract insert(bean: E): Promise<boolean>;
  abstract update(newBean: E, oldBean?: E | null, projection?: E | null): Promise<boolean>;
  abstract delete(criteria: C): Promise<number>;

  fetchPage(criteria: C, page: number, pageSize: number): Promise<Page<E>> {
    return ReadOnlyRepository.fetchPage(this, criteria, page, pageSize);
  }

  insertOrUpdate(newBean: E, oldBean?: E | null): Promise<boolean> {
    return Repository.insertOrUpdate(this, newBean, oldBean);
  }

  // :: Running queries

  /** Runs a query (or a write) in the request's scope; `day` overrides today (a criteria's reference day). */
  protected inScope<T>(work: () => T, day?: string): T {
    return MemoryScope.run({ db: this.db, locale: this.context.locale, day: day ?? this.context.now().slice(0, 10) }, work);
  }

  // :: Value helpers (the same as SqlRepositoryBase's)

  /** A number for a column: refuses NaN and the infinities. */
  static decimal(value: number | null | undefined): number | null {
    if (value == null) return null;
    if (!Number.isFinite(value)) throw new InvalidRequestException(`a number must be finite: ${value}`);
    return value;
  }

  /** The key of an operation that needs one: its absence is the caller's mistake. */
  static requireKey<V>(key: V | null | undefined, what: string): V {
    if (key == null) throw new InvalidRequestException(`${what} without the key`);
    return key;
  }

  /** Whether the criteria filter on anything (a field set or an `anyOf` group): a `delete` refuses criteria that don't. */
  static hasAnyCriterion(criteria: Criteria | null | undefined): boolean {
    return criteria != null && (criteria.criterions().some((c) => c.isSet()) || criteria.anyOf().length > 0);
  }

  /**
   * Compares the group keys of an aggregate as SQL orders them (`ORDER BY`, ascending): numbers by value, text by code
   * unit (`COLLATE "C"`), `null` last. Compares key by key: `compareKeys([a.day, a.unitId], [b.day, b.unitId])`.
   */
  static compareKeys(a: readonly (number | string | null)[], b: readonly (number | string | null)[]): number {
    for (let i = 0; i < a.length; i++) {
      const x = a[i] ?? null;
      const y = b[i] ?? null;
      if (x === y) continue;
      if (x === null) return 1;
      if (y === null) return -1;
      return x < y ? -1 : 1;
    }
    return 0;
  }

  /** The projection of a fetch: the criteria's, with the key always in it (the caller's object is not changed). */
  static projectionFrom<B extends { id?: unknown }>(projection: B | null | undefined, fallback: () => B, key: unknown = PV.i64): B {
    return projection ? { ...projection, id: projection.id ?? key } : fallback();
  }

  // :: Translatable columns

  /** A translatable text of a row, in the scope's language: the language's column when filled, otherwise the default. */
  static translated(row: object, field: string): string {
    return localizedValue(row, field, MemoryScope.current().locale) as string;
  }

  /** Writes a translatable text into a row (or a row's changes): the language's column; on insert, also the default. */
  protected setTranslated(row: Record<string, unknown>, field: string, value: string | null | undefined, inserting: boolean): void {
    row[columnOf(field, this.locale)] = value ?? null;
    if (inserting) row[field] = value ?? null;
  }

  // :: Cascade over owned child tables

  /** Inserts the rows of an owned list: one per item, with the parent key and the position (from 1). */
  protected insertChildren<I>(
    table: MemoryTable<ChildRow, string>,
    parentField: string,
    parentKey: unknown,
    items: readonly I[] | null | undefined,
    row: (item: I) => ChildRow,
  ): void {
    let position = 0;
    for (const item of items ?? []) table.insert({ ...row(item), [parentField]: parentKey, pos: ++position });
  }

  /** Rewrites an owned list: deletes the parent's rows and inserts the items again. */
  protected replaceChildren<I>(
    table: MemoryTable<ChildRow, string>,
    parentField: string,
    parentKey: unknown,
    items: readonly I[] | null | undefined,
    row: (item: I) => ChildRow,
  ): void {
    this.deleteChildren(table, parentField, [parentKey]);
    this.insertChildren(table, parentField, parentKey, items, row);
  }

  /** Deletes the rows of an owned list whose parents are `parentKeys`. */
  protected deleteChildren(table: MemoryTable<ChildRow, string>, parentField: string, parentKeys: readonly unknown[]): void {
    const keys = new Set(parentKeys);
    for (const row of table.filter((r) => keys.has(r[parentField]))) table.delete(childKey(row[parentField], row['pos']));
  }
}
