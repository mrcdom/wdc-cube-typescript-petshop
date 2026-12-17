/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /services/categories` on the server.
 */
import { ServiceCategoryQuery } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { serviceCategories } from 'petshop-backend-domain';

export class ServiceCategoryQueryImpl extends ApiImpl<ServiceCategoryQuery> {
  constructor() {
    super(ServiceCategoryQuery);
  }

  async execute(action: ServiceCategoryQuery, session: ServerSession): Promise<ServiceCategoryQuery.Outcome> {
    return action.outcome({ categories: serviceCategories(session.i18n.locale) });
  }
}
