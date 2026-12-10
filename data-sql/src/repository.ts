/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O repositório SQL, comum às 21 coleções, sobre o modelo tipado do wdc-framework-sql (`Table`/`Column`, `select`,
 * `insertInto`, `update`, `deleteFrom`) e o `CriterionTranslator`. As regras que todo backend cumpre estão em
 * `petshop-core/src/data/repositories.ts`; a referência de comportamento é o repositório em memória:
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
import {
  customerOrderTerms,
  customerSituationDay,
  delocalize,
  localize,
  TRANSLATABLE,
  type CollectionName,
  type Collections,
  type Locale,
  type CustomerCriteria,
  type PetshopCriteria,
  type SituationCriterion,
  type PetshopRepository,
} from 'petshop-core';
import { InvalidRequestException, ReadOnlyRepository, RowCap, type Criteria, type Page } from 'wdc-framework-domain';
import {
  CriterionTranslator,
  deleteFrom,
  exists,
  fetchCount,
  fieldOf,
  insertInto,
  nextval,
  noCondition,
  quoteName,
  select,
  selectCount,
  sql,
  update,
  type Column,
  type Condition,
  type Field,
  type SortField,
  type SqlExecutor,
  type SqlRow,
} from 'wdc-framework-sql';
import { situationExpr } from './customer-situation';
import { CRITERIA, TABLES, type ColumnSpec, type PetshopTable, type TableMapping } from './tables';

/** Uma linha guardada: o registro com as colunas de tradução (as nulas, e os opcionais nulos, ausentes). */
type Stored = Record<string, unknown>;

const ALIAS = 't';

/** O valor de uma coluna lida → o do campo. */
function fromColumn(spec: ColumnSpec, value: unknown): unknown {
  if (value === null || value === undefined) return null;
  switch (spec.type) {
    case 'id':
    case 'ref':
    case 'int':
    case 'float':
      return Number(value);
    case 'json':
      return typeof value === 'string' ? JSON.parse(value) : value;
    default:
      return value;
  }
}

/** O valor de um campo → o parâmetro da coluna. */
function toColumn(spec: ColumnSpec, value: unknown): unknown {
  if (value === undefined || value === null) return null;
  return spec.type === 'json' ? JSON.stringify(value) : value;
}

/** A expressão lida de uma coluna: datas e instantes voltam no texto do contrato. */
function readExpr(t: PetshopTable, spec: ColumnSpec): Field<unknown> {
  const column = t.cols[spec.column]!;
  if (spec.type === 'date') return sql`to_char(${column}, 'YYYY-MM-DD')`;
  if (spec.type === 'ts') return sql`to_char(${column}, 'YYYY-MM-DD"T"HH24:MI')`;
  return column;
}

/** Os campos traduzíveis próprios de uma coleção (não os dos itens de listas). */
const OWN_TRANSLATABLE = Object.fromEntries(
  Object.entries(TRANSLATABLE).map(([name, specs]) => [name, new Set(specs.filter((s) => !s.includes('[]')))]),
) as Partial<Record<CollectionName, ReadonlySet<string>>>;

const SUFFIX: Record<Locale, string | undefined> = { 'en-US': undefined, 'pt-BR': 'pt', 'it-IT': 'it' };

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

  /** A linha lida → o registro guardado. */
  #stored(row: SqlRow): Stored {
    const out: Stored = {};
    for (const spec of this.#map.specs) {
      const value = fromColumn(spec, row[spec.column]);
      if (value === null && spec.optional) continue;
      out[spec.field] = value;
    }
    return out;
  }

  /** O registro guardado → a entidade no idioma do contexto. */
  #entity(stored: Stored): E {
    return localize(this.name, stored as unknown as Collections[N], this.locale) as unknown as E;
  }

  /** A coluna (ou a expressão no idioma, para texto traduzível) de um campo. */
  #fieldExpr(t: PetshopTable, field: string): Field<unknown> {
    const spec = this.#map.specs.find((s) => s.field === field);
    if (!spec) throw new Error(`${this.name}: campo sem coluna: ${field}`);
    const column = t.cols[spec.column]!;
    const suffix = SUFFIX[this.locale];
    if (!suffix || !OWN_TRANSLATABLE[this.name]?.has(field)) return column;
    const own = t.cols[`${spec.column}_${suffix}`]!;
    return sql`COALESCE(NULLIF(${own}, ''), ${column})`;
  }

  /** As condições de um critério (e dos grupos `anyOf`). Critério ligado sem mapeamento é recusado. */
  #conditions(t: PetshopTable, criteria: Criteria): Condition {
    const mapped = CRITERIA[this.name];
    const parts: (Condition | null)[] = [];
    for (const criterion of criteria.criterions()) {
      if (!criterion.isSet()) continue;
      const target = mapped[criterion.name()];
      if (target === undefined) throw new Error(`${this.name}: critério '${criterion.name()}' sem mapeamento`);
      if (target === 'situation:') {
        // a situação do tutor no dia do critério (ver customer-situation.ts)
        parts.push(CriterionTranslator.translate(situationExpr(t, (criterion as SituationCriterion<unknown>).day()), criterion as never));
      } else if (target.startsWith('anyItem:')) {
        // algum item da lista jsonb atende (os itens são números: ids)
        const list = t.cols[TABLES[this.name].specs.find((s) => s.field === target.slice(8))!.column]!;
        const item = fieldOf<number>({ render: () => '(item.value)::bigint' });
        const onItem = CriterionTranslator.translate(item, criterion as never);
        parts.push(onItem && exists(select(sql`1`).from(sql`jsonb_array_elements_text(${list}) AS item`).where(onItem)));
      } else {
        parts.push(CriterionTranslator.translate(this.#fieldExpr(t, target), criterion as never));
      }
    }
    parts.push(CriterionTranslator.anyOf(criteria.anyOf(), (group) => this.#conditions(t, group)));
    return CriterionTranslator.and(parts);
  }

  /**
   * A ordem: a da tabela, salvo a pedida aos tutores (`customerOrderTerms`, com o desempate pelo id). Uma ordem
   * pedida e desconhecida é recusada, como na memória.
   */
  #ordering(t: PetshopTable, criteria: Criteria): SortField[] {
    const orderBy = (criteria as Partial<PetshopCriteria>).orderBy;
    if (orderBy && this.name === 'tutores') {
      const day = (criteria as CustomerCriteria).situationDay;
      const fields = customerOrderTerms(orderBy).map(({ field, desc }) => {
        const expr: Field<unknown> =
          field === 'situation' ? situationExpr(t, customerSituationDay(day)) : t.cols[field === 'createdAt' ? 'created_at' : field]!;
        return desc ? expr.desc() : expr.asc();
      });
      return [...fields, t.cols['id']!.asc()];
    }
    if (orderBy) throw new InvalidRequestException(`${this.name}: ordem desconhecida: ${orderBy}`);
    if (this.name === 'especies') return [fieldOf({ render: () => `${quoteName(t.qualifier)}."pos"` }).asc()];
    return this.#map.keys.map((k) => t.cols[k.column]!.asc());
  }

  async #rows(criteria: Criteria, offset = 0, limit = 0): Promise<Stored[]> {
    const t = this.#map.as(ALIAS);
    const query = select(...this.#map.specs.map((s) => readExpr(t, s).as(s.column)))
      .from(t)
      .where(this.#conditions(t, criteria))
      .orderBy(this.#ordering(t, criteria));
    if (limit > 0) query.limit(limit);
    if (offset > 0) query.offset(offset);
    return (await query.fetch(this.executor)).map((row) => this.#stored(row));
  }

  /** A condição da chave de um registro (ou da chave da interface). */
  #keyCondition(t: PetshopTable, source: Record<string, unknown>): Condition {
    const parts: Condition[] = [];
    for (const key of this.#map.keys) {
      const value = source[key.field];
      if (value === undefined || value === null) throw new InvalidRequestException(`${this.name}: sem a chave (${key.field})`);
      parts.push(t.cols[key.column]!.eq(value));
    }
    return CriterionTranslator.and(parts);
  }

  /** A chave da interface como registro: o `id`, ou os campos da chave composta. */
  #keyRecord(id: K): Record<string, unknown> {
    return typeof id === 'object' && id !== null ? (id as Record<string, unknown>) : { id };
  }

  async #storedByKey(source: Record<string, unknown>): Promise<Stored | null> {
    const t = this.#map.as(ALIAS);
    const rows = await select(...this.#map.specs.map((s) => readExpr(t, s).as(s.column)))
      .from(t)
      .where(this.#keyCondition(t, source))
      .fetch(this.executor);
    return rows[0] ? this.#stored(rows[0]) : null;
  }

  async count(criteria: C): Promise<number> {
    const t = this.#map.as(ALIAS);
    return fetchCount(this.executor, selectCount().from(t).where(this.#conditions(t, criteria)));
  }

  async fetch(criteria: C, offset = 0, limit = 0): Promise<E[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const rows = await this.#rows(criteria, offset, queryLimit);
    return RowCap.fetched(limit, rows.map((row) => this.#entity(row)));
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

  /** Confere que todo campo do registro tem coluna. */
  #check(record: Record<string, unknown>): void {
    for (const field of Object.keys(record)) {
      if (!this.#map.fields.has(field) && record[field] !== undefined) {
        throw new InvalidRequestException(`${this.name}: campo sem coluna: ${field}`);
      }
    }
  }

  async #insert(record: Record<string, unknown>): Promise<void> {
    this.#check(record);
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
    this.#check(record);
    const t = this.#map.table;
    const statement = update(t);
    for (const spec of this.#map.specs) {
      if (spec.key) continue;
      statement.set(t.cols[spec.column] as Column<unknown>, toColumn(spec, record[spec.field]));
    }
    statement.where(this.#keyCondition(t, record));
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
    return deleteFrom(t).where(where ?? noCondition()).execute(this.executor);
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
