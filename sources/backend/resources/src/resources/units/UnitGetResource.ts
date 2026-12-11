/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /units/:id` on the server.
 */
import { UnitGet } from 'petshop-shared-api';
import { pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { findUnit } from './unit_mapping';

export class UnitGetResource extends UnitGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<UnitGet.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    return this.outcome({ unit: await findUnit(caller, pathId(this.pathParams['id'])) });
  }
}
