/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /services/:id` on the server.
 */
import { ServiceUpdate } from 'petshop-shared-api';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { serviceBeanOf, serviceById, serviceProjection } from '../shared-data';
import { readService } from './schedule_mapping';

export class ServiceUpdateImpl extends ApiImpl<ServiceUpdate> {
  constructor() {
    super(ServiceUpdate);
  }

  async execute(action: ServiceUpdate, session: ServerSession): Promise<ServiceUpdate.Outcome> {
    const { repo } = session;
    const current = await serviceById(repo, action.id);
    if (!current) throw fail(ServiceUpdate.Errors.NotFound, 'notFound.service');
    const changed = { ...current, ...readService(action.fields, current) };
    await repo.services.update(serviceBeanOf(changed), serviceBeanOf(current), serviceProjection());
    return action.outcome({ service: (await serviceById(repo, current.id))! });
  }
}
