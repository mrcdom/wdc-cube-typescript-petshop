/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * As tabelas em memória (uma `MemoryTable` por coleção, com as colunas de tradução, sob o
 * `MemoryTransactionService`) e as consultas de cada uma (`MemoryQueryBuilder`): o mapeamento dos critérios do
 * núcleo (`XxxCriteria`) para as colunas. Texto traduzível é comparado no idioma da consulta, por isso há um
 * conjunto de consultas por idioma (montado na 1ª vez).
 */
import { COLLECTION_NAMES, keyOf, localizedValue, type CollectionName, type Collections, type Key, type Locale } from 'petshop-backend-domain';
import { MemoryQueryBuilder, type MemoryQuery, type MemoryTable, type MemoryTransactionService } from 'wdc-framework-memory';
import { MAPPINGS } from './queries';
import type { QueryMapping } from './queries/query-mapping';

/** As tabelas, por coleção. */
export type Tables = { [N in CollectionName]: MemoryTable<Collections[N], Key> };

/** Cria as tabelas (vazias) sob o serviço de transações. */
export function createTables(tx: MemoryTransactionService): Tables {
  const tables = {} as Record<CollectionName, MemoryTable<object, Key>>;
  for (const name of COLLECTION_NAMES) tables[name] = tx.table<object, Key>(name, (row) => keyOf(name, row as never));
  return tables as unknown as Tables;
}

/** As consultas, por coleção; o bean é a própria linha (a projeção é a entidade inteira, ver `repository.ts`). */
export type Queries = { [N in CollectionName]: MemoryQuery<Collections[N], Collections[N]> };

/** Monta as consultas das tabelas num idioma. Sem ordenação declarada: a ordem é a da tabela (a de inclusão). */
export function buildQueries(tables: Tables, locale: Locale): Queries {
  const t = (field: string) => (row: object) => localizedValue(row, field, locale) as string;
  const queries = {} as Record<CollectionName, unknown>;
  for (const name of COLLECTION_NAMES) {
    const map = (MAPPINGS[name] as QueryMapping<typeof name>)(t, tables);
    queries[name] = map(new MemoryQueryBuilder<Collections[typeof name], Collections[typeof name]>().setTable(tables[name])).build();
  }
  return queries as Queries;
}
