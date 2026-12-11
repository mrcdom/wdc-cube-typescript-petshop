/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The base of the SQL repositories (`XxxRepositoryImpl extends SqlRepositoryBase implements XxxRepository`), what the
 * Java `BaseRepositoryImpl` offers and what TypeScript needs besides:
 *
 * - **The executor and the request's context**: each repository instance belongs to one request
 *   (`SqlBackend.open`): the current transaction's connection (`executor`) and the language and today of the context.
 *   The mapping (`static QUERY`) is shared by every request; the request reaches it as the query's ambient values
 *   (`QueryAmbient`: the language of the translatable columns, the reference day), passed with every query.
 * - **Running a query**: `fetchWhere` (filtered, ordered and sliced by the library, which cuts the slice over the key
 *   before projecting), `countWhere`, `execute` (a write).
 * - **Value helpers**: `decimal`, `requireKey`, `hasAnyCriterion`, `projectionFrom`, and the text of the date columns
 *   (`isoDate`, `isoMinute`).
 * - **Translatable columns** (`name`, `name_pt`, `name_it`): `translated` is the read expression in the query's
 *   language (`COALESCE(NULLIF(name_pt, ''), name)`); `setTranslated` writes the language's column (a new record also
 *   the default one: the rules of `localized.ts`).
 * - **Cascade over owned child tables** (phones, weights...): `insertChildren` (one multi-row insert),
 *   `replaceChildren`, `deleteChildrenWhere`.
 * - The framework defaults: `fetchPage` and `insertOrUpdate`.
 */
import type { Locale, PetshopCriteria, RepoContext } from 'petshop-backend-domain';
import {
  InvalidRequestException,
  ProjectionValues,
  ReadOnlyRepository,
  Repository,
  RowCap,
  type Criteria,
  type Page,
  type QueryAmbient,
} from 'wdc-framework-domain';
import {
  deleteFrom,
  insertInto,
  QueryContext,
  sql,
  type Column,
  type Condition,
  type Field,
  type InsertRow,
  type Insert,
  type JsonQuery,
  type OrderFunction,
  type QueryOptions,
  type Select,
  type SqlExecutor,
  type Statement,
  type Table,
  type Update,
} from 'wdc-framework-sql';

const PV = ProjectionValues.INSTANCE;

/** A child table: the parent key and the position (`pos`, from 1) plus the item's columns. */
export interface ChildTable extends Table {
  readonly POS: Column<number>;
}

/** The three columns of a translatable text: the default (English) and the languages'. */
export type TranslatedColumns = readonly [Column<string>, Column<string>, Column<string>];

export abstract class SqlRepositoryBase<E, C extends PetshopCriteria<E>, K> implements Repository<E, C, K> {
  constructor(
    /** The current transaction's connection (or one from the pool, outside a transaction). */
    protected readonly executor: SqlExecutor,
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

  // :: Running statements

  /** The ambient values of this request's queries; `day` overrides today (a criteria's reference day). */
  protected ambient(day?: string): QueryAmbient {
    return { locale: this.context.locale, day: day ?? this.context.now().slice(0, 10) };
  }

  /** The options of a query of this request: its ambient values and the executor. */
  protected options(day?: string): QueryOptions {
    return { ambient: this.ambient(day), executor: this.executor };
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
  ): Promise<B[]> {
    const rows = await query.fetch(projection, (t, q, ctx) => q.where(condition(t, ctx)), {
      orderBy,
      offset,
      limit: RowCap.queryLimit(offset, limit),
      ...this.options(day),
    });
    return RowCap.fetched(limit, rows);
  }

  /** How many rows of the mapping the condition selects (and the projection's filtered relations, when given). */
  protected countWhere<B, T extends Table>(
    query: JsonQuery<B, T>,
    condition: (t: T, ctx: QueryContext) => Condition,
    day?: string,
    projection?: B | null,
  ): Promise<number> {
    return query.fetchCount((t, q, ctx) => q.where(condition(t, ctx)), { projection, ...this.options(day) });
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
  static translated([base, pt, it]: TranslatedColumns, ctx: QueryContext): Field<string> {
    const { locale } = ctx.ambient;
    const own = locale === 'pt-BR' ? pt : locale === 'it-IT' ? it : undefined;
    return own ? sql<string>`COALESCE(NULLIF(${own}, ''), ${base})` : base;
  }

  /** The column the request's language writes (the default one in English). */
  protected languageColumn([base, pt, it]: TranslatedColumns): Column<string> {
    return this.locale === 'pt-BR' ? pt : this.locale === 'it-IT' ? it : base;
  }

  /**
   * Writes a translatable text: to the language's column; on insert, also to the default one (so the other languages
   * do not see it empty).
   */
  protected setTranslated(step: Insert | Update | InsertRow, columns: TranslatedColumns, value: string | null | undefined, inserting: boolean): void {
    const own = this.languageColumn(columns);
    step.set(own, value ?? null);
    if (inserting && own !== columns[0]) step.set(columns[0], value ?? null);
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
    set: (row: InsertRow, t: T, item: I) => void,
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
    set: (row: InsertRow, t: T, item: I) => void,
  ): Promise<void> {
    await this.execute(deleteFrom(table).where(parentColumn(table).eq(parentKey)));
    await this.insertChildren(table, parentColumn, parentKey, items, set);
  }

  /** Deletes the rows of an owned list whose parents match (`parentKeys`: the select of the parents' keys). */
  protected deleteChildrenWhere<T extends ChildTable>(table: T, parentColumn: (t: T) => Column<unknown>, parentKeys: Select): Promise<number> {
    return this.execute(deleteFrom(table).where(parentColumn(table).in(parentKeys)));
  }
}
