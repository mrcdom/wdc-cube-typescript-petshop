/*
 * A `ConnectionPool` (wdc-framework-persistence) over PGlite. PGlite is a single session: the pool lends it to one
 * caller at a time and the others wait in line. That is why a `requiresNew` inside an open transaction (a 2nd
 * connection while the 1st is held) would wait forever; the core does not use `requiresNew`.
 */
import type { PGlite } from '@electric-sql/pglite';
import type { Connection, ConnectionPool, QueryResult } from 'wdc-framework-persistence';

export class PglitePool implements ConnectionPool {
  #tail: Promise<void> = Promise.resolve();

  constructor(readonly db: PGlite) {}

  acquire(): Promise<Connection> {
    let free!: () => void;
    const turn = new Promise<void>((resolve) => (free = resolve));
    const ready = this.#tail.then(() => new PgliteConnection(this.db, free));
    this.#tail = this.#tail.then(() => turn);
    return ready;
  }
}

class PgliteConnection implements Connection {
  #released = false;

  constructor(
    readonly db: PGlite,
    readonly free: () => void,
  ) {}

  async query<R>(sql: string, params?: readonly unknown[]): Promise<QueryResult<R>> {
    if (this.#released) throw new Error('connection used after being released');
    const result = await this.db.query<R>(sql, params as unknown[] | undefined);
    return { rows: result.rows, rowCount: result.affectedRows ?? result.rows.length };
  }

  release(destroy?: boolean): void {
    if (this.#released) return;
    this.#released = true;
    // a single session is never closed: roll back whatever is pending before handing it on
    if (destroy) void this.db.query('ROLLBACK').then(this.free, this.free);
    else this.free();
  }
}
