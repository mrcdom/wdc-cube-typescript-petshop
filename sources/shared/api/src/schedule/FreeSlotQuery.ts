/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /visits/free-slots` — os horários livres para os serviços na data (de 15 em 15 minutos), de um profissional ou
 * de todos os do perfil que presta os serviços.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { ScheduleErrors, type FreeSlot } from './schedule_types';

/** Os horários livres. */
export class FreeSlotQuery extends RestAction<FreeSlotQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/visits/free-slots' };

  /** A unidade (padrão: a primeira do usuário). */
  unit(unitId: number | undefined): this {
    this.queryParams['unit'] = unitId;
    return this;
  }

  /** A data (padrão: hoje). */
  date(date: string | undefined): this {
    this.queryParams['date'] = date;
    return this;
  }

  /** Os serviços do atendimento. */
  services(serviceIds: readonly number[]): this {
    this.queryParams['services'] = serviceIds.join(',');
    return this;
  }

  /** Só de um profissional. */
  professional(professionalId: number | undefined): this {
    this.queryParams['professional'] = professionalId;
    return this;
  }

  protected override decode(reply: RestReply): FreeSlotQuery.Outcome {
    return this.decoded(reply, { slots: reply.body as FreeSlot[] });
  }

  override encode(outcome: FreeSlotQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.slots };
  }
}

export namespace FreeSlotQuery {
  export interface Outcome extends RestOutcome {
    /** Vazio com a unidade fechada. */
    slots: FreeSlot[];
  }

  export const Errors = {
    ServicesParam: ScheduleErrors.ServicesParam,
    ServiceRequired: ScheduleErrors.ServiceRequired,
    ServiceMissing: ScheduleErrors.ServiceMissing,
    MixedProfessionals: ScheduleErrors.MixedProfessionals,
  } as const;
}
