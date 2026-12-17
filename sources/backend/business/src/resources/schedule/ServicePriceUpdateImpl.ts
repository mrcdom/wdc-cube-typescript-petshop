/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PATCH /services/prices` on the server: checks the whole list before saving.
 */
import { ServicePriceUpdate, type Service } from 'petshop-shared-api';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { int, objects } from '../../validate';
import { serviceBeanOf, serviceById } from '../shared-data';
import { readPrices } from './schedule_mapping';

export class ServicePriceUpdateImpl extends ApiImpl<ServicePriceUpdate> {
  constructor() {
    super(ServicePriceUpdate);
  }

  async execute(action: ServicePriceUpdate, session: ServerSession): Promise<ServicePriceUpdate.Outcome> {
    const { repo } = session;
    const list = objects({ list: action.prices }, 'list', { label: 'prices' });
    const updates: { before: Service; after: Service }[] = [];
    for (const o of list) {
      const service = await serviceById(repo, int(o, 'id', { label: 'service' }));
      if (!service) throw fail(ServicePriceUpdate.Errors.ServiceMissing, 'schedule.serviceMissing');
      updates.push({ before: service, after: { ...service, prices: readPrices(o['prices']) } });
    }
    const services: Service[] = [];
    for (const { before, after } of updates) {
      await repo.services.update(serviceBeanOf(after), serviceBeanOf(before), { id: 1, prices: { S: 1, M: 1, L: 1, XL: 1 } });
      services.push((await serviceById(repo, after.id))!);
    }
    return action.outcome({ services });
  }
}
