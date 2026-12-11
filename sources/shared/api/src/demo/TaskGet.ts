/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /tasks/:id` — the progress of a slow task (payment, import, export). Any session; no
 * simulated latency (the query is repeated).
 *
 *   const { task } = await new TaskGet().id(8).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute, TaskStatus } from '../rest_types';
import { DemoErrors } from './demo_types';

/** The progress of a task. */
export class TaskGet<T = unknown> extends RestAction<TaskGet.Outcome<T>> {
  static override readonly route: RestRoute = { method: 'GET', path: '/tasks/:id' };
  static override readonly simulated: boolean = false;

  /** The task. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): TaskGet.Outcome<T> {
    return this.decoded(reply, { task: reply.body as TaskStatus<T> });
  }

  override encode(outcome: TaskGet.Outcome<T>): RestResponse {
    return { status: outcome.status, body: outcome.task };
  }
}

export namespace TaskGet {
  export interface Outcome<T = unknown> extends RestOutcome {
    task: TaskStatus<T>;
  }

  export const Errors = { NotFound: DemoErrors.TaskNotFound } as const;
}
