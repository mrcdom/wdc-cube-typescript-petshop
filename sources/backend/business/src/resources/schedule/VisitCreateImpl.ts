/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /visits` on the server: the user's unit, pet, services, professional and start checked; it is born
 * `scheduled`, with the first event on the timeline.
 */
import { VisitCreate } from 'petshop-shared-api';
import { Visit } from 'petshop-backend-domain';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { absMinutes } from 'petshop-backend-domain/util/dates';
import { int, ints, isoDate, received, str } from '../../validate';
import { visitRow } from '../shared-data';
import { userById } from '../shared-data/user_rows';
import { checkSlot, readServices } from './schedule_mapping';
import { ProjectionValues } from 'wdc-persistence-domain';

const PV = ProjectionValues.INSTANCE;

export class VisitCreateImpl extends ApiImpl<VisitCreate> {
  constructor() {
    super(VisitCreate);
  }

  async execute(action: VisitCreate, session: ServerSession): Promise<VisitCreate.Outcome> {
    const { repo } = session;
    const user = session.currentUser;
    const body = received(action.fields);
    const unitId = int(body, 'unitId', { label: 'unit' });
    if (!user.unitIds.includes(unitId)) throw fail(VisitCreate.Errors.NotYourUnit, 'schedule.notYourUnit');
    // prettier-ignore
    const pet = await repo.pets.fetchById(int(body, 'petId', { label: 'pet' }), { id: PV.i64 });

    if (!pet) throw fail(VisitCreate.Errors.PetMissing, 'schedule.petMissing');
    const services = await readServices(repo, ints(body, 'serviceIds', { label: 'services', min: 1 }));
    const professional = await userById(repo, int(body, 'professionalId', { label: 'professional' }));
    if (!professional) throw fail(VisitCreate.Errors.ProfessionalMissing, 'schedule.professionalMissing');
    const start = isoDate(body, 'start', { label: 'start', time: true });
    if (absMinutes(start) < absMinutes(repo.context.now()) - 15) throw fail(VisitCreate.Errors.Past, 'schedule.past');
    const end = await checkSlot(repo, session.i18n, unitId, services, professional, start);
    const visit = new Visit();
    visit.unit = { id: unitId };
    visit.pet = { id: pet.id! };
    visit.services = services.map((s) => ({ service: { id: s.id } }));
    visit.professional = { id: professional.id };
    visit.start = start;
    visit.end = end;
    visit.status = 'scheduled';
    visit.notes = str(body, 'notes', { label: 'remarks', required: false, max: 500 }) ?? '';
    visit.events = [{ at: repo.context.now(), status: 'scheduled', user: { id: user.id }, note: '' }];
    await repo.visits.insert(visit);
    return action.outcome({ visit: (await visitRow(repo, visit.id!))! }, 201);
  }
}
