/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /visits` on the server: the user's unit, pet, services, professional and start checked; it is born
 * `scheduled`, with the first event on the timeline.
 */
import { VisitCreate } from 'petshop-shared-api';
import { fail, objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { absMinutes } from 'petshop-backend-domain/util/dates';
import { int, ints, isoDate, str } from '../../validate';
import { visitRow } from '../shared-data';
import { userById } from '../shared-data/user_rows';
import { checkSlot, readServices } from './schedule_mapping';
import { ProjectionValues } from 'wdc-framework-domain';

const PV = ProjectionValues.INSTANCE;

export class VisitCreateResource extends VisitCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<VisitCreate.Outcome> {
    const { repo } = this.deps;
    const user = session.currentUser;
    const body = objectBody(this.body);
    const unitId = int(body, 'unitId', { label: 'unit' });
    if (!user.unitIds.includes(unitId)) throw fail(VisitCreate.Errors.NotYourUnit, 'schedule.notYourUnit');
    const pet = await repo.pets.fetchById(int(body, 'petId', { label: 'pet' }), { id: PV.i64 });
    if (!pet) throw fail(VisitCreate.Errors.PetMissing, 'schedule.petMissing');
    const services = await readServices(repo, ints(body, 'serviceIds', { label: 'services', min: 1 }));
    const professional = await userById(repo, int(body, 'professionalId', { label: 'professional' }));
    if (!professional) throw fail(VisitCreate.Errors.ProfessionalMissing, 'schedule.professionalMissing');
    const start = isoDate(body, 'start', { label: 'start', time: true });
    if (absMinutes(start) < absMinutes(repo.context.now()) - 15) throw fail(VisitCreate.Errors.Past, 'schedule.past');
    const end = await checkSlot(repo, session.i18n, unitId, services, professional, start);
    const visit = await repo.visits.create({
      unitId,
      petId: pet.id!,
      serviceIds: services.map((s) => s.id),
      professionalId: professional.id,
      start,
      end,
      status: 'scheduled',
      notes: str(body, 'notes', { label: 'remarks', required: false, max: 500 }) ?? '',
      events: [{ at: repo.context.now(), status: 'scheduled', userId: user.id, note: '' }],
    });
    return this.outcome({ visit: await visitRow(repo, visit) }, 201);
  }
}
