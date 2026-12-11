/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/files` (subject `files`): upload (multipart) and the content. The multipart body arrives already as `FormData`
 * (the middleware reads it from the bytes), the same shape the Resource's fields are filled from in the worker.
 */
import { Controller, Get, Module, Post } from '@nestjs/common';
import { FileCreate, FileGet } from 'petshop-shared-api';
import { FileCreateResource, FileGetResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('files')
export class FilesController {
  @Post()
  @Action(FileCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new FileCreateResource(deps), session, input);
  }

  @Get(':id')
  @Action(FileGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new FileGetResource(deps), session, input);
  }
}

@Module({ controllers: [FilesController] })
export class FilesModule {}
