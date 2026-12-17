/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /units` on the server.
 */
import { UnitQuery } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { unitsById } from '../shared-data';

export class UnitQueryImpl extends ApiImpl<UnitQuery> {
  constructor() {
    super(UnitQuery);
  }

  async execute(action: UnitQuery, session: ServerSession): Promise<UnitQuery.Outcome> {
    return action.outcome({ units: [...(await unitsById(session.repo)).values()] });
  }
}
