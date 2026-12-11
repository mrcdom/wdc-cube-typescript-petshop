/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/tasks` (subject `demo`; see `demo.module.ts`).
 */
import { Controller, Get, Param } from '@nestjs/common';
import { TaskGet } from 'petshop-shared-api';
import { TaskGetResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute } from '../actions';

@Controller('tasks')
export class TasksController {
  @Get(':id')
  @Action(TaskGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id') id: string): Promise<Response> {
    // the id goes as it came: anything that is not a task is 404 `demo.task_not_found`, as in the worker
    const resource = new TaskGetResource(deps);
    resource.pathParams['id'] = id;
    return execute(resource, session);
  }
}
