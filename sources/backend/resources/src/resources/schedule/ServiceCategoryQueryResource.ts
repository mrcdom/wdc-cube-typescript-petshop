/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /services/categories` on the server.
 */
import { ServiceCategoryQuery } from 'petshop-shared-api';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { serviceCategories } from 'petshop-backend-domain/seed/schedule';

export class ServiceCategoryQueryResource extends ServiceCategoryQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<ServiceCategoryQuery.Outcome> {
    void this.deps;
    return this.outcome({ categories: serviceCategories(session.i18n.locale) });
  }
}
