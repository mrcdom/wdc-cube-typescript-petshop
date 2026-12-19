/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The base of the SQL repositories (`XxxRepositoryImpl extends SqlRepositoryBase implements XxxRepository`), what the
 * Java `BaseRepositoryImpl` offers and what TypeScript needs besides:
 *
 * - **The executor and the request's context**: each repository instance belongs to one request
 *   (`PersistenceBackend.open`): the current transaction's connection (`executor`) and the language and today of the context.
 *   The mapping (`static QUERY`) is shared by every request; the request reaches it as the query's ambient values
 *   (`QueryAmbient`: the language of the translatable columns, the reference day), passed with every query.
 * - **Running a query**: `fetchWhere` (filtered, ordered and sliced by the library, which cuts the slice over the key
 *   before projecting), `countWhere`, `fetchAndCountWhere` (the slice and the total in one statement), `execute` (a
 *   write).
 * - **Value helpers**: `decimal`, `requireKey`, `hasAnyCriterion`, `projectionFrom`, and the text of the date columns
 *   (`isoDate`, `isoMinute`).
 * - **Translatable columns** (`name`, `name_pt`, `name_it`): `translated` is the read expression in the query's
 *   language (`COALESCE(NULLIF(name_pt, ''), name)`); `setTranslated` writes the language's column (a new record also
 *   the default one: the rules of `localized.ts`), with the text's stored sort key when it has one (`setCollated`);
 *   `translatedOf` reads a derived column (a sort key, a search text the database generates) in the language.
 * - **Cascade over owned child tables** (phones, weights...): `insertChildren` (one multi-row insert),
 *   `replaceChildren`, `deleteChildrenWhere`.
 * - **The search side's keys**: `changed(collection, keys)` reports what a write touched: rows of the outbox
 *   (`SearchOutbox`) in the write's transaction, indexed after the commit; a repository without a search side (no
 *   `written`) reports to no one.
 * - The framework defaults: `fetchAndCount` (`count`, then `fetch`: a repository that pages overrides it with
 *   `fetchAndCountWhere`), `fetchPage`, `fetchAfter` (by offset), `stream` and `insertOrUpdate`.
 */
import type { Locale, PetshopCriteria, RepoContext, SearchedCollection, SearchKeys } from 'petshop-backend-domain';
import { collatedValue } from '../table/collated';
import type { SearchOutbox } from './search_outbox';
import {
  InvalidRequestException,
  ProjectionValues,
  ReadOnlyRepository,
  Repository,
  RowCap,
  type Counted,
  type Criteria,
  type Page,
  type QueryAmbient,
  type Slice,
  type StreamOptions,
} from 'wdc-persistence-domain';
import {
  deleteFrom,
  insertInto,
  QueryContext,
  sql,
  type Column,
  type ColumnSetter,
  type Condition,
  type Field,
  type JsonQuery,
  type OrderFunction,
  type QueryOptions,
  type Select,
  type SqlExecutor,
  type Statement,
  type Table,
} from 'wdc-persistence-sql';

const PV = ProjectionValues.INSTANCE;

/** A child table: the parent key and the position (`pos`, from 1) plus the item's columns. */
export interface ChildTable extends Table {
  readonly POS: Column<number>;
}

/** What a write reports with numeric keys (all but the species). */
type NumberKeyed = { [C in SearchedCollection]: SearchKeys[C] extends number ? C : never }[SearchedCollection];

/** The three columns of a translatable text: the default (English) and the languages' (null where not translated). */
export type TranslatedColumns = readonly [Column<string> | Column<string | null>, Column<string | null>, Column<string | null>];

/** The stored derived columns a text column writes: its sort key (`table/collated.ts`). */
export interface CollatedColumns {
  readonly sort?: Column<string | null>;
}

/** The derived columns of each of a translatable text's columns (the default, then the languages'). */
export type TranslatedCollated = readonly [CollatedColumns, CollatedColumns, CollatedColumns];

export abstract class SqlRepositoryBase<E, C extends PetshopCriteria<E>, K> implements Repository<E, C, K> {
  constructor(
    /** The current transaction's connection (or one from the pool, outside a transaction). */
    protected readonly executor: SqlExecutor,
    /** The request's data context (language, today, user). */
    protected readonly context: RepoContext,
    /** Where the writes report the keys they touched, for the search side (the outbox); absent without one. */
    protected readonly written?: SearchOutbox,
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

  fetchAfter(criteria: C, cursor: string | null, limit: number): Promise<Slice<E>> {
    return ReadOnlyRepository.fetchAfter(this, criteria, cursor, limit);
  }

  stream(criteria: C, options: StreamOptions): AsyncIterable<E> {
    return ReadOnlyRepository.stream(this, criteria, options);
  }

  insertOrUpdate(newBean: E, oldBean?: E | null): Promise<boolean> {
    return Repository.insertOrUpdate(this, newBean, oldBean);
  }

  // :: The search side

  /** Whether the writes report their keys (the backend has a search side): a key read only to report it is read then. */
  protected get reporting(): boolean {
    return this.written !== undefined;
  }

  /**
   * Reports the keys a write touched (a stock level's write reports its products): rows of the outbox in the current
   * transaction, indexed after the commit.
   */
  protected async changed<C extends SearchedCollection>(collection: C, keys: Iterable<SearchKeys[C]>): Promise<void> {
    await this.written?.add(this.executor, collection, keys);
  }

  /**
   * Reports the keys a select reads (its one column, `NULL`s left out), when the writes report: those a write is about
   * to lose (a row deleted, a relation moved), read before it, or reached through another table (a visit's customer).
   */
  protected async changedOf(collection: NumberKeyed, keys: Select): Promise<void> {
    if (!this.reporting) return;
    const rows = await keys.fetch(this.executor);
    await this.changed(
      collection,
      rows.flatMap((row) => {
        const value = Object.values(row)[0];
        return value == null ? [] : [Number(value)];
      }),
    );
  }

  // :: Running statements

  /**
   * The ambient values of this request's queries; `day` overrides today (a criteria's reference day), `extra` adds the
   * values of a query (the unit of the products' stock sums).
   */
  protected ambient(day?: string, extra?: Partial<QueryAmbient>): QueryAmbient {
    return { locale: this.context.locale, day: day ?? this.context.now().slice(0, 10), ...extra };
  }

  /** The options of a query of this request: its ambient values and the executor. */
  protected options(day?: string, extra?: Partial<QueryAmbient>): QueryOptions {
    return { ambient: this.ambient(day, extra), executor: this.executor };
  }

  /** A query context with this request's ambient values, for the conditions of a statement built by hand (a write). */
  protected queryContext(day?: string): QueryContext {
    return new QueryContext(undefined, this.ambient(day));
  }

  /**
   * The beans of a query: the rows the condition selects, in the order, sliced (`offset`, `limit` under the `RowCap`
   * rules; the library cuts the slice over the key before projecting).
   */
  protected async fetchWhere<B, T extends Table>(
    query: JsonQuery<B, T>,
    projection: B,
    condition: (t: T, ctx: QueryContext) => Condition,
    orderBy: OrderFunction<T>,
    offset: number,
    limit: number,
    day?: string,
    extra?: Partial<QueryAmbient>,
  ): Promise<B[]> {
    const rows = await query.fetch(projection, (t, q, ctx) => q.where(condition(t, ctx)), {
      orderBy,
      offset,
      limit: RowCap.queryLimit(offset, limit),
      ...this.options(day, extra),
    });
    return RowCap.fetched(limit, rows);
  }

  /**
   * The beans of `fetchWhere` and the count of `countWhere` (under the same projection) in one statement: the count is
   * a scalar subquery in the page's select list (`JsonQuery.fetchAndCount`); a slice past the last row asks again.
   */
  protected async fetchAndCountWhere<B, T extends Table>(
    query: JsonQuery<B, T>,
    projection: B,
    condition: (t: T, ctx: QueryContext) => Condition,
    orderBy: OrderFunction<T>,
    offset: number,
    limit: number,
    day?: string,
    extra?: Partial<QueryAmbient>,
  ): Promise<Counted<B>> {
    const { items, totalItems } = await query.fetchAndCount(projection, (t, q, ctx) => q.where(condition(t, ctx)), {
      orderBy,
      offset,
      limit: RowCap.queryLimit(offset, limit),
      ...this.options(day, extra),
    });
    return { items: RowCap.fetched(limit, items as B[]), totalItems };
  }

  /** How many rows of the mapping the condition selects (and the projection's filtered relations, when given). */
  protected countWhere<B, T extends Table>(
    query: JsonQuery<B, T>,
    condition: (t: T, ctx: QueryContext) => Condition,
    day?: string,
    projection?: B | null,
    extra?: Partial<QueryAmbient>,
  ): Promise<number> {
    return query.fetchCount((t, q, ctx) => q.where(condition(t, ctx)), { projection, ...this.options(day, extra) });
  }

  /**
   * The counts of `CountEachRepository.countEach` over SQL: one count of each case (`count`, the criteria and the
   * case together), side by side.
   */
  protected static async countsOfCases<C, K extends string>(cases: { readonly [P in K]: C }, count: (which: C) => Promise<number>): Promise<Record<K, number>> {
    const keys = Object.keys(cases) as K[];
    const counts = await Promise.all(keys.map((key) => count(cases[key])));
    return Object.fromEntries(keys.map((key, i) => [key, counts[i]!])) as Record<K, number>;
  }

  /** Runs a write; how many rows it touched. */
  protected async execute(statement: Statement): Promise<number> {
    const rendered = statement.toSql();
    const result = await this.executor.query(rendered.sql, rendered.params);
    return result.rowCount ?? result.rows.length;
  }

  // :: Value helpers (the Java BaseRepositoryImpl's)

  /** A number for a column: refuses NaN and the infinities (no column holds them). */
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

  /** A `date` column read as `YYYY-MM-DD`. */
  static isoDate(column: Field<unknown>): Field<string> {
    return sql<string>`to_char(${column}, 'YYYY-MM-DD')`;
  }

  /** A `timestamp(0)` column read as `YYYY-MM-DDTHH:MM`. */
  static isoMinute(column: Field<unknown>): Field<string> {
    return sql<string>`to_char(${column}, 'YYYY-MM-DD"T"HH24:MI')`;
  }

  // :: Translatable columns

  /**
   * A translatable text read in the query's language: the language's column when filled, otherwise the default one.
   * Compared the same way by the criteria (`CriterionTranslator.translate(translated(...), criterion)`).
   */
  static translated([base, pt, it]: TranslatedColumns, ctx: QueryContext): Field<string | null> {
    const { locale } = ctx.ambient;
    const own = locale === 'pt-BR' ? pt : locale === 'it-IT' ? it : undefined;
    return own ? sql<string>`COALESCE(NULLIF(${own}, ''), ${base})` : base;
  }

  /**
   * A stored value derived from a translatable text (its sort key or search text: `NULL` where the text is empty) in
   * the query's language: the language's when there is one, otherwise the default's, as `translated` reads the text.
   */
  static translatedOf([base, pt, it]: TranslatedColumns, ctx: QueryContext): Field<string | null> {
    const { locale } = ctx.ambient;
    const own = locale === 'pt-BR' ? pt : locale === 'it-IT' ? it : undefined;
    return own ? sql<string>`COALESCE(${own}, ${base})` : base;
  }

  /** Writes a text's stored sort key (`NULL` for an empty text), with the text. */
  static setCollated(step: ColumnSetter, columns: CollatedColumns, value: string | null | undefined): void {
    if (columns.sort) step.set(columns.sort, collatedValue('sort', value));
  }

  /** The index of the column the request's language writes (0, the default one, in English). */
  protected languageIndex(): 0 | 1 | 2 {
    return this.locale === 'pt-BR' ? 1 : this.locale === 'it-IT' ? 2 : 0;
  }

  /** The column the request's language writes (the default one in English). */
  protected languageColumn(columns: TranslatedColumns): Column<string | null> {
    return columns[this.languageIndex()];
  }

  /**
   * Writes a translatable text: to the language's column; on insert, also to the default one (so the other languages
   * do not see it empty). With `collated`, the stored sort keys of the columns written, too.
   */
  protected setTranslated(
    step: ColumnSetter,
    columns: TranslatedColumns,
    value: string | null | undefined,
    inserting: boolean,
    collated?: TranslatedCollated,
  ): void {
    const own = this.languageIndex();
    step.set(columns[own], value ?? null);
    if (collated) SqlRepositoryBase.setCollated(step, collated[own], value);
    if (inserting && own !== 0) {
      step.set(columns[0], value ?? null);
      if (collated) SqlRepositoryBase.setCollated(step, collated[0], value);
    }
  }

  // :: Cascade over owned child tables

  /**
   * Inserts the rows of an owned list in one statement: one per item, with the parent key and the position (from 1);
   * `set` writes the item's columns.
   */
  protected async insertChildren<T extends ChildTable, I>(
    table: T,
    parentColumn: (t: T) => Column<unknown>,
    parentKey: unknown,
    items: readonly I[] | null | undefined,
    set: (row: ColumnSetter, t: T, item: I) => void,
  ): Promise<void> {
    if (!items?.length) return;
    await this.execute(
      insertInto(table).values(items, (row, item, i) => {
        row.set(parentColumn(table), parentKey).set(table.POS, i + 1);
        set(row, table, item);
      }),
    );
  }

  /** Rewrites an owned list: deletes the parent's rows and inserts the items again. */
  protected async replaceChildren<T extends ChildTable, I>(
    table: T,
    parentColumn: (t: T) => Column<unknown>,
    parentKey: unknown,
    items: readonly I[] | null | undefined,
    set: (row: ColumnSetter, t: T, item: I) => void,
  ): Promise<void> {
    await this.execute(deleteFrom(table).where(parentColumn(table).eq(parentKey)));
    await this.insertChildren(table, parentColumn, parentKey, items, set);
  }

  /** Deletes the rows of an owned list whose parents match (`parentKeys`: the select of the parents' keys). */
  protected deleteChildrenWhere<T extends ChildTable>(table: T, parentColumn: (t: T) => Column<unknown>, parentKeys: Select): Promise<number> {
    return this.execute(deleteFrom(table).where(parentColumn(table).in(parentKeys)));
  }
}
