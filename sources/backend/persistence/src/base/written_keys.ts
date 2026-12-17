/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The keys a request's writes touched, for the search side (`PersistenceBackendOptions.search`): the repositories
 * report them as they write (`SqlRepositoryBase.changed`), and after the commit the search side reads them from SQL and
 * writes them to the index.
 *
 * One per request's repo (`PersistenceBackend.open`, shared by `withLocale`): a request's transactions run one after
 * the other, so its keys are its current transaction's. Each report asks for a flush after the commit
 * (`transactions.afterCommit`); the first one to run takes every key reported so far, in one `changed`, and the
 * others find none. A transaction rolled back drops its flushes: its keys wait for the request's next commit, when
 * reading them again is harmless. A failure to index is the after-commit tasks' to report (`AfterCommitTasks`): the
 * committed write stands, and the next full indexing writes the key.
 */
import type { SearchChanges, SearchedCollection, SearchKeys } from 'petshop-backend-domain';
import type { TransactionService } from 'wdc-persistence-domain';

export class WrittenKeys {
  #pending = new Map<SearchedCollection, Set<number | string>>();

  constructor(
    readonly transactions: TransactionService,
    /** Writes the keys to the index (after the commit, outside the transaction); a map is the changes by collection. */
    readonly flush: (changes: SearchChanges & ReadonlyMap<SearchedCollection, ReadonlySet<number | string>>) => Promise<void>,
  ) {}

  /** Keys a write touched; flushed after the commit of the current transaction (right away without one). */
  add<C extends SearchedCollection>(collection: C, keys: Iterable<SearchKeys[C]>): void {
    let own = this.#pending.get(collection);
    if (!own) this.#pending.set(collection, (own = new Set()));
    for (const key of keys) own.add(key);
    this.transactions.afterCommit(() => this.#flush());
  }

  async #flush(): Promise<void> {
    if (this.#pending.size === 0) return;
    const changes = this.#pending;
    this.#pending = new Map();
    // each collection's set holds the keys of its type (`add`)
    await this.flush(changes as SearchChanges & typeof changes);
  }
}
