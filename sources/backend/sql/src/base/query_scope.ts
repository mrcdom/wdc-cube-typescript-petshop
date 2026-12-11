/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The request's data that a static mapping (`XxxRepositoryImpl.QUERY`) needs while a statement is built: the language
 * of the translatable columns and the reference day of the derived fields (the customer's situation).
 *
 * The mappings are static, as in Java (`JsonQueryBuilder` built once per entity), and their column getters receive
 * only the table. The Java store gets the `DSLContext` the same way, from a holder (`StoreDSLContext.BEAN`). Here the
 * holder is a scope that only exists while a statement is **built and rendered**, which is synchronous
 * (`QueryScope.run`): no `await` happens inside it, so two requests served at the same time (Nest) never see each
 * other's scope. The statement then runs on the repository's own executor.
 */
import type { Locale } from 'petshop-backend-domain';

/** The request's data while a statement is built. */
export interface QueryScope {
  /** The language of the translatable columns (read and compared in it). */
  readonly locale: Locale;
  /** The reference day (`YYYY-MM-DD`) of the derived fields. */
  readonly day: string;
}

let current: QueryScope | undefined;

export const QueryScope = {
  /** Runs `work` (synchronous: building and rendering a statement) in the scope. */
  run<T>(scope: QueryScope, work: () => T): T {
    const previous = current;
    current = scope;
    try {
      return work();
    } finally {
      current = previous;
    }
  },

  /** The current scope; a mapping used outside a repository's statement is an error. */
  current(): QueryScope {
    if (!current) throw new Error('petshop: a translatable or derived column was read outside a repository statement (QueryScope.run)');
    return current;
  },
} as const;
