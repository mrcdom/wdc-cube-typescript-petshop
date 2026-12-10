/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /unidades` no servidor.
 */
import { UnitQuery } from 'petshop-shared-api';
import { UnitCriteria } from 'petshop-backend-domain';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';

export class UnitQueryResource extends UnitQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<UnitQuery.Outcome> {
    return this.outcome({ units: await this.deps.data.units.list(new UnitCriteria()) });
  }
}
