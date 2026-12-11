/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/tasks` (subject `demo`; see `demo.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { TaskGet } from 'petshop-shared-api';
import { TaskGetResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('tasks')
export class TasksController {
  @Get(':id')
  @Action(TaskGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    // anything that is not a task is 404 `demo.task_not_found` (the id is read leniently), as in the worker
    return execute(new TaskGetResource(deps), session, input);
  }
}
