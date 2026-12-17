/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The keys written while the search side is built in the background (`PersistenceBackendOptions.searchInBackground`):
 * the committed transactions' changes, held until the build is done and then indexed at once. A build reads SQL as it
 * goes, so a row written after the build read it would be lost without them.
 */
import type { SearchChanges, SearchedCollection, SearchKeys } from 'petshop-backend-domain';

export class HeldChanges implements SearchChanges {
  #keys = new Map<SearchedCollection, Set<number | string>>();

  get size(): number {
    return this.#keys.size;
  }

  get<C extends SearchedCollection>(collection: C): ReadonlySet<SearchKeys[C]> | undefined {
    // each collection's set holds the keys of its type (`add`)
    return this.#keys.get(collection) as ReadonlySet<SearchKeys[C]> | undefined;
  }

  /** Adds a transaction's changes (`WrittenKeys`), by collection. */
  add(changes: ReadonlyMap<SearchedCollection, ReadonlySet<number | string>>): void {
    for (const [collection, keys] of changes) {
      let own = this.#keys.get(collection);
      if (!own) this.#keys.set(collection, (own = new Set()));
      for (const key of keys) own.add(key);
    }
  }

  /** The changes held so far, leaving none. */
  take(): HeldChanges {
    const taken = new HeldChanges();
    taken.#keys = this.#keys;
    this.#keys = new Map();
    return taken;
  }
}
