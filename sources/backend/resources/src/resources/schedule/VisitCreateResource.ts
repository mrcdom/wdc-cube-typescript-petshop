/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /agenda` no servidor: unidade do usuário, pet, serviços, profissional e início conferidos; nasce
 * `scheduled`, com o primeiro evento na linha do tempo.
 */
import { VisitCreate } from 'petshop-shared-api';
import { fail, objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { absMinutes } from 'petshop-backend-domain/util/dates';
import { int, ints, isoDate, str } from '../../validate';
import { visitRow } from '../shared-data';
import { checkSlot, readServices } from './schedule_mapping';

export class VisitCreateResource extends VisitCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<VisitCreate.Outcome> {
    const { data } = this.deps;
    const user = session.currentUser;
    const body = objectBody(this.body);
    const unitId = int(body, 'unitId', { label: 'Unidade' });
    if (!user.unitIds.includes(unitId)) throw fail(VisitCreate.Errors.NotYourUnit, 'schedule.notYourUnit');
    const pet = await data.pets.fetchById(int(body, 'petId', { label: 'Pet' }));
    if (!pet) throw fail(VisitCreate.Errors.PetMissing, 'schedule.petMissing');
    const services = await readServices(data, ints(body, 'serviceIds', { label: 'Serviços', min: 1 }));
    const professional = await data.users.fetchById(int(body, 'professionalId', { label: 'Profissional' }));
    if (!professional) throw fail(VisitCreate.Errors.ProfessionalMissing, 'schedule.professionalMissing');
    const start = isoDate(body, 'start', { label: 'Início', time: true });
    if (absMinutes(start) < absMinutes(data.context.now()) - 15) throw fail(VisitCreate.Errors.Past, 'schedule.past');
    const end = await checkSlot(data, session.i18n, unitId, services, professional, start);
    const visit = await data.visits.create({
      unitId,
      petId: pet.id,
      serviceIds: services.map((s) => s.id),
      professionalId: professional.id,
      start,
      end,
      status: 'scheduled',
      notes: str(body, 'notes', { label: 'Observações', required: false, max: 500 }) ?? '',
      events: [{ at: data.context.now(), status: 'scheduled', userId: user.id, note: '' }],
    });
    return this.outcome({ visit: await visitRow(data, visit) }, 201);
  }
}
