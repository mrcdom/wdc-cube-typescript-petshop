/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `search_outbox` table: the keys the writes touched, waiting to be indexed (see `search_outbox.ts`). */
export class EnSearchOutbox extends Table {
  static readonly EN_SEARCH_OUTBOX = new EnSearchOutbox();

  constructor(alias?: string) {
    super('search_outbox', alias);
  }

  /** `bigserial`: the order of the reports. */
  readonly ID = this.column<number>('id', { primaryKey: true });
  /** The collection reported (`SearchedCollection`). */
  readonly COLLECTION = this.column<string>('collection');
  /** The key reported, as text (`species` has text keys; the others, numbers). */
  readonly KEY = this.column<string>('key');
  /** The failed attempts to index the row. */
  readonly ATTEMPTS = this.column<number>('attempts');
  /** `timestamptz`: when the row is due (put off after a failure). */
  readonly DUE_AT = this.column<string>('due_at');
  /** The last failure's message. */
  readonly ERROR = this.column<string | null>('error');
  /** `timestamptz`: the lease of the process indexing the row; null when free. */
  readonly CLAIMED_UNTIL = this.column<string | null>('claimed_until');
}

/** The table, without alias (writes). */
export const EN_SEARCH_OUTBOX = EnSearchOutbox.EN_SEARCH_OUTBOX;

/** The key's sequence. */
export const SQ_SEARCH_OUTBOX = new Sequence('search_outbox_id_seq');
