/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/files` (subject `files`): upload (multipart) and the content. The multipart body arrives already as `FormData`
 * (the middleware reads it from the bytes), the same shape the action's fields are filled from in the worker.
 */
import { Controller, Get, Module, Post } from '@nestjs/common';
import { FileCreate, FileGet } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('files')
export class FilesController {
  @Post()
  @Action(FileCreate)
  async create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new FileCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id')
  @Action(FileGet)
  async get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new FileGet(), input);
    return replyOf(action, await action.run(session));
  }
}

@Module({ controllers: [FilesController] })
export class FilesModule {}
