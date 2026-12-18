/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The transactional outbox of the search side (`search_outbox`, migration 7): the repositories report the keys a write
 * touched (`SqlRepositoryBase.changed`) as rows of the table, in the write's own transaction; each report asks for a
 * drain after the commit (`transactions.afterCommit`). A rolled-back transaction leaves no row and drops its drains.
 * The backend drains the table (`PersistenceBackend`): it claims rows (`claimed_until`, a lease: `FOR UPDATE SKIP
 * LOCKED`, so two processes over one database never take the same row), indexes their keys in one `changed`, and
 * deletes the rows it claimed; a failure releases them, counts the attempt and puts the next one off.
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
  /**
   * Claims rows free — no lease, or an expired one — for `leaseMs`, the oldest first, up to `limit`, and answers them
   * (in the order of their ids): the rows due (a fresh one, never attempted, for `graceMs` at least), every row with `all` (the start, the end of a
   * build), only those of `ids` when given (a commit's own). One statement, so its own short transaction: the rows another process is
   * claiming are skipped (`FOR UPDATE SKIP LOCKED`), and those it claimed are no longer free when this one reads them.
   */
  async claim(executor: SqlExecutor, limit: number, leaseMs: number, all: boolean, ids?: readonly number[], graceMs = 0): Promise<OutboxRow[]> {
    const { rows } = await executor.query(
      `UPDATE search_outbox SET claimed_until = now() + make_interval(secs => $3::double precision / 1000)
        WHERE id IN (SELECT id FROM search_outbox
                      WHERE (claimed_until IS NULL OR claimed_until <= now())
                        AND ($2 OR due_at <= now() - make_interval(secs => CASE WHEN attempts = 0 THEN $5::double precision / 1000 ELSE 0 END))
                        AND ($4::bigint[] IS NULL OR id = ANY($4::bigint[]))
                      ORDER BY id LIMIT $1
                      FOR UPDATE SKIP LOCKED)
        RETURNING id, collection, key, attempts`,
      [limit, all, leaseMs, ids === undefined ? null : [...ids], graceMs],
    );
    return rows
      .map((row) => {
        const collection = String(row['collection']) as SearchedCollection;
        const key = String(row['key']);
        return { id: Number(row['id']), collection, key: TEXT_KEYED.has(collection) ? key : Number(key), attempts: Number(row['attempts']) };
      })
      .sort((a, b) => a.id - b.id);
  },

  /** Deletes the rows indexed. */
  async done(executor: SqlExecutor, ids: readonly number[]): Promise<void> {
    await executor.query(`DELETE FROM search_outbox WHERE id = ANY($1::bigint[])`, [ids]);
  },

  /** Counts a failed attempt on the rows, puts their next one off by `delayMs` and releases them. */
  async failed(executor: SqlExecutor, ids: readonly number[], delayMs: number, error: string): Promise<void> {
    await executor.query(
      `UPDATE search_outbox
          SET attempts = attempts + 1, due_at = now() + make_interval(secs => $2::double precision / 1000), error = $3, claimed_until = NULL
        WHERE id = ANY($1::bigint[])`,
      [ids, delayMs, error.slice(0, 2000)],
    );
  },

  /** Releases rows claimed and not indexed (the drain stopped by an error of its own). */
  async release(executor: SqlExecutor, ids: readonly number[]): Promise<void> {
    await executor.query(`UPDATE search_outbox SET claimed_until = NULL WHERE id = ANY($1::bigint[])`, [ids]);
  },

  /** How many of the rows are still claimed (by another process, indexing them). */
  async claimed(executor: SqlExecutor, ids: readonly number[]): Promise<number> {
    const { rows } = await executor.query(`SELECT count(*) AS n FROM search_outbox WHERE id = ANY($1::bigint[]) AND claimed_until > now()`, [ids]);
    return Number(rows[0]?.['n'] ?? 0);
  },

  /** How many rows there are (the tests, the demo's state). */
  async size(executor: SqlExecutor): Promise<number> {
    const { rows } = await executor.query(`SELECT count(*) AS n FROM search_outbox`, []);
    return Number(rows[0]?.['n'] ?? 0);
  },
};

export class SearchOutbox {
  /** The rows this repo wrote and has not handed to a drain yet. */
  #written: number[] = [];

  constructor(
    readonly transactions: TransactionService,
    /** Drains the outbox's rows of a commit (after it, outside the transaction). */
    readonly committed: (ids: readonly number[]) => Promise<void>,
  ) {}

  /** Keys a write touched: rows of the outbox in the current transaction, drained after its commit. */
  async add<C extends SearchedCollection>(executor: SqlExecutor, collection: C, keys: Iterable<SearchKeys[C]>): Promise<void> {
    const texts = [...new Set([...keys].map(String))];
    if (texts.length === 0) return;
    const { rows } = await executor.query(`INSERT INTO search_outbox (collection, key) SELECT $1, unnest($2::text[]) RETURNING id`, [collection, texts]);
    this.#written.push(...rows.map((row) => Number(row['id'])));
    this.transactions.afterCommit(() => this.#drain());
  }

  /** The rows written so far, handed to a drain (those of a transaction rolled back no longer exist: nothing to do). */
  #drain(): Promise<void> {
    const ids = this.#written;
    if (ids.length === 0) return Promise.resolve();
    this.#written = [];
    return this.committed(ids);
  }
}
