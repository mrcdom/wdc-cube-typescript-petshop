/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `/tarefas` (assunto `demo`; ver `demo.module.ts`).
 */
import { Controller, Get, Param } from '@nestjs/common';
import { TaskGet } from 'petshop-shared-api';
import { TaskGetResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute } from '../actions';

@Controller('tarefas')
export class TasksController {
  @Get(':id')
  @Action(TaskGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id') id: string): Promise<Response> {
    // o id vai como veio: o que não for uma tarefa é 404 `demo.task_not_found`, como no worker
    const resource = new TaskGetResource(deps);
    resource.pathParams['id'] = id;
    return execute(resource, session);
  }
}
