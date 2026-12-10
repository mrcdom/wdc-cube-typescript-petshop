/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /_demo/estado` no servidor.
 */
import { DemoStateGet } from 'petshop-shared-api';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';

export class DemoStateGetResource extends DemoStateGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<DemoStateGet.Outcome> {
    const { demo } = this.deps.server.backend;
    const state = await demo.state();
    return this.outcome({
      state: {
        anchor: state.anchor,
        seedVersion: state.seedVersion,
        seedMs: state.seedMs,
        config: state.config,
        counts: await demo.counts(),
        journal: await demo.storage(),
      },
    });
  }
}
