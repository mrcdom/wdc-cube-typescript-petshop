/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /visits/:id` on the server.
 */
import { VisitGet } from 'petshop-shared-api';
import { fail, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { visitRow } from '../shared-data';

export class VisitGetResource extends VisitGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<VisitGet.Outcome> {
    const visit = await visitRow(this.deps.repo, pathId(this.pathParams['id']));
    if (!visit) throw fail(VisitGet.Errors.NotFound, 'notFound.visit');
    return this.outcome({ visit });
  }
}
