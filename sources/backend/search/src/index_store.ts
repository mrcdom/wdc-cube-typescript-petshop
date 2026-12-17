/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Where the indexes live on an engine that names them (Elasticsearch): each logical index is an alias over a physical
 * one, and a full build fills a new physical index that takes the alias's place in one step. An engine without one
 * (Orama, in memory) builds over the index in place.
 */
import type { EsExecutor } from 'wdc-persistence-elastic';

/** A physical index made for a full build, not yet behind the alias. */
export interface FreshIndex {
  /** Writes into it (the other logical indexes still resolve to their aliases). */
  readonly executor: EsExecutor;
  /** Moves the alias onto it and deletes the index the alias pointed at, in one atomic call. */
  publish(): Promise<void>;
  /** Deletes it (a build that failed). */
  discard(): Promise<void>;
}

/** The physical indexes behind the logical ones. */
export interface IndexStore {
  /** Whether the logical index points at a physical one of this version (`current`), or needs a build (`build`). */
  check(key: string): Promise<'current' | 'build'>;
  /** A new physical index of this version for `key`, empty and not yet created (the build creates it through `executor`). */
  fresh(key: string): FreshIndex;
  /** Deletes the physical indexes of the logical ones (`keys`) that no alias points at: older versions, failed builds. */
  sweep(keys: readonly string[]): Promise<void>;
}
