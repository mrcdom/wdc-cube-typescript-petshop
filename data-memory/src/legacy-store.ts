/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * TEMPORÁRIO: área ainda não migrada.
 *
 * O acesso antigo à base (`ctx.db`, interface `Store` do núcleo) sobre as MESMAS MemoryTables dos repositórios: as
 * áreas que ainda não migraram leem e gravam aqui, e as escritas passam pela transação do pedido (desfeitas num
 * erro, gravadas no diário no commit) como as dos repositórios. Uma visão por idioma, guardada (os caches por versão
 * das coleções, `memo` em resources/shared.ts, valem entre pedidos). Some quando a última área migrar.
 */
import {
  COLLECTION_NAMES,
  delocalize,
  keyOf,
  localize,
  type CollectionName,
  type Collections,
  type Key,
  type LegacyCollection,
  type Locale,
  type Store,
} from 'petshop-core';
import type { Tables } from './tables';

/** TEMPORÁRIO: uma coleção vista num idioma: os registros com os campos traduzíveis no idioma (cópias em cache). */
class LocalizedCollection<N extends CollectionName> implements LegacyCollection<Collections[N]> {
  #version = -1;
  #list: Collections[N][] = [];
  #byKey = new Map<Key, Collections[N]>();
  #indexes = new Map<string, Map<unknown, Collections[N][]>>();

  constructor(
    private readonly name: N,
    private readonly tables: Tables,
    private readonly locale: Locale,
  ) {}

  get #table() {
    return this.tables[this.name];
  }

  #sync(): void {
    const table = this.#table;
    if (this.#version === table.version) return;
    this.#version = table.version;
    this.#byKey = new Map();
    for (const [key, record] of table.entries()) this.#byKey.set(key, localize(this.name, record as Collections[N], this.locale));
    this.#list = [...this.#byKey.values()];
    this.#indexes.clear();
  }

  get version(): number {
    return this.#table.version;
  }

  get size(): number {
    return this.#table.size;
  }

  all(): readonly Collections[N][] {
    this.#sync();
    return this.#list;
  }

  get(key: Key): Collections[N] | undefined {
    this.#sync();
    return this.#byKey.get(key);
  }

  by<K extends keyof Collections[N]>(field: K, value: Collections[N][K]): readonly Collections[N][] {
    this.#sync();
    let index = this.#indexes.get(field as string);
    if (!index) {
      index = new Map();
      for (const record of this.#list) {
        const v = record[field];
        let list = index.get(v);
        if (!list) index.set(v, (list = []));
        list.push(record);
      }
      this.#indexes.set(field as string, index);
    }
    return index.get(value) ?? [];
  }

  nextId(): number {
    return this.#table.nextId();
  }
}

/** TEMPORÁRIO: a base no idioma de um pedido. */
class LegacyStore implements Store {
  readonly #collections: { [N in CollectionName]?: LocalizedCollection<N> } = {};

  constructor(
    private readonly views: LegacyViews,
    private readonly tables: Tables,
    readonly locale: Locale,
  ) {}

  view(locale: Locale): Store {
    return this.views.view(locale);
  }

  c<N extends CollectionName>(name: N): LegacyCollection<Collections[N]> {
    let collection = this.#collections[name] as LocalizedCollection<N> | undefined;
    if (!collection) {
      collection = new LocalizedCollection(name, this.tables, this.locale);
      (this.#collections as Record<CollectionName, unknown>)[name] = collection;
    }
    return collection;
  }

  insert<N extends CollectionName>(name: N, record: Omit<Collections[N], 'id'>): Collections[N] {
    const full = { ...record, id: this.tables[name].nextId() } as unknown as Collections[N];
    return this.put(name, full);
  }

  put<N extends CollectionName>(name: N, record: Collections[N]): Collections[N] {
    const table = this.tables[name];
    const key = keyOf(name, record);
    const stored = table.get(key) as Collections[N] | undefined;
    const row = delocalize(name, record, stored, this.locale);
    if (stored) table.update(row);
    else table.insert(row);
    return localize(name, table.get(key) as Collections[N], this.locale);
  }

  patch<N extends CollectionName>(name: N, key: Key, fields: Partial<Collections[N]>): Collections[N] | undefined {
    const current = this.c(name).get(key);
    return current ? this.put(name, { ...current, ...fields }) : undefined;
  }

  remove(name: CollectionName, key: Key): boolean {
    return this.tables[name].delete(key);
  }

  counts(): Record<CollectionName, number> {
    const counts = {} as Record<CollectionName, number>;
    for (const name of COLLECTION_NAMES) counts[name] = this.tables[name].size;
    return counts;
  }
}

/** TEMPORÁRIO: as visões por idioma das tabelas (uma por idioma, guardadas). */
export class LegacyViews {
  readonly #views = new Map<Locale, Store>();

  constructor(private readonly tables: Tables) {}

  view(locale: Locale): Store {
    let view = this.#views.get(locale);
    if (!view) this.#views.set(locale, (view = new LegacyStore(this, this.tables, locale)));
    return view;
  }
}
