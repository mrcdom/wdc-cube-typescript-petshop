/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /_demo/config` on the server.
 */
import { DemoConfigGet } from 'petshop-shared-api';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';

export class DemoConfigGetResource extends DemoConfigGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<DemoConfigGet.Outcome> {
    const state = await this.deps.server.backend.demo.state();
    return this.outcome({ config: { ...state.config, anchor: state.anchor, seedVersion: state.seedVersion } });
  }
}
