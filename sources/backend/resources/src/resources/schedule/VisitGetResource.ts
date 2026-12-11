/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /visits/:id` on the server.
 */
import { VisitGet } from 'petshop-shared-api';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { visitRow } from '../shared-data';
import { findVisit } from './schedule_mapping';

export class VisitGetResource extends VisitGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<VisitGet.Outcome> {
    const { data } = this.deps;
    return this.outcome({ visit: await visitRow(data, await findVisit(data, this.pathParams['id'])) });
  }
}
