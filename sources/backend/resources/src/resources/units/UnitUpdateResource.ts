/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PUT /unidades/:id` no servidor: altera nome, horário, feriados e meta de uma unidade do usuário (o perfil
 * `manager` já foi conferido pelo roteador ou pela guarda, a partir de `UnitUpdate.profiles`).
 *
 * A ordem das conferências é a resposta que a pessoa vê: id (404), corpo (400), unidade existe (404), é do usuário
 * (403), e só então os campos (422).
 */
import { UnitUpdate } from 'petshop-shared-api';
import { int, str } from '../../validate';
import { fail, objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { findUnit, readHolidays, readHours } from './unit_mapping';

export class UnitUpdateResource extends UnitUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<UnitUpdate.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const id = pathId(this.pathParams['id']);
    const body = objectBody(this.body);
    const unit = await findUnit(caller, id);
    if (!caller.user.unitIds.includes(unit.id)) throw fail(UnitUpdate.Errors.NotYourUnit, 'request.notYourUnit');
    // campos ausentes ficam como estão
    const holidays = body['holidays'] === undefined ? unit.holidays : readHolidays(body['holidays']);
    const saved = await caller.data.units.save({
      ...unit,
      name: str(body, 'name', { label: 'Nome', required: false, max: 40 }) ?? unit.name,
      hours: body['hours'] === undefined ? unit.hours : readHours(body['hours']),
      holidays,
      monthlyGoal: int(body, 'monthlyGoal', { label: 'Meta mensal', required: false, min: 0 }) ?? unit.monthlyGoal,
    });
    return this.outcome({ unit: saved });
  }
}
