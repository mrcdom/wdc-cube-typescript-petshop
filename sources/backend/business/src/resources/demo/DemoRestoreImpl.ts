/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /_demo/restore` on the server: the slow tasks go away and the database goes back to the seed.
 */
import { DemoRestore } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class DemoRestoreImpl extends ApiImpl<DemoRestore> {
  constructor() {
    super(DemoRestore);
  }

  async execute(action: DemoRestore, session: ServerSession): Promise<DemoRestore.Outcome> {
    const { server } = session;
    server.tasks.clear();
    const state = await server.backend.demo.restore();
    return action.outcome({ restored: { anchor: state.anchor, seedMs: state.seedMs, counts: await server.backend.demo.counts() } });
  }
}
