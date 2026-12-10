/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A base em memória: a semente mais as alterações do diário. As escritas de um pedido ficam
 * pendentes e vão ao diário juntas (`flush`), antes de a resposta sair: um F5 logo depois já as vê.
 * Índices por campo são montados sob demanda e descartados quando a coleção muda.
 */
import type { Locale } from '../i18n/i18n';
import type { Change } from './journal';
import { delocalize, localize } from './localized';
import { COLLECTION_NAMES, keyOf, type CollectionName, type Collections, type Key, type SeedData } from './schema';

/** Uma coleção: registros por chave, com cópia em lista e índices refeitos sob demanda. */
export class Collection<T> {
  readonly map = new Map<Key, T>();
  /** Muda a cada alteração (para caches de quem lê). */
  version = 0;
  #list: T[] | undefined;
  #indexes = new Map<string, Map<unknown, T[]>>();
  #maxId = 0;

  constructor(readonly name: CollectionName) {}

  /** Todos os registros, na ordem das chaves (lista nova a cada mudança; não alterar). */
  all(): readonly T[] {
    this.#list ??= [...this.map.values()];
    return this.#list;
  }

  /** Um registro pela chave. */
  get(key: Key): T | undefined {
    return this.map.get(key);
  }

  /** Quantidade de registros. */
  get size(): number {
    return this.map.size;
  }

  /** Registros pelo valor de um campo (índice montado na 1ª consulta). */
  by<K extends keyof T>(field: K, value: T[K]): readonly T[] {
    let index = this.#indexes.get(field as string);
    if (!index) {
      index = new Map();
      for (const record of this.map.values()) {
        const v = record[field];
        let list = index.get(v);
        if (!list) index.set(v, (list = []));
        list.push(record);
      }
      this.#indexes.set(field as string, index);
    }
    return index.get(value) ?? [];
  }

  /** Próximo id numérico livre. */
  nextId(): number {
    return ++this.#maxId;
  }

  /** @internal */
  set(key: Key, record: T | null): void {
    if (record === null) this.map.delete(key);
    else this.map.set(key, record);
    if (typeof key === 'number' && key > this.#maxId) this.#maxId = key;
    this.version++;
    this.#list = undefined;
    this.#indexes.clear();
  }
}

type CollectionsOf = { [N in CollectionName]: Collection<Collections[N]> };

/** A base, com as colunas de tradução. Os pedidos a leem e gravam por uma visão no idioma deles (`view`). */
export class Database {
  readonly #collections = {} as CollectionsOf;
  #pending: Change[] = [];

  constructor(seed: SeedData) {
    for (const name of COLLECTION_NAMES) {
      const collection = new Collection<Collections[typeof name]>(name);
      for (const record of seed[name]) collection.set(keyOf(name, record), record);
      collection.version = 0;
      (this.#collections as Record<CollectionName, unknown>)[name] = collection;
    }
  }

  /** Uma coleção. */
  c<N extends CollectionName>(name: N): Collection<Collections[N]> {
    return this.#collections[name];
  }

  /** Aplica alterações do diário (na partida). */
  replay(changes: readonly Change[]): void {
    for (const change of changes) {
      const collection = this.#collections[change.collection] as Collection<unknown> | undefined;
      collection?.set(change.key, change.value);
    }
  }

  /** Inclui um registro com id novo (o `id` do argumento é ignorado). */
  insert<N extends CollectionName>(name: N, record: Omit<Collections[N], 'id'>): Collections[N] {
    const collection = this.#collections[name];
    const full = { ...record, id: collection.nextId() } as unknown as Collections[N];
    this.put(name, full);
    return full;
  }

  /** Grava (inclui ou substitui) um registro. */
  put<N extends CollectionName>(name: N, record: Collections[N]): Collections[N] {
    const key = keyOf(name, record);
    this.#collections[name].set(key, record);
    this.#pending.push({ collection: name, key, value: record });
    return record;
  }

  /** Altera campos de um registro existente (registro novo, o antigo fica intacto). */
  patch<N extends CollectionName>(name: N, key: Key, fields: Partial<Collections[N]>): Collections[N] | undefined {
    const current = this.#collections[name].get(key);
    if (!current) return undefined;
    return this.put(name, { ...current, ...fields });
  }

  /** Exclui um registro. */
  remove(name: CollectionName, key: Key): boolean {
    const collection = this.#collections[name];
    if (!collection.get(key)) return false;
    collection.set(key, null);
    this.#pending.push({ collection: name, key, value: null });
    return true;
  }

  /** Retira as alterações ainda não gravadas no diário. */
  takePending(): Change[] {
    const pending = this.#pending;
    this.#pending = [];
    return pending;
  }

  /** Quantidade de registros por coleção. */
  counts(): Record<CollectionName, number> {
    const counts = {} as Record<CollectionName, number>;
    for (const name of COLLECTION_NAMES) counts[name] = this.#collections[name].size;
    return counts;
  }

  readonly #views = new Map<Locale, Store>();

  /** A base vista num idioma (uma por idioma: os caches por visão valem entre pedidos). */
  view(locale: Locale): Store {
    let view = this.#views.get(locale);
    if (!view) this.#views.set(locale, (view = new Store(this, locale)));
    return view;
  }
}

/** Uma coleção vista num idioma: os mesmos registros, com os campos traduzíveis no idioma (cópias em cache). */
export class LocalizedCollection<T> {
  #version = -1;
  #list: T[] = [];
  #byKey = new Map<Key, T>();
  #indexes = new Map<string, Map<unknown, T[]>>();

  constructor(
    private readonly base: Collection<T>,
    private readonly locale: Locale,
  ) {}

  #sync(): void {
    if (this.#version === this.base.version && this.#list.length === this.base.size) return;
    this.#version = this.base.version;
    this.#byKey = new Map();
    for (const [key, record] of this.base.map) this.#byKey.set(key, localize(this.base.name, record, this.locale));
    this.#list = [...this.#byKey.values()];
    this.#indexes.clear();
  }

  /** Muda a cada alteração (para caches de quem lê). */
  get version(): number {
    return this.base.version;
  }

  get size(): number {
    return this.base.size;
  }

  all(): readonly T[] {
    this.#sync();
    return this.#list;
  }

  get(key: Key): T | undefined {
    this.#sync();
    return this.#byKey.get(key);
  }

  by<K extends keyof T>(field: K, value: T[K]): readonly T[] {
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
    return this.base.nextId();
  }
}

type LocalizedOf = { [N in CollectionName]?: LocalizedCollection<Collections[N]> };

/** A base no idioma de um pedido: o que os recursos usam (`ctx.db`). */
export class Store {
  readonly #collections: LocalizedOf = {};

  constructor(
    readonly database: Database,
    readonly locale: Locale,
  ) {}

  /** Uma coleção, no idioma. */
  c<N extends CollectionName>(name: N): LocalizedCollection<Collections[N]> {
    let collection = this.#collections[name] as LocalizedCollection<Collections[N]> | undefined;
    if (!collection) {
      collection = new LocalizedCollection(this.database.c(name), this.locale);
      (this.#collections as Record<CollectionName, unknown>)[name] = collection;
    }
    return collection;
  }

  /** Inclui um registro com id novo (o texto vale para o idioma do pedido e para o padrão). */
  insert<N extends CollectionName>(name: N, record: Omit<Collections[N], 'id'>): Collections[N] {
    const full = { ...record, id: this.database.c(name).nextId() } as unknown as Collections[N];
    return this.put(name, full);
  }

  /** Grava (inclui ou substitui); devolve o registro como o pedido o vê. */
  put<N extends CollectionName>(name: N, record: Collections[N]): Collections[N] {
    const stored = this.database.c(name).get(keyOf(name, record));
    const saved = this.database.put(name, delocalize(name, record, stored, this.locale));
    return localize(name, saved, this.locale);
  }

  /** Altera campos de um registro existente. */
  patch<N extends CollectionName>(name: N, key: Key, fields: Partial<Collections[N]>): Collections[N] | undefined {
    const current = this.c(name).get(key);
    return current ? this.put(name, { ...current, ...fields }) : undefined;
  }

  /** Exclui um registro. */
  remove(name: CollectionName, key: Key): boolean {
    return this.database.remove(name, key);
  }

  /** Quantidade de registros por coleção. */
  counts(): Record<CollectionName, number> {
    return this.database.counts();
  }
}
