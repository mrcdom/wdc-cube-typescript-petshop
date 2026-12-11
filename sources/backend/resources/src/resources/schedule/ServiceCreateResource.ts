/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /services` on the server.
 */
import { ServiceCreate } from 'petshop-shared-api';
import { objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { serviceBeanOf, serviceById } from '../shared-data';
import { readService } from './schedule_mapping';

export class ServiceCreateResource extends ServiceCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<ServiceCreate.Outcome> {
    const { repo } = this.deps;
    const service = serviceBeanOf(readService(objectBody(this.body)));
    await repo.services.insert(service);
    return this.outcome({ service: (await serviceById(repo, service.id!))! }, 201);
  }
}
