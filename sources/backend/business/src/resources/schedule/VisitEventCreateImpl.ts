/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /visits/:id/events` on the server: the status machine.
 */
import { VISIT_STATUSES, VisitEventCreate, type VisitStatus } from 'petshop-shared-api';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { oneOf, received, str } from '../../validate';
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

export class VisitEventCreateImpl extends ApiImpl<VisitEventCreate> {
  constructor() {
    super(VisitEventCreate);
  }

  async execute(action: VisitEventCreate, session: ServerSession): Promise<VisitEventCreate.Outcome> {
    const { repo } = session;
    const visit = await findVisit(repo, action.id);
    const current = visitOf(visit);
    const body = received(action.fields);
    const status = oneOf(body, 'status', VISIT_STATUSES, { label: 'status' });
    if (!NEXT_STATUS[current.status].includes(status))
      throw fail(VisitEventCreate.Errors.Transition, 'schedule.transition', { from: current.status, to: status });
    const note = str(body, 'note', { label: 'remark', required: false, max: 300 }) ?? '';
    const event = { at: repo.context.now(), status, user: { id: session.currentUser.id }, note };
    await repo.visits.update({ ...visit, status, events: [...(visit.events ?? []), event] }, visit, visitRecordProjection());
    return action.outcome({ visit: (await visitRow(repo, current.id))! }, 201);
  }
}
