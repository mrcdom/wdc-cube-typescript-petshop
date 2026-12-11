/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What a static mapping (`XxxRepositoryImpl.QUERY`, a `MemoryQueryBuilder`) reads while a query runs: the database of
 * the backend serving the request (its tables), the language of the translatable columns and the reference day of the
 * derived fields (the customer's situation).
 *
 * The mappings are static, as in SQL (and in Java); their row sources and column getters reach the request through
 * this scope, which only exists while a query runs (`MemoryScope.run`). A memory query is synchronous: nothing else
 * runs inside it, so two backends (or two requests) never see each other's scope.
 */
import type { Locale } from 'petshop-backend-domain';
import type { MemoryIndex, MemoryTable, RowSource } from 'wdc-framework-memory';
import type { MemoryDb } from '../tables';

/** The request's data while a query runs. */
export interface MemoryScope {
  readonly db: MemoryDb;
  /** The language of the translatable columns (read and compared in it). */
  readonly locale: Locale;
  /** The reference day (`YYYY-MM-DD`) of the derived fields. */
  readonly day: string;
}

let current: MemoryScope | undefined;

export const MemoryScope = {
  /** Runs `work` (synchronous: a query or a write) in the scope. */
  run<T>(scope: MemoryScope, work: () => T): T {
    const previous = current;
    current = scope;
    try {
      return work();
    } finally {
      current = previous;
    }
  },

  /** The current scope; a mapping used outside a repository's query is an error. */
  current(): MemoryScope {
    if (!current) throw new Error('petshop: a memory mapping was read outside a repository query (MemoryScope.run)');
    return current;
  },

  /**
   * The rows of a table of the scope's database, for a static mapping (`setTable`): the table is looked up at each
   * read, and so are its indexes (a join by key uses the index of the current database's table).
   */
  source<R extends object>(tableOf: (db: MemoryDb) => MemoryTable<R, unknown>): RowSource<R> {
    const indexes = new WeakMap<MemoryTable<R, unknown>, Map<unknown, MemoryIndex<R, unknown, unknown>>>();
    return {
      rows: () => tableOf(MemoryScope.current().db).rows(),
      index: <V>(valueOf: (row: R) => V | null | undefined) => ({
        get(value: V | null | undefined): Readonly<R>[] {
          const table = tableOf(MemoryScope.current().db);
          let byFunction = indexes.get(table);
          if (!byFunction) indexes.set(table, (byFunction = new Map()));
          let index = byFunction.get(valueOf);
          if (!index) byFunction.set(valueOf, (index = table.index(valueOf) as MemoryIndex<R, unknown, unknown>));
          return index.get(value);
        },
      }),
    };
  },
} as const;
