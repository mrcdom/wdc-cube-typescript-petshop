/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /tarefas/:id` — o andamento de uma tarefa lenta (pagamento, importação). Por ora só o cliente: no servidor a
 * rota ainda é a do assunto `demo`.
 *
 *   const { task } = await new TaskGet().id(taskId).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute, TaskStatus } from '../rest_types';

/** O andamento de uma tarefa lenta. */
export class TaskGet extends RestAction<TaskGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/tarefas/:id' };

  /** A tarefa. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): TaskGet.Outcome {
    return this.decoded(reply, { task: reply.body as TaskStatus });
  }

  override encode(outcome: TaskGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.task };
  }
}

export namespace TaskGet {
  export interface Outcome extends RestOutcome {
    /** O andamento (`error` se terminou com falha). */
    task: TaskStatus;
  }
}
