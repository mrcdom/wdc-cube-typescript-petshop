/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /visits/:id/events` on the server: the status machine.
 */
import { VISIT_STATUSES, VisitEventCreate, type VisitStatus } from 'petshop-shared-api';
import { fail, objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { oneOf, str } from '../../validate';
import { visitOf, visitRecordProjection, visitRow } from '../shared-data';
import { findVisit } from './schedule_mapping';

/** Next statuses accepted from each one. */
const NEXT_STATUS: Record<VisitStatus, readonly VisitStatus[]> = {
  scheduled: ['confirmed', 'in_progress', 'cancelled'],
  confirmed: ['in_progress', 'cancelled'],
  in_progress: ['ready'],
  ready: ['picked_up'],
  picked_up: [],
  cancelled: [],
};

export class VisitEventCreateResource extends VisitEventCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<VisitEventCreate.Outcome> {
    const { repo } = this.deps;
    const visit = await findVisit(repo, this.pathParams['id']);
    const current = visitOf(visit);
    const body = objectBody(this.body);
    const status = oneOf(body, 'status', VISIT_STATUSES, { label: 'status' });
    if (!NEXT_STATUS[current.status].includes(status))
      throw fail(VisitEventCreate.Errors.Transition, 'schedule.transition', { from: current.status, to: status });
    const note = str(body, 'note', { label: 'remark', required: false, max: 300 }) ?? '';
    const event = { at: repo.context.now(), status, user: { id: session.currentUser.id }, note };
    await repo.visits.update({ ...visit, status, events: [...(visit.events ?? []), event] }, visit, visitRecordProjection());
    return this.outcome({ visit: (await visitRow(repo, current.id))! }, 201);
  }
}
