/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * TEMPORÁRIO: área ainda não migrada.
 *
 * O acesso de antes da fase 1 (`ctx.db`): a base inteira, síncrona, por coleção, no idioma do pedido. As áreas que
 * ainda não passaram para os repositórios (customers, schedule, catalog, sales, reports, campaigns) usam isto; o
 * `data-memory` o implementa sobre as MESMAS MemoryTables dos repositórios (`legacy-store.ts`), então o que uma área
 * grava por aqui a outra lê pelo repositório, na mesma transação. Some quando a última área migrar (ver
 * docs/plano-backends.md, "Como migrar uma área").
 */
import type { Locale } from '../i18n/i18n';
import type { CollectionName, Collections, Key } from '../data/schema';

/** TEMPORÁRIO: uma coleção vista no idioma do pedido (os registros sem as colunas de tradução). */
export interface LegacyCollection<T> {
  /** Muda a cada alteração (para caches de quem lê). */
  readonly version: number;
  readonly size: number;
  /** Todos os registros, na ordem da tabela (não alterar). */
  all(): readonly T[];
  get(key: Key): T | undefined;
  /** Registros pelo valor de um campo (índice montado sob demanda). */
  by<K extends keyof T>(field: K, value: T[K]): readonly T[];
  nextId(): number;
}

/** TEMPORÁRIO: a base no idioma de um pedido (`ctx.db`). */
export interface Store {
  readonly locale: Locale;
  /** A mesma base vista noutro idioma. */
  view(locale: Locale): Store;
  c<N extends CollectionName>(name: N): LegacyCollection<Collections[N]>;
  /** Inclui um registro com id novo (o texto vale para o idioma do pedido e para o padrão). */
  insert<N extends CollectionName>(name: N, record: Omit<Collections[N], 'id'>): Collections[N];
  /** Grava (inclui ou substitui); devolve o registro como o pedido o vê. */
  put<N extends CollectionName>(name: N, record: Collections[N]): Collections[N];
  /** Altera campos de um registro existente. */
  patch<N extends CollectionName>(name: N, key: Key, fields: Partial<Collections[N]>): Collections[N] | undefined;
  remove(name: CollectionName, key: Key): boolean;
  /** Quantidade de registros por coleção. */
  counts(): Record<CollectionName, number>;
}
