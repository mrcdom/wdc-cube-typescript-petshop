/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /tasks/:id` — the progress of a slow task (payment, import, export). Any session; no
 * simulated latency (the query is repeated).
 *
 *   const { task } = await new TaskGet({ id: 8 }).run(session);
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { num } from '../codecs/index';
import type { RestOutcome, RestRoute, TaskStatus } from '../rest_types';
import { DemoErrors } from './demo_types';

/** The progress of a task. */
export class TaskGet<T = unknown> extends RestAction<TaskGet.Outcome<T>, TaskGet<T>> {
  static override readonly route: RestRoute = { method: 'GET', path: '/tasks/:id' };
  static override readonly simulated: boolean = false;
  static override readonly reply: Reply<TaskGet.Outcome> = Reply.body('task');

  // prettier-ignore
  /** The task (anything that is not one of them, on the server: 404 `demo.task_not_found`). */
  @path('id', num) id!: number;
}

export namespace TaskGet {
  export interface Outcome<T = unknown> extends RestOutcome {
    task: TaskStatus<T>;
  }

  export const Errors = { NotFound: DemoErrors.TaskNotFound } as const;
}
