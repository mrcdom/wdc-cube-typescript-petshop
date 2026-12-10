/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /tarefas/:id` — o andamento de uma tarefa lenta (pagamento, importação, exportação). Qualquer sessão; sem
 * latência simulada (a consulta se repete).
 *
 *   const { task } = await new TaskGet().id(8).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute, TaskStatus } from '../rest_types';
import { DemoErrors } from './demo_types';

/** O andamento de uma tarefa. */
export class TaskGet<T = unknown> extends RestAction<TaskGet.Outcome<T>> {
  static override readonly route: RestRoute = { method: 'GET', path: '/tarefas/:id' };
  static override readonly simulated: boolean = false;

  /** A tarefa. */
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
