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
import { count, cte, deleteFrom, insertInto, or, select, sql, unnestTable, update, type SqlExecutor } from 'wdc-persistence-sql';
import { EN_SEARCH_OUTBOX } from './en_search_outbox';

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

const O = EN_SEARCH_OUTBOX;

/** The database's clock (`timestamptz`), as the leases and the due times compare with it. */
const NOW = sql<string>`now()`;

/** `now()` plus some milliseconds (bound). */
const nowPlus = (ms: number) => sql<string>`now() + make_interval(secs => ${ms}::double precision / 1000)`;

/** The statements over the outbox, through an executor. */
export const outbox = {
  /**
   * Claims rows free — no lease, or an expired one — for `leaseMs`, the oldest first, up to `limit`, and answers them
   * (in the order of their ids): the rows due (a fresh one, never attempted, for `graceMs` at least), every row with `all` (the start, the end of a
   * build), only those of `ids` when given (a commit's own). One statement, so its own short transaction: the rows another process is
   * claiming are skipped (`FOR UPDATE SKIP LOCKED`), and those it claimed are no longer free when this one reads them.
   */
  async claim(executor: SqlExecutor, limit: number, leaseMs: number, all: boolean, ids?: readonly number[], graceMs = 0): Promise<OutboxRow[]> {
    const o = O.as('o');
    // a fresh row waits `graceMs` (its commit drains it first); a retried one, until it is due
    const due = sql<string>`now() - make_interval(secs => CASE WHEN ${o.ATTEMPTS} = 0 THEN ${graceMs}::double precision / 1000 ELSE 0 END)`;
    // prettier-ignore
    const free = cte('free', select(o.ID)
      .from(o)
      .where(
        or(o.CLAIMED_UNTIL.isNull(), o.CLAIMED_UNTIL.le(NOW)),
        all ? null : o.DUE_AT.le(due),
        ids === undefined ? null : o.ID.in(ids),
      )
      .orderBy(o.ID.asc())
      .limit(limit)
      .forUpdate({ skipLocked: true }));
    // prettier-ignore
    const rows = await update(O)
      .with(free)
      .set(O.CLAIMED_UNTIL, nowPlus(leaseMs))
      .from(free)
      .where(O.ID.eq(free.field('id')))
      .returning(O.ID, O.COLLECTION, O.KEY, O.ATTEMPTS)
      .fetch(executor);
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
    await deleteFrom(O).where(O.ID.in(ids)).execute(executor);
  },

  /** Counts a failed attempt on the rows, puts their next one off by `delayMs` and releases them. */
  async failed(executor: SqlExecutor, ids: readonly number[], delayMs: number, error: string): Promise<void> {
    // prettier-ignore
    await update(O)
      .set(O.ATTEMPTS,      sql<number>`${O.ATTEMPTS} + 1`)
      .set(O.DUE_AT,        nowPlus(delayMs))
      .set(O.ERROR,         error.slice(0, 2000))
      .set(O.CLAIMED_UNTIL, null)
      .where(O.ID.in(ids))
      .execute(executor);
  },

  /** Releases rows claimed and not indexed (the drain stopped by an error of its own). */
  async release(executor: SqlExecutor, ids: readonly number[]): Promise<void> {
    await update(O).set(O.CLAIMED_UNTIL, null).where(O.ID.in(ids)).execute(executor);
  },

  /** How many of the rows are still claimed (by another process, indexing them). */
  async claimed(executor: SqlExecutor, ids: readonly number[]): Promise<number> {
    const row = await select(count().as('n')).from(O).where(O.ID.in(ids), O.CLAIMED_UNTIL.gt(NOW)).fetchOne(executor);
    return Number(row?.['n'] ?? 0);
  },

  /** How many rows there are (the tests, the demo's state). */
  async size(executor: SqlExecutor): Promise<number> {
    const row = await select(count().as('n')).from(O).fetchOne(executor);
    return Number(row?.['n'] ?? 0);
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
    const reported = unnestTable(
      'k',
      { key: 'text' },
      texts.map((key) => [key]),
    );
    // prettier-ignore
    const rows = await insertInto(O, [O.COLLECTION, O.KEY])
      .select(select(sql<string>`${collection}::text`, reported.field('key')).from(reported))
      .returning(O.ID)
      .fetch(executor);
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
