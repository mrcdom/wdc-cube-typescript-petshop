/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /visits/:id` on the server.
 */
import { VisitGet } from 'petshop-shared-api';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { visitRow } from '../shared-data';

export class VisitGetImpl extends ApiImpl<VisitGet> {
  constructor() {
    super(VisitGet);
  }

  async execute(action: VisitGet, session: ServerSession): Promise<VisitGet.Outcome> {
    const visit = await visitRow(session.repo, action.id);
    if (!visit) throw fail(VisitGet.Errors.NotFound, 'notFound.visit');
    return action.outcome({ visit });
  }
}
