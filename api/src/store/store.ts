/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A base em memória: a semente mais as alterações do diário. As escritas de um pedido ficam
 * pendentes e vão ao diário juntas (`flush`), antes de a resposta sair: um F5 logo depois já as vê.
 * Índices por campo são montados sob demanda e descartados quando a coleção muda.
 */
import type { Change } from './journal';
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

/** A base. */
export class Store {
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
}
