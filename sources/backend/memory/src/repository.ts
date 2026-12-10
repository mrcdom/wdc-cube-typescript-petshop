/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O repositório em memória, comum às 21 coleções: os critérios e a ordem pela consulta da coleção
 * (`MemoryQuery`, ver `tables.ts`), as linhas pela `MemoryTable` (escritas rastreadas pela transação) e a visão por
 * idioma pelas regras do núcleo (`localize`/`delocalize`). As regras que todo backend cumpre estão em
 * `petshop-backend-domain/src/data/repositories.ts`.
 */
import { delocalize, keyOf, localize, type CollectionName, type Collections, type Key, type Locale, type PetshopRepository } from 'petshop-backend-domain';
import { InvalidRequestException, ReadOnlyRepository, RowCap, type Criteria, type Page } from 'wdc-framework-domain';
import { cloneRow, type MemoryQuery, type MemoryTable } from 'wdc-framework-memory';

/** O que um repositório da coleção `N` usa. */
export interface RepositorySpec<N extends CollectionName> {
  readonly name: N;
  readonly table: MemoryTable<Collections[N], Key>;
  readonly query: MemoryQuery<Collections[N], Collections[N]>;
  readonly locale: Locale;
}

/**
 * Repositório de uma coleção. `E` é a entidade como o contexto a vê; `K`, a chave da interface (a da tabela, salvo
 * no estoque: ver `StockLevelRepository`).
 */
export class MemoryRepository<N extends CollectionName, E extends object, C extends Criteria, K> implements PetshopRepository<E, C, K> {
  constructor(
    protected readonly spec: RepositorySpec<N>,
    /** Chave da interface → chave da tabela. */
    protected readonly tableKey: (key: K) => Key = (key) => key as Key,
  ) {}

  /** A entidade de uma linha guardada: cópia, no idioma do contexto. */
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
    const row = this.spec.table.get(this.tableKey(id));
    return row ? this.entity(row) : null;
  }

  async list(criteria: C): Promise<E[]> {
    return this.spec.query.rows(criteria).map((row) => this.entity(row));
  }

  /** Carimbo de versão: a tabela (comum aos contextos) e a sua versão (muda a cada escrita). */
  version(): { owner: object; version: number } {
    return { owner: this.spec.table, version: this.spec.table.version };
  }

  /** A projeção é a entidade inteira (ver o núcleo): o valor é ignorado. */
  newProjection(): E {
    return {} as E;
  }

  async insert(bean: E): Promise<boolean> {
    const record = bean as unknown as Collections[N] & { id?: Key };
    if (record.id === undefined || record.id === 0) record.id = this.spec.table.nextId();
    this.spec.table.insert(delocalize(this.spec.name, record, undefined, this.spec.locale));
    return true;
  }

  async update(newBean: E): Promise<boolean> {
    const key = keyOf(this.spec.name, newBean as unknown as Collections[N]);
    if (key === undefined || key === null) throw new InvalidRequestException(`update of ${this.spec.name} without the key`);
    const stored = this.spec.table.get(key);
    if (!stored) return false;
    const seen = localize(this.spec.name, stored as Collections[N], this.spec.locale);
    return this.spec.table.update(delocalize(this.spec.name, { ...seen, ...newBean } as Collections[N], stored as Collections[N], this.spec.locale));
  }

  async insertOrUpdate(newBean: E, oldBean?: E | null): Promise<boolean> {
    return oldBean == null ? this.insert(newBean) : this.update(newBean);
  }

  async delete(criteria: C): Promise<number> {
    let n = 0;
    for (const row of this.spec.query.rows(criteria)) if (this.spec.table.delete(keyOf(this.spec.name, row as Collections[N]))) n++;
    return n;
  }

  async save(bean: E): Promise<E> {
    const key = keyOf(this.spec.name, bean as unknown as Collections[N]);
    const stored = this.spec.table.get(key);
    const record = delocalize(this.spec.name, bean as unknown as Collections[N], stored as Collections[N] | undefined, this.spec.locale);
    if (stored) this.spec.table.update(record);
    else this.spec.table.insert(record);
    return this.entity(this.spec.table.get(key)!);
  }

  async create(fields: Omit<E, 'id'>): Promise<E> {
    return this.save({ ...fields, id: this.spec.table.nextId() } as unknown as E);
  }
}
