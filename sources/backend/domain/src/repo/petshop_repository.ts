/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Criteria, Repository } from 'wdc-framework-domain';

/** The pet shop repository: the framework's, plus what the services need. */
export interface PetshopRepository<E, C extends Criteria, K> extends Repository<E, C, K> {
  /**
   * INTERNAL server read: every row that matches the criteria, in the requested order, WITHOUT the `RowCap` ceiling.
   * For the services that scan large collections (stock, sales, reports). Not meant for listing to the client.
   */
  list(criteria: C): Promise<E[]>;
  /** Inserts or replaces by key; returns the entity as the context sees it. */
  save(bean: E): Promise<E>;
  /**
   * Optional: the table's version stamp (`owner` identifies the stored table, shared by all contexts; `version`
   * changes on every write). Memory offers it; SQL does not (without a stamp, the caches in `shared-data.ts` do not
   * store and always recompute).
   */
  version?(): VersionStamp;
}

/** A table's version stamp (see `PetshopRepository.version`). */
export interface VersionStamp {
  readonly owner: object;
  readonly version: number;
}
