/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /tasks/:id` on the server: the progress by the server clock; when finished, the result or the (translated) error.
 */
import { TaskGet, type TaskStatus } from 'petshop-shared-api';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class TaskGetImpl extends ApiImpl<TaskGet> {
  constructor() {
    super(TaskGet);
  }

  async execute(action: TaskGet, session: ServerSession): Promise<TaskGet.Outcome> {
    const { server } = session;
    const task = server.tasks.get(action.id);
    if (!task) throw fail(TaskGet.Errors.NotFound, 'notFound.task');
    const progress = Math.min(1, (server.clock() - task.startedAt) / Math.max(1, task.duration));
    const done = progress >= 1;
    const status: TaskStatus = {
      id: task.id,
      kind: task.kind,
      progress,
      done,
      ...(done && (task.error !== undefined ? { error: session.i18n.t(task.error) } : { result: task.result })),
    };
    return action.outcome({ task: status });
  }
}
