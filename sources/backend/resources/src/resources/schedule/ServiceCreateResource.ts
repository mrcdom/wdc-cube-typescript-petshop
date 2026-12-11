/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /services` on the server.
 */
import { ServiceCreate } from 'petshop-shared-api';
import { objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { readService } from './schedule_mapping';

export class ServiceCreateResource extends ServiceCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<ServiceCreate.Outcome> {
    return this.outcome({ service: await this.deps.data.services.create(readService(objectBody(this.body))) }, 201);
  }
}
