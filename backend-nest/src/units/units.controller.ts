/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Unidades e usuários (assunto `units`, Configurações). Um controlador por recurso do assunto; cada método
 * instancia o Resource do núcleo com as dependências, passa caminho e corpo pela forma fluente da ação e devolve o
 * Outcome como resposta (`execute`). Os perfis vêm da ação (`@Action`); as regras e a validação, do Resource.
 */
import { Body, Controller, Delete, Get, Module, Param, Post, Put } from '@nestjs/common';
import { UnitGet, UnitQuery, UnitUpdate, UserCreate, UserDelete, UserGet, UserQuery, UserUpdate } from 'petshop-api';
import {
  UnitGetResource,
  UnitQueryResource,
  UnitUpdateResource,
  UserCreateResource,
  UserDeleteResource,
  UserGetResource,
  UserQueryResource,
  UserUpdateResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-core';
import { Action, CurrentSession, Deps, execute } from '../actions';
import { IdPipe } from '../pipes';

@Controller('unidades')
export class UnitsController {
  @Get()
  @Action(UnitQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new UnitQueryResource(deps), session);
  }

  @Get(':id')
  @Action(UnitGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new UnitGetResource(deps).id(id), session);
  }

  @Put(':id')
  @Action(UnitUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    // o corpo vai como veio (o Resource confere que é um objeto e valida os campos)
    return execute(new UnitUpdateResource(deps).id(id).changes(body as UnitUpdate.Fields), session);
  }
}

@Controller('usuarios')
export class UsersController {
  @Get()
  @Action(UserQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new UserQueryResource(deps), session);
  }

  @Get(':id')
  @Action(UserGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new UserGetResource(deps).id(id), session);
  }

  @Post()
  @Action(UserCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new UserCreateResource(deps).fields(body as UserCreate.Fields), session);
  }

  @Put(':id')
  @Action(UserUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new UserUpdateResource(deps).id(id).fields(body as UserUpdate.Fields), session);
  }

  @Delete(':id')
  @Action(UserDelete)
  remove(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new UserDeleteResource(deps).id(id), session);
  }
}

@Module({ controllers: [UnitsController, UsersController] })
export class UnitsModule {}
