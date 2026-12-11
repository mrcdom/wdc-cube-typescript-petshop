/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The base of the SQL repositories (`XxxRepositoryImpl extends SqlRepositoryBase implements XxxRepository`), what the
 * Java `BaseRepositoryImpl` offers and what TypeScript needs besides:
 *
 * - **The executor and the request's context**: each repository instance belongs to one request (`SqlBackend.open`):
 *   the current transaction's connection (`executor`) and the language and today of the context. The mapping
 *   (`static QUERY`) is shared by every request.
 * - **Running a statement**: `fetchBeans`, `countWhere`, `aggregate` and `execute` build and render the statement inside the
 *   request's `QueryScope` (the language of the translatable columns, the reference day) and run it on the executor.
 *   `slice` filters, orders and cuts a fetch over the key, so only the rows that stay are projected.
 * - **Value helpers**: `decimal`, `requireKey`, `hasAnyCriterion`, `projectionFrom`, and the text of the date
 *   columns (`isoDate`, `isoMinute`) and of the JSON ones (`jsonText`).
 * - **Translatable columns** (`name`, `name_pt`, `name_it`): `translated` is the read expression in the request's
 *   language (`COALESCE(NULLIF(name_pt, ''), name)`); `setTranslated` writes the language's column (a new record also
 *   the default one: the rules of `localized.ts`).
 * - **Cascade over owned child tables** (phones, weights...): `insertChildren`, `replaceChildren`,
 *   `deleteChildrenWhere`.
 * - The framework defaults: `fetchPage` and `insertOrUpdate`.
 */
import type { Locale, PetshopCriteria, RepoContext } from 'petshop-backend-domain';
import { InvalidRequestException, ProjectionValues, ReadOnlyRepository, Repository, type Criteria, type Page } from 'wdc-framework-domain';
import {
  deleteFrom,
  insertInto,
  JsonNumber,
  select,
  sql,
  type Column,
  type Condition,
  type Field,
  type Insert,
  type JsonQuery,
  type JsonText,
  type Select,
  type SortField,
  type SqlExecutor,
  type Statement,
  type Table,
  type Update,
  type WhereClause,
} from 'wdc-framework-sql';
import { GroupedSelect } from './grouped_select';
import { QueryScope } from './query_scope';

/** A value parsed by `JSON.parse` as the framework's `JsonText`: each number wrapped as a `JsonNumber` (in place). */
function jsonText(value: unknown): JsonText {
  if (typeof value === 'number') return new JsonNumber(String(value));
  if (value === null || typeof value !== 'object') return value as JsonText;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) value[i] = jsonText(value[i]);
    return value as JsonText;
  }
  const object = value as Record<string, unknown>;
  for (const key in object) object[key] = jsonText(object[key]);
  return object as JsonText;
}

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

  /** The scope of this request's statements; `day` overrides today (a criteria's reference day). */
  protected scope(day?: string): QueryScope {
    return { locale: this.context.locale, day: day ?? this.context.now().slice(0, 10) };
  }

  /** Builds and renders a statement in the request's scope. */
  protected render(statement: () => Statement, day?: string): { sql: string; params: readonly unknown[] } {
    return QueryScope.run(this.scope(day), () => statement().toSql());
  }

  /**
   * The rows of an aggregate (the repositories' documented internal reads: `totalsByProduct`, `totalsByDay`...): the
   * select list, tables and conditions, grouped and ordered by positions of the list (see `GroupedSelect`).
   */
  protected async aggregate(select: () => Select, groupBy: readonly number[], orderBy: readonly string[]): Promise<Record<string, unknown>[]> {
    const statement = this.render(() => new GroupedSelect(select(), groupBy, orderBy));
    const { rows } = await this.executor.query(statement.sql, statement.params);
    return rows as Record<string, unknown>[];
  }

  /**
   * The beans of a query (the JSON of each row read into a bean), built in the request's scope.
   *
   * The row's JSON is read with the native `JSON.parse` and its numbers wrapped as `JsonNumber` (`jsonText`), what
   * `JsonQuery.fromJson` reads: about twice as fast as the framework's `parseJsonText` (four times in the bundled
   * Nest server), which keeps each number's exact text. The pet shop has no decimal field (`addDec`), the only kind
   * that needs the text: every number here is an integer or a coordinate, exact in a `number`.
   */
  protected async fetchBeans<B, T extends Table>(query: JsonQuery<B, T>, projection: B, where: WhereClause<T>, day?: string): Promise<B[]> {
    const statement = this.render(() => query.select(projection, where), day);
    const { rows } = await this.executor.query(statement.sql, statement.params);
    return rows.map((row) => {
      const json = Object.values(row)[0];
      const bean = query.fromJson(jsonText(typeof json === 'string' ? JSON.parse(json) : json));
      if (bean === null) throw new SyntaxError('JSON parse error: not an object');
      return bean;
    });
  }

  /**
   * The where, order and slice of a fetch, cut over the key: the rows that stay are chosen by a subquery that only
   * reads the key (filtered, ordered, `LIMIT`/`OFFSET`), and the projection is computed for them alone.
   *
   * Why: with the plain `ORDER BY ... LIMIT ... OFFSET` on the root query, PostgreSQL builds the JSON of every row it
   * reads, also the ones the offset skips and, when the order is not an index's, every row before sorting (the page
   * of 1000 pets at offset 2600 took 38 ms; cut over the key, 12 ms). `JsonQueryBuilder` cuts the child collections
   * this way (`selectOrdered`), not the root query.
   */
  protected slice<T extends Table>(
    t: T,
    q: Select,
    key: (t: T) => Column<unknown>,
    where: (t: T) => Condition,
    ordering: (t: T) => readonly SortField[],
    offset: number,
    limit: number,
  ): void {
    const k = t.as(`${t.qualifier}_key`);
    const keys = select(key(k)).from(k).where(where(k)).orderBy(ordering(k)).limit(limit);
    if (offset > 0) keys.offset(offset);
    q.where(key(t).in(keys));
    q.orderBy(ordering(t));
  }

  /** How many rows of the table match (the condition built in the request's scope). */
  protected async countWhere<T extends Table>(table: T, condition: (t: T) => Condition, day?: string): Promise<number> {
    const statement = this.render(
      () =>
        select(sql`count(*)`.as('count'))
          .from(table)
          .where(condition(table)),
      day,
    );
    const { rows } = await this.executor.query(statement.sql, statement.params);
    return Number(rows[0]?.['count'] ?? 0);
  }

  /** Runs a write (built in the request's scope); how many rows it touched. */
  protected async execute(statement: () => Statement): Promise<number> {
    const rendered = this.render(statement);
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

  /**
   * A `jsonb` column read as its text (the builder has no JSON field kind: the bean's setter parses it, see
   * `json`). For values that are not child tables: unit hours, medical note attachments.
   */
  static jsonText(column: Field<unknown>): Field<string> {
    return sql<string>`${column}::text`;
  }

  /** The value of a `jsonText` field (the JSON parsed). */
  static json<V>(text: string): V {
    return JSON.parse(text) as V;
  }

  // :: Translatable columns

  /**
   * A translatable text read in the request's language: the language's column when filled, otherwise the default
   * one. Compared the same way by the criteria (`CriterionTranslator.translate(translated(...), criterion)`).
   */
  static translated([base, pt, it]: TranslatedColumns): Field<string> {
    const { locale } = QueryScope.current();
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
  protected setTranslated(step: Insert | Update, columns: TranslatedColumns, value: string | null | undefined, inserting: boolean): void {
    const own = this.languageColumn(columns);
    step.set(own, value ?? null);
    if (inserting && own !== columns[0]) (step as Insert).set(columns[0], value ?? null);
  }

  // :: Cascade over owned child tables

  /**
   * Inserts the rows of an owned list: one per item, with the parent key and the position (from 1); `set` writes the
   * item's columns.
   */
  protected async insertChildren<T extends ChildTable, I>(
    table: T,
    parentColumn: (t: T) => Column<unknown>,
    parentKey: unknown,
    items: readonly I[] | null | undefined,
    set: (step: Insert, t: T, item: I) => void,
  ): Promise<void> {
    let position = 0;
    for (const item of items ?? []) {
      const step = insertInto(table).set(parentColumn(table), parentKey).set(table.POS, ++position);
      set(step, table, item);
      await this.execute(() => step);
    }
  }

  /** Rewrites an owned list: deletes the parent's rows and inserts the items again. */
  protected async replaceChildren<T extends ChildTable, I>(
    table: T,
    parentColumn: (t: T) => Column<unknown>,
    parentKey: unknown,
    items: readonly I[] | null | undefined,
    set: (step: Insert, t: T, item: I) => void,
  ): Promise<void> {
    await this.execute(() => deleteFrom(table).where(parentColumn(table).eq(parentKey)));
    await this.insertChildren(table, parentColumn, parentKey, items, set);
  }

  /** Deletes the rows of an owned list whose parents match (`parentKeys`: the select of the parents' keys). */
  protected deleteChildrenWhere<T extends ChildTable>(table: T, parentColumn: (t: T) => Column<unknown>, parentKeys: () => Select): Promise<number> {
    return this.execute(() => deleteFrom(table).where(parentColumn(table).in(parentKeys())));
  }
}
