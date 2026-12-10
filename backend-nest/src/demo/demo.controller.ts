/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `demo`: imagens geradas (`/img`), andamento das tarefas lentas (`/tarefas`) e os controles da
 * demonstração (`/_demo`). Rota pública e simulação vêm da ação (`@Action`); a validação, do Resource.
 */
import { Body, Controller, Get, Module, Param, Post, Put, Query } from '@nestjs/common';
import {
  AvatarImageGet,
  BannerImageGet,
  CustomerImageGet,
  DemoConfigGet,
  DemoConfigUpdate,
  DemoRestore,
  DemoStateGet,
  PetImageGet,
  ProductImageGet,
  TaskGet,
  UnitLogoGet,
} from 'petshop-api';
import {
  AvatarImageGetResource,
  BannerImageGetResource,
  CustomerImageGetResource,
  DemoConfigGetResource,
  DemoConfigUpdateResource,
  DemoRestoreResource,
  DemoStateGetResource,
  PetImageGetResource,
  ProductImageGetResource,
  TaskGetResource,
  UnitLogoGetResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-core';
import { Action, CurrentSession, Deps, execute } from '../actions';

@Controller('img')
export class ImagesController {
  @Get('pet/:file')
  @Action(PetImageGet)
  pet(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('file') file: string, @Query('v') variant?: string): Promise<Response> {
    const resource = new PetImageGetResource(deps).file(file);
    if (variant !== undefined) resource.queryParams['v'] = variant;
    return execute(resource, session);
  }

  @Get('produto/:file')
  @Action(ProductImageGet)
  product(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('file') file: string): Promise<Response> {
    return execute(new ProductImageGetResource(deps).file(file), session);
  }

  @Get('avatar/:file')
  @Action(AvatarImageGet)
  avatar(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('file') file: string): Promise<Response> {
    return execute(new AvatarImageGetResource(deps).file(file), session);
  }

  @Get('tutor/:file')
  @Action(CustomerImageGet)
  customer(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('file') file: string): Promise<Response> {
    return execute(new CustomerImageGetResource(deps).file(file), session);
  }

  @Get('banner/:file')
  @Action(BannerImageGet)
  banner(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('file') file: string, @Query('w') width?: string): Promise<Response> {
    // a largura vai como veio (texto): o Resource ignora o que não for um inteiro na faixa
    const resource = new BannerImageGetResource(deps).file(file);
    if (width !== undefined) resource.queryParams['w'] = width;
    return execute(resource, session);
  }

  @Get('unidade/:file')
  @Action(UnitLogoGet)
  unit(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('file') file: string): Promise<Response> {
    return execute(new UnitLogoGetResource(deps).file(file), session);
  }
}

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

@Controller('_demo')
export class DemoController {
  @Get('config')
  @Action(DemoConfigGet)
  config(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new DemoConfigGetResource(deps), session);
  }

  @Put('config')
  @Action(DemoConfigUpdate)
  updateConfig(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new DemoConfigUpdateResource(deps).fields(body as DemoConfigUpdate.Fields), session);
  }

  @Post('restaurar')
  @Action(DemoRestore)
  restore(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new DemoRestoreResource(deps), session);
  }

  @Get('estado')
  @Action(DemoStateGet)
  state(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new DemoStateGetResource(deps), session);
  }
}

@Module({ controllers: [ImagesController, TasksController, DemoController] })
export class DemoModule {}
