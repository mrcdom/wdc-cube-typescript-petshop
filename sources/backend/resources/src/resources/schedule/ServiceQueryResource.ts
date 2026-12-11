/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /services` on the server.
 */
import { ServiceQuery } from 'petshop-shared-api';
import { ServiceCriteria } from 'petshop-backend-domain';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { queryText } from '../../rest/params';
import { serviceList } from '../shared-data';

export class ServiceQueryResource extends ServiceQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<ServiceQuery.Outcome> {
    const category = queryText(this.queryParams, 'category');
    const criteria = new ServiceCriteria();
    if (category) criteria.category().eq(category);
    return this.outcome({ services: await serviceList(this.deps.repo, criteria) });
  }
}
