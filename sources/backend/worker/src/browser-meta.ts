/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What the browser host keeps beside the database, in a small IndexedDB database (`petshop-shared-api`, store `meta`):
 * the server secret, and the name of the browser database once it was created whole (the mark that it can be
 * resumed). The database itself is PGlite's (`idb://...`, see `browser-database.ts`).
 *
 * Version 2 of this database drops what version 1 had for the in-memory backend (the change journal and the uploaded
 * files, now in the database); the server secret stays, so the sessions' address keys keep their meaning.
 */
import { randomSecret } from 'petshop-backend-business';

const DB_NAME = 'petshop-shared-api';
const SECRET_KEY = 'server-secret';
const DATABASE_KEY = 'database';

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

/** The host's small store in IndexedDB. */
export class BrowserMeta {
  #db: Promise<IDBDatabase> | undefined;

  constructor(private readonly factory: IDBFactory = indexedDB) {}

  #open(): Promise<IDBDatabase> {
    this.#db ??= new Promise((resolve, reject) => {
      const request = this.factory.open(DB_NAME, 2);
      request.onupgradeneeded = () => {
        const db = request.result;
        // version 1: the in-memory backend's journal
        for (const store of ['changes', 'blobs']) if (db.objectStoreNames.contains(store)) db.deleteObjectStore(store);
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
        else request.transaction!.objectStore('meta').delete('meta');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return this.#db;
  }

  async #get<T>(key: string): Promise<T | undefined> {
    const db = await this.#open();
    return promised(db.transaction('meta', 'readonly').objectStore('meta').get(key) as IDBRequest<T | undefined>);
  }

  async #put(key: string, value: unknown): Promise<void> {
    const db = await this.#open();
    const tx = db.transaction('meta', 'readwrite');
    if (value === undefined) tx.objectStore('meta').delete(key);
    else tx.objectStore('meta').put(value, key);
    await done(tx);
  }

  /**
   * The server secret (`ServerOptions.secret`), created on the first call and kept: the browser shuts the worker down
   * when idle, and the file addresses and the address keys handed out before must keep their meaning. Not erased when
   * the database is replaced.
   */
  async secret(): Promise<Uint8Array> {
    const stored = await this.#get<Uint8Array>(SECRET_KEY);
    if (stored instanceof Uint8Array && stored.length >= 16) return stored;
    const created = randomSecret();
    await this.#put(SECRET_KEY, created);
    return created;
  }

  /** The name of the browser database created whole, if any. */
  database(): Promise<string | undefined> {
    return this.#get<string>(DATABASE_KEY);
  }

  /** Marks the browser database as created whole (`undefined`: not anymore). */
  setDatabase(name: string | undefined): Promise<void> {
    return this.#put(DATABASE_KEY, name);
  }
}
