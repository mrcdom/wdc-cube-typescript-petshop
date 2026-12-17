/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /_demo/config` on the server.
 */
import { DemoConfigGet } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class DemoConfigGetImpl extends ApiImpl<DemoConfigGet> {
  constructor() {
    super(DemoConfigGet);
  }

  async execute(action: DemoConfigGet, session: ServerSession): Promise<DemoConfigGet.Outcome> {
    const state = await session.server.backend.demo.state();
    return action.outcome({ config: { ...state.config, anchor: state.anchor, seedVersion: state.seedVersion } });
  }
}
