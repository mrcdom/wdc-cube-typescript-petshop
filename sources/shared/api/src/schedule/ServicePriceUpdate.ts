/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PATCH /services/prices` — grava a tabela de preços de vários serviços de uma vez (o corpo é a lista). Só
 * gerentes.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { ScheduleErrors, type Service, type ServicePrices } from './schedule_types';

/** Grava a tabela de preços. */
export class ServicePriceUpdate extends RestAction<ServicePriceUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PATCH', path: '/services/prices' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** Os preços de cada serviço; substitui o corpo. */
  prices(list: ServicePriceUpdate.Fields): this {
    this.body = list.map((item) => ({ id: item.id, prices: item.prices }));
    return this;
  }

  protected override decode(reply: RestReply): ServicePriceUpdate.Outcome {
    return this.decoded(reply, { services: reply.body as Service[] });
  }

  override encode(outcome: ServicePriceUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.services };
  }
}

export namespace ServicePriceUpdate {
  /** O corpo do pedido. */
  export type Fields = readonly ServicePrices[];

  export interface Outcome extends RestOutcome {
    /** Os serviços gravados. */
    services: Service[];
  }

  export const Errors = {
    Invalid: ScheduleErrors.Invalid,
    ServiceMissing: ScheduleErrors.ServiceMissing,
  } as const;
}
