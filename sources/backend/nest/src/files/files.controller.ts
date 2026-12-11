/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/files` (subject `files`): upload (multipart) and the content. The multipart body arrives in `@Body()` already
 * as `FormData` (the middleware reads it from the bytes), the same shape the Resource receives in the worker.
 */
import { Body, Controller, Get, Module, Param, Post } from '@nestjs/common';
import { FileCreate, FileGet } from 'petshop-shared-api';
import { FileCreateResource, FileGetResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute } from '../actions';
import { IdPipe } from '../pipes';

@Controller('files')
export class FilesController {
  @Post()
  @Action(FileCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    // `FormData`, or `BAD_FORM`/another value (the Resource answers 400)
    return execute(new FileCreateResource(deps).form(body as FormData), session);
  }

  @Get(':id')
  @Action(FileGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new FileGetResource(deps).id(id), session);
  }
}

@Module({ controllers: [FilesController] })
export class FilesModule {}
