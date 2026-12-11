/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PATCH /services/prices` no servidor: confere a lista toda antes de gravar.
 */
import { ServicePriceUpdate, type Service } from 'petshop-shared-api';
import { badRequest } from '../../http';
import { BAD_JSON, fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { int, objects } from '../../validate';
import { readPrices } from './schedule_mapping';

export class ServicePriceUpdateResource extends ServicePriceUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<ServicePriceUpdate.Outcome> {
    const { data } = this.deps;
    if (this.body === undefined || this.body === BAD_JSON) throw badRequest('request.badJson');
    if (!Array.isArray(this.body)) throw badRequest('request.notList');
    const list = objects({ list: this.body }, 'list', { label: 'Preços' });
    const updates: Service[] = [];
    for (const o of list) {
      const service = await data.services.fetchById(int(o, 'id', { label: 'Serviço' }));
      if (!service) throw fail(ServicePriceUpdate.Errors.ServiceMissing, 'schedule.serviceMissing');
      updates.push({ ...service, prices: readPrices(o['prices']) });
    }
    const services: Service[] = [];
    for (const s of updates) services.push(await data.services.save(s));
    return this.outcome({ services });
  }
}
