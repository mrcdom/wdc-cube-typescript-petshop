/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The journal in IndexedDB (database `petshop-shared-api` v1): `changes` (key `collection/key`), `blobs` (photos and
 * attachments) and `meta` (anchor date, seed version, demo configuration; and, under its own key, the server
 * secret). It is the only persistence the service worker has; the browser shuts it down after it goes idle, and the
 * base is rebuilt from the seed plus these changes.
 */
import { changeId, randomSecret, recordId, type Change, type Journal, type JournalMeta, type StoredBlob } from 'petshop-backend-memory';

const DB_NAME = 'petshop-shared-api';
const META_KEY = 'meta';
const SECRET_KEY = 'server-secret';

function promised<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted.'));
  });
}

/** Journal in IndexedDB. */
export class IdbJournal implements Journal {
  #db: Promise<IDBDatabase> | undefined;

  constructor(private readonly factory: IDBFactory = indexedDB) {}

  #open(): Promise<IDBDatabase> {
    this.#db ??= new Promise((resolve, reject) => {
      const request = this.factory.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore('changes', { keyPath: 'id' });
        db.createObjectStore('blobs', { keyPath: 'id' });
        db.createObjectStore('meta');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return this.#db;
  }

  async load(): Promise<{ meta: JournalMeta | undefined; changes: Change[] }> {
    const db = await this.#open();
    const tx = db.transaction(['changes', 'meta'], 'readonly');
    const [rows, meta] = await Promise.all([
      promised(tx.objectStore('changes').getAll() as IDBRequest<(Change & { id: string })[]>),
      promised(tx.objectStore('meta').get(META_KEY) as IDBRequest<JournalMeta | undefined>),
    ]);
    return { meta, changes: rows.map(({ collection, key, value }) => ({ collection, key, value })) };
  }

  async write(changes: readonly Change[]): Promise<void> {
    if (!changes.length) return;
    const db = await this.#open();
    const tx = db.transaction('changes', 'readwrite');
    const store = tx.objectStore('changes');
    for (const change of changes) store.put({ id: changeId(change), ...change });
    await done(tx);
  }

  async writeMeta(meta: JournalMeta): Promise<void> {
    const db = await this.#open();
    const tx = db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put(meta, META_KEY);
    await done(tx);
  }

  async putBlob(blob: StoredBlob): Promise<void> {
    const db = await this.#open();
    const tx = db.transaction('blobs', 'readwrite');
    tx.objectStore('blobs').put(blob);
    await done(tx);
  }

  async getBlob(id: number): Promise<StoredBlob | undefined> {
    const db = await this.#open();
    return promised(db.transaction('blobs', 'readonly').objectStore('blobs').get(id) as IDBRequest<StoredBlob | undefined>);
  }

  /**
   * The server secret (`ServerOptions.secret`), created on the first call and kept: the browser shuts the worker
   * down when idle, and the file addresses and the address keys handed out before must keep their meaning. Not
   * erased by `clear` (resetting the demo data is not a reason to invalidate the open sessions' keys).
   */
  async secret(): Promise<Uint8Array> {
    const db = await this.#open();
    const stored = await promised(db.transaction('meta', 'readonly').objectStore('meta').get(SECRET_KEY) as IDBRequest<Uint8Array | undefined>);
    if (stored instanceof Uint8Array && stored.length >= 16) return stored;
    const created = randomSecret();
    const tx = db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put(created, SECRET_KEY);
    await done(tx);
    return created;
  }

  async clear(): Promise<void> {
    const db = await this.#open();
    const tx = db.transaction(['changes', 'blobs'], 'readwrite');
    tx.objectStore('changes').clear();
    tx.objectStore('blobs').clear();
    await done(tx);
  }

  async size(): Promise<{ changes: number; blobBytes: number }> {
    const db = await this.#open();
    const tx = db.transaction(['changes', 'blobs'], 'readonly');
    const ids = await promised(tx.objectStore('changes').getAllKeys());
    const changes = new Set(ids.map((id) => recordId(String(id)))).size;
    const blobs = await promised(tx.objectStore('blobs').getAll() as IDBRequest<StoredBlob[]>);
    return { changes, blobBytes: blobs.reduce((sum, blob) => sum + blob.data.byteLength, 0) };
  }
}
