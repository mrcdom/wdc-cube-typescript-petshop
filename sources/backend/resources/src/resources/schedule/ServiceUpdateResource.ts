/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /services/:id` on the server.
 */
import { ServiceUpdate } from 'petshop-shared-api';
import { fail, objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { serviceBeanOf, serviceById, serviceProjection } from '../shared-data';
import { readService } from './schedule_mapping';

export class ServiceUpdateResource extends ServiceUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<ServiceUpdate.Outcome> {
    const { repo } = this.deps;
    const current = await serviceById(repo, pathId(this.pathParams['id']));
    if (!current) throw fail(ServiceUpdate.Errors.NotFound, 'notFound.service');
    const changed = { ...current, ...readService(objectBody(this.body), current) };
    await repo.services.update(serviceBeanOf(changed), serviceBeanOf(current), serviceProjection());
    return this.outcome({ service: (await serviceById(repo, current.id))! });
  }
}
