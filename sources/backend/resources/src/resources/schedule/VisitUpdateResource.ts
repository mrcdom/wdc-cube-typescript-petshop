/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PATCH /agenda/:id` no servidor: remarcar (só agendado ou confirmado; a mudança de início entra na linha do
 * tempo, com a nota nos três idiomas) e gravar as observações.
 */
import { VisitUpdate } from 'petshop-shared-api';
import { Translator } from '../../i18n/i18n';
import { fail, objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { int, ints, isoDate, str } from '../../validate';
import { visitRow } from '../shared-data';
import { checkSlot, findVisit, readServices } from './schedule_mapping';

/** A nota de remarcação, gravada nas três colunas (texto gerado pela API: ver `data/localized.ts`). */
function movedNote(before: string, after: string): { note: string; note_pt: string; note_it: string } {
  const text = (locale: 'en-US' | 'pt-BR' | 'it-IT') =>
    Translator.of(locale).t('schedule.movedNote', { from: before.replace('T', ' '), to: after.replace('T', ' ') });
  return { note: text('en-US'), note_pt: text('pt-BR'), note_it: text('it-IT') };
}

export class VisitUpdateResource extends VisitUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<VisitUpdate.Outcome> {
    const { data } = this.deps;
    const user = session.currentUser;
    const visit = await findVisit(data, this.pathParams['id']);
    const body = objectBody(this.body);
    const moving = body['start'] !== undefined || body['professionalId'] !== undefined || body['serviceIds'] !== undefined;
    let { start, end, professionalId, serviceIds } = visit;
    if (moving) {
      if (visit.status !== 'scheduled' && visit.status !== 'confirmed') throw fail(VisitUpdate.Errors.MoveStatus, 'schedule.moveStatus');
      start = isoDate(body, 'start', { label: 'Início', time: true, required: false }) ?? start;
      professionalId = int(body, 'professionalId', { label: 'Profissional', required: false }) ?? professionalId;
      serviceIds = ints(body, 'serviceIds', { label: 'Serviços', required: false, min: 1 }) ?? serviceIds;
      const professional = await data.users.fetchById(professionalId);
      if (!professional) throw fail(VisitUpdate.Errors.ProfessionalMissing, 'schedule.professionalMissing');
      end = await checkSlot(data, session.i18n, visit.unitId, await readServices(data, serviceIds), professional, start, visit.id);
    }
    const notes = str(body, 'notes', { label: 'Observações', required: false, max: 500 }) ?? visit.notes;
    const events =
      moving && start !== visit.start
        ? [...visit.events, { at: data.context.now(), status: visit.status, userId: user.id, ...movedNote(visit.start, start) }]
        : visit.events;
    return this.outcome({ visit: await visitRow(data, await data.visits.save({ ...visit, start, end, professionalId, serviceIds, notes, events })) });
  }
}
