/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PUT /unidades/:id` — altera nome, meta mensal, horário e feriados de uma unidade do usuário. Só gerentes. Os
 * campos ausentes ficam como estão. Devolve a unidade gravada.
 *
 *   const { unit } = await new UnitUpdate().id(1).name('São Paulo Centro').monthlyGoal(20_000_000).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { UnitErrors, type Unit, type UnitChanges } from './unit_types';

/** Altera uma unidade. */
export class UnitUpdate extends RestAction<UnitUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/unidades/:id' };
  static override readonly profiles: RestProfiles = ['gerente'] satisfies Profile[];

  /** A unidade. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** Várias alterações de uma vez. */
  changes(changes: UnitChanges): this {
    for (const [name, value] of Object.entries(changes)) if (value !== undefined) this.bodyField(name, value);
    return this;
  }

  /** Nome curto (até 40 letras). */
  name(name: string): this {
    return this.bodyField('name', name);
  }

  /** Meta mensal, em centavos. */
  monthlyGoal(cents: number): this {
    return this.bodyField('monthlyGoal', cents);
  }

  /** Horário da semana (7 dias, domingo primeiro; `null` = fechado). */
  hours(hours: Unit['hours']): this {
    return this.bodyField('hours', hours);
  }

  /** Feriados (datas ISO). */
  holidays(holidays: readonly string[]): this {
    return this.bodyField('holidays', [...holidays]);
  }

  protected override decode(reply: RestReply): UnitUpdate.Outcome {
    return this.decoded(reply, { unit: reply.body as Unit });
  }

  override encode(outcome: UnitUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.unit };
  }
}

export namespace UnitUpdate {
  /** O corpo do pedido. */
  export type Fields = UnitChanges;

  export interface Outcome extends RestOutcome {
    /** A unidade como ficou. */
    unit: Unit;
  }

  export const Errors = {
    NotFound: UnitErrors.UnitNotFound,
    /** A unidade não é do usuário. */
    NotYourUnit: UnitErrors.Forbidden,
    Invalid: UnitErrors.Invalid,
  } as const;
}
