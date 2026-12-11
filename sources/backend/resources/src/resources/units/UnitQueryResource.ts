/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /units` on the server.
 */
import { UnitQuery } from 'petshop-shared-api';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { unitsById } from '../shared-data';

export class UnitQueryResource extends UnitQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<UnitQuery.Outcome> {
    return this.outcome({ units: [...(await unitsById(this.deps.repo)).values()] });
  }
}
