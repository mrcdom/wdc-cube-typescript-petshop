/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The transactional outbox of the search side (`search_outbox`, migration 7): the repositories report the keys a write
 * touched (`SqlRepositoryBase.changed`) as rows of the table, in the write's own transaction; each report asks for a
 * drain after the commit (`transactions.afterCommit`). A rolled-back transaction leaves no row and drops its drains.
 * The backend drains the table (`PersistenceBackend`): it reads the rows due, indexes their keys in one `changed`, and
 * deletes the rows it read; a failure leaves them, counts the attempt and puts the next one off.
 *
 * One per request's repo (`PersistenceBackend.open`, shared by `withLocale`), over the repositories' executor (the
 * request's transaction).
 */
import type { SearchChanges, SearchedCollection, SearchKeys } from 'petshop-backend-domain';
import type { TransactionService } from 'wdc-persistence-domain';
import type { SqlExecutor } from 'wdc-persistence-sql';

/** The reports whose keys are texts (the others are numbers). */
const TEXT_KEYED: ReadonlySet<SearchedCollection> = new Set<SearchedCollection>(['species']);

/** A row of the outbox. */
export interface OutboxRow {
  readonly id: number;
  readonly collection: SearchedCollection;
  readonly key: number | string;
  readonly attempts: number;
}

/** The keys of some rows, by collection: what `SearchBackend.changed` reads. */
export class OutboxChanges implements SearchChanges {
  readonly #keys = new Map<SearchedCollection, Set<number | string>>();

  constructor(rows: readonly OutboxRow[]) {
    for (const row of rows) {
      let own = this.#keys.get(row.collection);
      if (!own) this.#keys.set(row.collection, (own = new Set()));
      own.add(row.key);
    }
  }

  get<C extends SearchedCollection>(collection: C): ReadonlySet<SearchKeys[C]> | undefined {
    // each collection's set holds the keys of its type (`OutboxRow.key`, read by `TEXT_KEYED`)
    return this.#keys.get(collection) as ReadonlySet<SearchKeys[C]> | undefined;
  }
}

/** The statements over the outbox, through an executor. */
export const outbox = {
  /** The rows due (every row with `all`: the start, the end of a build), the oldest first, up to `limit`. */
  async due(executor: SqlExecutor, limit: number, all: boolean): Promise<OutboxRow[]> {
    const { rows } = await executor.query(`SELECT id, collection, key, attempts FROM search_outbox WHERE $2 OR due_at <= now() ORDER BY id LIMIT $1`, [
      limit,
      all,
    ]);
    return rows.map((row) => {
      const collection = String(row['collection']) as SearchedCollection;
      const key = String(row['key']);
      return { id: Number(row['id']), collection, key: TEXT_KEYED.has(collection) ? key : Number(key), attempts: Number(row['attempts']) };
    });
  },

  /** Deletes the rows indexed. */
  async done(executor: SqlExecutor, ids: readonly number[]): Promise<void> {
    await executor.query(`DELETE FROM search_outbox WHERE id = ANY($1::bigint[])`, [ids]);
  },

  /** Counts a failed attempt on the rows and puts their next one off by `delayMs`. */
  async failed(executor: SqlExecutor, ids: readonly number[], delayMs: number, error: string): Promise<void> {
    await executor.query(
      `UPDATE search_outbox SET attempts = attempts + 1, due_at = now() + make_interval(secs => $2::double precision / 1000), error = $3 WHERE id = ANY($1::bigint[])`,
      [ids, delayMs, error.slice(0, 2000)],
    );
  },

  /** How many rows there are (the tests, the demo's state). */
  async size(executor: SqlExecutor): Promise<number> {
    const { rows } = await executor.query(`SELECT count(*) AS n FROM search_outbox`, []);
    return Number(rows[0]?.['n'] ?? 0);
  },
};

export class SearchOutbox {
  constructor(
    readonly transactions: TransactionService,
    /** Drains the outbox (after the commit, outside the transaction). */
    readonly committed: () => Promise<void>,
  ) {}

  /** Keys a write touched: rows of the outbox in the current transaction, drained after its commit. */
  async add<C extends SearchedCollection>(executor: SqlExecutor, collection: C, keys: Iterable<SearchKeys[C]>): Promise<void> {
    const texts = [...new Set([...keys].map(String))];
    if (texts.length === 0) return;
    await executor.query(`INSERT INTO search_outbox (collection, key) SELECT $1, unnest($2::text[])`, [collection, texts]);
    this.transactions.afterCommit(this.committed);
  }
}
