/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /services` on the server.
 */
import { ServiceCreate } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { serviceBeanOf, serviceById } from '../shared-data';
import { readService } from './schedule_mapping';

export class ServiceCreateImpl extends ApiImpl<ServiceCreate> {
  constructor() {
    super(ServiceCreate);
  }

  async execute(action: ServiceCreate, session: ServerSession): Promise<ServiceCreate.Outcome> {
    const { repo } = session;
    const service = serviceBeanOf(readService(action.fields));
    await repo.services.insert(service);
    return action.outcome({ service: (await serviceById(repo, service.id!))! }, 201);
  }
}
