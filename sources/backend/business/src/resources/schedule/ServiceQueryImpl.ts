/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /services` on the server.
 */
import { ServiceQuery } from 'petshop-shared-api';
import { ServiceCriteria } from 'petshop-backend-domain';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { serviceList } from '../shared-data';

export class ServiceQueryImpl extends ApiImpl<ServiceQuery> {
  constructor() {
    super(ServiceQuery);
  }

  async execute(action: ServiceQuery, session: ServerSession): Promise<ServiceQuery.Outcome> {
    const category = action.category;
    const criteria = new ServiceCriteria();
    if (category) criteria.category().eq(category);
    return action.outcome({ services: await serviceList(session.repo, criteria) });
  }
}
