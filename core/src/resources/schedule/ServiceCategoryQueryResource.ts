/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /servicos/categorias` no servidor.
 */
import { ServiceCategoryQuery } from 'petshop-api';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { serviceCategories } from '../../seed/schedule';

export class ServiceCategoryQueryResource extends ServiceCategoryQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<ServiceCategoryQuery.Outcome> {
    void this.deps;
    return this.outcome({ categories: serviceCategories(session.i18n.locale) });
  }
}
