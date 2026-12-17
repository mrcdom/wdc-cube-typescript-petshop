/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/tasks` (subject `demo`; see `demo.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { TaskGet } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('tasks')
export class TasksController {
  @Get(':id')
  @Action(TaskGet)
  async get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    // anything that is not a task is 404 `demo.task_not_found` (the id is read leniently), as in the worker
    const action = filled(new TaskGet(), input);
    return replyOf(action, await action.run(session));
  }
}
