/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Table } from 'wdc-persistence-sql';

/** The `demo_meta` table: the demo's state, a single row (`id = 1`). */
export class EnDemoMeta extends Table {
  static readonly EN_DEMO_META = new EnDemoMeta();

  constructor(alias?: string) {
    super('demo_meta', alias);
  }

  /** Always 1. */
  readonly ID = this.column<number>('id', { primaryKey: true });
  /** `date`: the seed's anchor (`YYYY-MM-DD`). */
  readonly ANCHOR = this.column<string>('anchor');
  /** The version of the seed loaded (`SEED_VERSION`). */
  readonly SEED_VERSION = this.column<number>('seed_version');
  /** How long the seed took to generate and load (ms). */
  readonly SEED_MS = this.column<number>('seed_ms');
  /** `jsonb`: the demo's configuration (`DemoConfig`). */
  readonly CONFIG = this.column<unknown>('config');
}

/** The table, without alias (writes). */
export const EN_DEMO_META = EnDemoMeta.EN_DEMO_META;
