/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /_demo/restore` on the server: the slow tasks go away and the database goes back to the seed.
 */
import { DemoRestore } from 'petshop-shared-api';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';

export class DemoRestoreResource extends DemoRestore {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<DemoRestore.Outcome> {
    const { server } = this.deps;
    server.tasks.clear();
    const state = await server.backend.demo.restore();
    return this.outcome({ restored: { anchor: state.anchor, seedMs: state.seedMs, counts: await server.backend.demo.counts() } });
  }
}
