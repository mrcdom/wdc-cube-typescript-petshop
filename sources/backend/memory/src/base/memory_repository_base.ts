/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The base of the in-memory repositories (`XxxRepositoryImpl extends MemoryRepositoryBase implements XxxRepository`),
 * the counterpart of `SqlRepositoryBase`:
 *
 * - **The database and the request's context**: each repository instance belongs to one request
 *   (`MemoryBackend.open`): the backend's tables (`db`) and the language and today of the context. The mapping
 *   (`static QUERY`) is shared by every request and every backend; the request reaches it as the query's ambient
 *   values (`QueryAmbient`: the database, the language, the reference day), passed with every query (`options`).
 * - **Value helpers**: `decimal`, `requireKey`, `hasAnyCriterion`, `projectionFrom` (the same as SQL's).
 * - **Translatable columns** (`name`, `name_pt`, `name_it` in the row): `translated` reads in the request's language
 *   (the language's column when filled, otherwise the default one); `setTranslated` writes the language's column (a
 *   new record also the default one: the rules of `localized.ts`).
 * - **Cascade over owned child tables** (phones, weights...): `insertChildren` (`insertAll`), `replaceChildren`,
 *   `deleteChildren`.
 * - The framework defaults: `fetchAndCount` (`count`, then `fetch`: a repository that pages overrides it with the
 *   mapping's one-pass `MemoryQuery.fetchAndCount`), `fetchPage` and `insertOrUpdate`.
 */
import { columnOf, localizedValue, type ChildRow, type Locale, type PetshopCriteria, type RepoContext } from 'petshop-backend-domain';
import {
  InvalidRequestException,
  ProjectionValues,
  ReadOnlyRepository,
  Repository,
  type Counted,
  type Criteria,
  type Page,
  type QueryAmbient,
} from 'wdc-persistence-domain';
import type { MemoryQueryContext, MemoryQueryOptions, MemoryTable } from 'wdc-persistence-memory';
import { childKey, type MemoryDb } from '../tables';

declare module 'wdc-persistence-domain' {
  interface QueryAmbient {
    /** The database of the backend serving the request (the memory mappings' row sources). */
    readonly db: MemoryDb;
  }
}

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

  fetchAndCount(criteria: C, offset?: number, limit?: number): Promise<Counted<E>> {
    return ReadOnlyRepository.fetchAndCount(this, criteria, offset, limit);
  }

  fetchPage(criteria: C, page: number, pageSize: number): Promise<Page<E>> {
    return ReadOnlyRepository.fetchPage(this, criteria, page, pageSize);
  }

  insertOrUpdate(newBean: E, oldBean?: E | null): Promise<boolean> {
    return Repository.insertOrUpdate(this, newBean, oldBean);
  }

  // :: Running queries

  /**
   * The ambient values of this request's queries; `day` overrides today (a criteria's reference day), `extra` adds the
   * values of a query (the unit of the products' stock sums).
   */
  protected ambient(day?: string, extra?: Partial<QueryAmbient>): QueryAmbient {
    return { db: this.db, locale: this.context.locale, day: day ?? this.context.now().slice(0, 10), ...extra };
  }

  /** The options of a query of this request: its ambient values. */
  protected options(day?: string, extra?: Partial<QueryAmbient>): MemoryQueryOptions {
    return { ambient: this.ambient(day, extra) };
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

  /** The projection of a fetch: the criteria's, with the key always in it (the caller's object is not changed). */
  static projectionFrom<B extends { id?: unknown }>(projection: B | null | undefined, fallback: () => B, key: unknown = PV.i64): B {
    return projection ? { ...projection, id: projection.id ?? key } : fallback();
  }

  // :: Translatable columns

  /** A translatable text of a row, in the query's language: the language's column when filled, otherwise the default. */
  static translated(row: object, field: string, ctx: MemoryQueryContext): string {
    return localizedValue(row, field, ctx.ambient.locale) as string;
  }

  /** Writes a translatable text into a row (or a row's changes): the language's column; on insert, also the default. */
  protected setTranslated(row: Record<string, unknown>, field: string, value: string | null | undefined, inserting: boolean): void {
    row[columnOf(field, this.locale)] = value ?? null;
    if (inserting) row[field] = value ?? null;
  }

  // :: Cascade over owned child tables

  /** Inserts the rows of an owned list at once: one per item, with the parent key and the position (from 1). */
  protected insertChildren<I>(
    table: MemoryTable<ChildRow, string>,
    parentField: string,
    parentKey: unknown,
    items: readonly I[] | null | undefined,
    row: (item: I) => ChildRow,
  ): void {
    if (items?.length) table.insertAll(items.map((item, i) => ({ ...row(item), [parentField]: parentKey, pos: i + 1 })));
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
