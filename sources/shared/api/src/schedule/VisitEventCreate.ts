/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /visits/:id/events` — advances the visit's status (the status machine) and records the event in the
 * timeline. 201 with the visit row.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { ScheduleErrors, type VisitRow, type VisitStatus } from './schedule_types';

/** Advances a visit's status. */
export class VisitEventCreate extends RestAction<VisitEventCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/visits/:id/events' };

  /** The visit. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** The new status. */
  status(status: VisitStatus): this {
    return this.bodyField('status', status);
  }

  /** Note of the event. */
  note(note: string): this {
    return this.bodyField('note', note);
  }

  /** The event fields; replaces the body. */
  fields(fields: VisitEventCreate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): VisitEventCreate.Outcome {
    return this.decoded(reply, { visit: reply.body as VisitRow });
  }

  override encode(outcome: VisitEventCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.visit };
  }
}

export namespace VisitEventCreate {
  /** The request body. */
  export interface Fields {
    status: VisitStatus;
    note?: string;
  }

  export interface Outcome extends RestOutcome {
    /** The visit with the new status. */
    visit: VisitRow;
  }

  export const Errors = {
    NotFound: ScheduleErrors.VisitNotFound,
    Invalid: ScheduleErrors.Invalid,
    Transition: ScheduleErrors.Transition,
  } as const;
}
