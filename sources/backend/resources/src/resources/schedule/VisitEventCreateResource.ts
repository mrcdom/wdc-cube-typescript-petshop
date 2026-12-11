/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /visits/:id/events` on the server: the status machine.
 */
import { VISIT_STATUSES, VisitEventCreate, type VisitStatus } from 'petshop-shared-api';
import { fail, objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { oneOf, str } from '../../validate';
import { visitRow } from '../shared-data';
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
    const body = objectBody(this.body);
    const status = oneOf(body, 'status', VISIT_STATUSES, { label: 'status' });
    if (!NEXT_STATUS[visit.status].includes(status)) throw fail(VisitEventCreate.Errors.Transition, 'schedule.transition', { from: visit.status, to: status });
    const note = str(body, 'note', { label: 'remark', required: false, max: 300 }) ?? '';
    const saved = await repo.visits.save({
      ...visit,
      status,
      events: [...visit.events, { at: repo.context.now(), status, userId: session.currentUser.id, note }],
    });
    return this.outcome({ visit: await visitRow(repo, saved) }, 201);
  }
}
