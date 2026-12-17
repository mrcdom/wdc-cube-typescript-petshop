/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /_demo/state` on the server.
 */
import { DemoStateGet } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class DemoStateGetImpl extends ApiImpl<DemoStateGet> {
  constructor() {
    super(DemoStateGet);
  }

  async execute(action: DemoStateGet, session: ServerSession): Promise<DemoStateGet.Outcome> {
    const { demo } = session.server.backend;
    const state = await demo.state();
    const search = demo.search();
    return action.outcome({
      state: {
        anchor: state.anchor,
        seedVersion: state.seedVersion,
        seedMs: state.seedMs,
        config: state.config,
        counts: await demo.counts(),
        journal: await demo.storage(),
        ...(search && { search: { ...search, indexes: search.indexes.map((built) => ({ ...built })) } }),
      },
    });
  }
}
