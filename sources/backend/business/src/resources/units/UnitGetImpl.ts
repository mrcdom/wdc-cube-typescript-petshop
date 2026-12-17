/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /units/:id` on the server.
 */
import { UnitGet } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { findUnit } from './unit_mapping';

export class UnitGetImpl extends ApiImpl<UnitGet> {
  constructor() {
    super(UnitGet);
  }

  async execute(action: UnitGet, session: ServerSession): Promise<UnitGet.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    return action.outcome({ unit: await findUnit(caller, action.id) });
  }
}
