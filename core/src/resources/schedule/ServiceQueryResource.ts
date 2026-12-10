/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /servicos` no servidor.
 */
import { ServiceQuery } from 'petshop-api';
import { ServiceCriteria } from '../../data/criteria';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { queryText } from './schedule_mapping';

export class ServiceQueryResource extends ServiceQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<ServiceQuery.Outcome> {
    const category = queryText(this.queryParams['categoria']);
    const criteria = new ServiceCriteria();
    if (category) criteria.category().eq(category);
    return this.outcome({ services: await this.deps.data.services.list(criteria) });
  }
}
