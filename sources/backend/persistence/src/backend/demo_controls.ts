/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The demo controls over SQL (`PetshopBackend.demo`): its state and configuration (`demo_meta`), the restore (the
 * tables emptied and the seed loaded again with today's anchor, in one transaction; then the search side built
 * again), the records per collection, what was written beyond the seed, and where the search side stands.
 */
import type { CollectionName, DemoConfig, DemoControl, DemoState, SearchStatus } from 'petshop-backend-domain';
import type { TransactionService } from 'wdc-persistence-domain';
import { update, type SqlExecutor } from 'wdc-persistence-sql';
import { EN_DEMO_META } from '../demo/en_demo_meta';
import { LOAD_ORDER } from '../tables';
import { json, seedDemo } from './demo_seed';

/** What the demo controls take from the backend. */
export interface DemoHost {
  readonly transactions: TransactionService;
  readonly executor: SqlExecutor;
  /** The database ready: the demo's state. */
  ready(): Promise<DemoState>;
  /** The state of a restore, the backend's from now on. */
  restored(state: DemoState): void;
  /** Today's date (`YYYY-MM-DD`), the anchor of a restore. */
  today(): string;
  /** After a restore: the search side built again (nothing without one). */
  searchRestored(): Promise<void>;
  /** Where the search side stands; `undefined` without one. */
  searchStatus(): SearchStatus | undefined;
}

/** The demo controls of a backend. */
export function demoControls(host: DemoHost): DemoControl {
  const { transactions, executor } = host;
  return {
    state: (): Promise<DemoState> => host.ready(),
    setConfig: async (config: DemoConfig): Promise<void> => {
      const state = await host.ready();
      const m = EN_DEMO_META;
      await transactions.required(() => update(m).set(m.CONFIG, json(config)).where(m.ID.eq(1)).execute(executor));
      state.config = config;
    },
    restore: async (): Promise<DemoState> => {
      const { config } = await host.ready();
      const state = await transactions.required(() => seedDemo(executor, host.today(), config));
      host.restored(state);
      await host.searchRestored();
      return state;
    },
    counts: async (): Promise<Record<CollectionName, number>> => {
      await host.ready();
      const { rows } = await executor.query(`SELECT ${LOAD_ORDER.map((name) => `(SELECT count(*) FROM ${name}) AS ${name}`).join(', ')}`, []);
      const counts = {} as Record<CollectionName, number>;
      for (const name of LOAD_ORDER) counts[name] = Number(rows[0]?.[name] ?? 0);
      return counts;
    },
    storage: async (): Promise<{ changes: number; blobBytes: number }> => {
      await host.ready();
      const { rows } = await executor.query(
        `SELECT (SELECT count(*) FROM demo_change) AS changes, (SELECT coalesce(sum(octet_length(data)), 0) FROM file_contents) AS bytes`,
        [],
      );
      return { changes: Number(rows[0]?.['changes'] ?? 0), blobBytes: Number(rows[0]?.['bytes'] ?? 0) };
    },
    search: (): SearchStatus | undefined => host.searchStatus(),
  };
}
