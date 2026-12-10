/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `/arquivos` (assunto `files`): enviar (multipart) e o conteúdo. O corpo multipart chega em `@Body()` já como
 * `FormData` (o middleware o lê dos bytes), a mesma forma que o Resource recebe no worker.
 */
import { Body, Controller, Get, Module, Param, Post } from '@nestjs/common';
import { FileCreate, FileGet } from 'petshop-shared-api';
import { FileCreateResource, FileGetResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute } from '../actions';
import { IdPipe } from '../pipes';

@Controller('arquivos')
export class FilesController {
  @Post()
  @Action(FileCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    // `FormData`, ou `BAD_FORM`/outro valor (o Resource responde 400)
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
