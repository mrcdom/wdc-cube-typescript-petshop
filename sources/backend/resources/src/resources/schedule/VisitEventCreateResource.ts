/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /agenda/:id/eventos` no servidor: a máquina de situações.
 */
import { VISIT_STATUSES, VisitEventCreate, type VisitStatus } from 'petshop-shared-api';
import { fail, objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { oneOf, str } from '../../validate';
import { visitRow } from '../shared-data';
import { findVisit } from './schedule_mapping';

/** Próximas situações aceitas a partir de cada uma. */
const NEXT_STATUS: Record<VisitStatus, readonly VisitStatus[]> = {
  agendado: ['confirmado', 'em_atendimento', 'cancelado'],
  confirmado: ['em_atendimento', 'cancelado'],
  em_atendimento: ['pronto'],
  pronto: ['entregue'],
  entregue: [],
  cancelado: [],
};

export class VisitEventCreateResource extends VisitEventCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<VisitEventCreate.Outcome> {
    const { data } = this.deps;
    const visit = await findVisit(data, this.pathParams['id']);
    const body = objectBody(this.body);
    const status = oneOf(body, 'status', VISIT_STATUSES, { label: 'Situação' });
    if (!NEXT_STATUS[visit.status].includes(status)) throw fail(VisitEventCreate.Errors.Transition, 'schedule.transition', { from: visit.status, to: status });
    const note = str(body, 'note', { label: 'Observação', required: false, max: 300 }) ?? '';
    const saved = await data.visits.save({
      ...visit,
      status,
      events: [...visit.events, { at: data.context.now(), status, userId: session.currentUser.id, note }],
    });
    return this.outcome({ visit: await visitRow(data, saved) }, 201);
  }
}
