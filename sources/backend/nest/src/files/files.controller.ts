/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/files` (subject `files`): upload (multipart) and the content. The multipart body arrives already as `FormData`
 * (the middleware reads it from the bytes), the same shape the action's fields are filled from in the worker.
 */
import { Controller, Get, Module, Post } from '@nestjs/common';
import { FileCreate, FileGet } from 'petshop-shared-api';
import { FileCreateImpl, FileGetImpl, type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('files')
export class FilesController {
  @Post()
  @Action(FileCreate)
  create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new FileCreateImpl(), session, input);
  }

  @Get(':id')
  @Action(FileGet)
  get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new FileGetImpl(), session, input);
  }
}

@Module({ controllers: [FilesController] })
export class FilesModule {}
