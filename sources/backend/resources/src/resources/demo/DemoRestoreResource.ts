/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /_demo/restaurar` no servidor: as tarefas lentas somem e a base volta à da semente.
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
