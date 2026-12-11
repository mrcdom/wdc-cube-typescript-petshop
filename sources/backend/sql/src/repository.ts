/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * O repositório SQL, comum às 21 coleções, sobre o modelo tipado do wdc-framework-sql (`Table`/`Column`, `select`,
 * `insertInto`, `update`, `deleteFrom`) e o `CriterionTranslator`. As regras que todo backend cumpre estão em
 * `petshop-backend-domain/src/data/repositories.ts`; a referência de comportamento é o repositório em memória:
 *
 * - **Ordem:** sem `orderBy` (o núcleo não pede nenhuma), a da tabela: `ORDER BY` a chave (a sequência dá ids
 *   crescentes, como a ordem de inclusão da memória); nas espécies, a coluna `pos` (identidade).
 * - **Idioma:** a linha guardada tem as colunas de tradução; a entidade sai no idioma do contexto (`localize`) e a
 *   gravação passa por `delocalize`, como na memória. O critério de texto traduzível compara
 *   `COALESCE(NULLIF(name_pt, ''), name)` (a coluna do idioma, se preenchida; senão a padrão).
 * - **Escrita:** `update` mescla com o guardado e grava a linha inteira; `save` inclui ou substitui pela chave e
 *   relê a linha; `create` pega o próximo valor da sequência da tabela. Campo do registro sem coluna é erro (a
 *   memória guardaria qualquer campo; aqui ele se perderia em silêncio).
 */
import { delocalize, localize, type CollectionName, type Collections, type Locale, type PetshopRepository } from 'petshop-backend-domain';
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
import { TABLES, type PetshopTable, type TableMapping } from './tables';

const ALIAS = 't';

/**
 * O repositório de uma coleção. `E` é a entidade como o contexto a vê; `K`, a chave da interface (o `id`, salvo no
 * estoque: `{ productId, unitId }`).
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

  // :: Leitura

  /** O registro guardado → a entidade no idioma do contexto. */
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

  /** A chave da interface como registro: o `id`, ou os campos da chave composta. */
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

  /** A projeção é a entidade inteira (ver o núcleo): o valor é ignorado. */
  newProjection(): E {
    return {} as E;
  }

  // :: Escrita

  async #insert(record: Record<string, unknown>): Promise<void> {
    checkColumns(this.name, this.#map, record);
    const statement = insertInto(this.#map.table);
    for (const spec of this.#map.specs) {
      const value = record[spec.field];
      // a chave ausente fica com o padrão da coluna (a sequência)
      if (spec.key && (value === undefined || value === null)) continue;
      statement.set(this.#map.table.cols[spec.column] as Column<unknown>, toColumn(spec, value));
    }
    await statement.execute(this.executor);
  }

  async #update(record: Record<string, unknown>): Promise<boolean> {
    checkColumns(this.name, this.#map, record);
    const t = this.#map.table;
    const statement = update(t);
    for (const spec of this.#map.specs) {
      if (spec.key) continue;
      statement.set(t.cols[spec.column] as Column<unknown>, toColumn(spec, record[spec.field]));
    }
    statement.where(keyCondition(this.name, this.#map, t, record));
    return (await statement.execute(this.executor)) > 0;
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
    if (!sequence) throw new InvalidRequestException(`${this.name}: sem sequência`);
    return this.save({ ...fields, id: await nextval(this.executor, sequence) } as unknown as E);
  }
}
