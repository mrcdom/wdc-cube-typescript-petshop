/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/tasks` (subject `demo`; see `demo.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { TaskGet } from 'petshop-shared-api';
import { TaskGetImpl, type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('tasks')
export class TasksController {
  @Get(':id')
  @Action(TaskGet)
  get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    // anything that is not a task is 404 `demo.task_not_found` (the id is read leniently), as in the worker
    return implement(new TaskGetImpl(), session, input);
  }
}
