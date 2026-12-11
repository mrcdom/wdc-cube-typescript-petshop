/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The change journal: what changed over the generated base, per collection and key (the last write
 * wins), plus the uploaded blobs and the demo configuration. In the worker it is IndexedDB (idb-journal.ts);
 * in the tests, memory (MemoryJournal), which also simulates the "F5" (another API instance over the
 * same journal).
 */
import type { CollectionName, DemoConfig, Key, StoredBlob } from 'petshop-backend-domain';

/** A change: the new record, or `null` if it was deleted. */
export interface Change {
  collection: CollectionName;
  key: Key;
  value: unknown;
}

/** State persisted besides the changes. */
export interface JournalMeta {
  /** Anchor date of the base (the "today" of the generation), `YYYY-MM-DD`. */
  anchor: string;
  /** Version of the seed that generated the base (another version invalidates the journal). */
  seedVersion: number;
  config: DemoConfig;
}

/** Where the changes are stored. */
export interface Journal {
  /** Reads everything (at worker startup). */
  load(): Promise<{ meta: JournalMeta | undefined; changes: Change[] }>;
  /** Writes changes (in one transaction). */
  write(changes: readonly Change[]): Promise<void>;
  /** Writes the demo state. */
  writeMeta(meta: JournalMeta): Promise<void>;
  /** Stores a blob. */
  putBlob(blob: StoredBlob): Promise<void>;
  /** Reads a blob. */
  getBlob(id: number): Promise<StoredBlob | undefined>;
  /** Erases changes and blobs (the demo state stays). */
  clear(): Promise<void>;
  /** Approximate journal size (changes and blob bytes). */
  size(): Promise<{ changes: number; blobBytes: number }>;
}

const changeId = (change: { collection: string; key: Key }) => `${change.collection}/${String(change.key)}`;

/** In-memory journal (tests; and fallback when there is no IndexedDB). */
export class MemoryJournal implements Journal {
  readonly #changes = new Map<string, Change>();
  readonly #blobs = new Map<number, StoredBlob>();
  #meta: JournalMeta | undefined;

  async load(): Promise<{ meta: JournalMeta | undefined; changes: Change[] }> {
    return { meta: this.#meta && structuredClone(this.#meta), changes: [...this.#changes.values()].map((c) => structuredClone(c)) };
  }

  async write(changes: readonly Change[]): Promise<void> {
    for (const change of changes) this.#changes.set(changeId(change), structuredClone(change));
  }

  async writeMeta(meta: JournalMeta): Promise<void> {
    this.#meta = structuredClone(meta);
  }

  async putBlob(blob: StoredBlob): Promise<void> {
    this.#blobs.set(blob.id, blob);
  }

  async getBlob(id: number): Promise<StoredBlob | undefined> {
    return this.#blobs.get(id);
  }

  async clear(): Promise<void> {
    this.#changes.clear();
    this.#blobs.clear();
  }

  async size(): Promise<{ changes: number; blobBytes: number }> {
    let blobBytes = 0;
    for (const blob of this.#blobs.values()) blobBytes += blob.data.byteLength;
    return { changes: this.#changes.size, blobBytes };
  }
}

export { changeId };
export type { DemoConfig, StoredBlob };
