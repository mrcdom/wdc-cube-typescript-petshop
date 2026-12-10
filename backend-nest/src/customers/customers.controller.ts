/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Tutores e CEP (assunto `customers`). Um controlador por prefixo; cada método instancia o Resource do núcleo com
 * as dependências, passa caminho, consulta e corpo pela forma fluente da ação e devolve o Outcome como resposta
 * (`execute`). Os perfis vêm da ação (`@Action`); as regras e a validação, do Resource.
 */
import { Body, Controller, Delete, Get, Module, Param, Post, Put, Query } from '@nestjs/common';
import { CepGet, CustomerCreate, CustomerDelete, CustomerGet, CustomerHistoryGet, CustomerPetQuery, CustomerQuery, CustomerUpdate, type QueryValue } from 'petshop-api';
import {
  CepGetResource,
  CustomerCreateResource,
  CustomerDeleteResource,
  CustomerGetResource,
  CustomerHistoryGetResource,
  CustomerPetQueryResource,
  CustomerQueryResource,
  CustomerUpdateResource,
  type Resource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-core';
import { Action, CurrentSession, Deps, execute } from '../actions';
import { IdPipe } from '../pipes';

/** A consulta como veio (texto; o Resource valida), nos parâmetros da ação. */
export function withQuery<R extends Resource>(resource: R, query: Record<string, unknown>): R {
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === 'string' || Array.isArray(value)) resource.queryParams[key] = value as QueryValue;
  }
  return resource;
}

@Controller('tutores')
export class CustomersController {
  @Get()
  @Action(CustomerQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query() query: Record<string, unknown>): Promise<Response> {
    return execute(withQuery(new CustomerQueryResource(deps), query), session);
  }

  @Get(':id')
  @Action(CustomerGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new CustomerGetResource(deps).id(id), session);
  }

  @Post()
  @Action(CustomerCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new CustomerCreateResource(deps).fields(body as CustomerCreate.Fields), session);
  }

  @Put(':id')
  @Action(CustomerUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new CustomerUpdateResource(deps).id(id).fields(body as CustomerUpdate.Fields), session);
  }

  @Delete(':id')
  @Action(CustomerDelete)
  remove(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new CustomerDeleteResource(deps).id(id), session);
  }

  @Get(':id/pets')
  @Action(CustomerPetQuery)
  pets(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new CustomerPetQueryResource(deps).id(id), session);
  }

  @Get(':id/historico')
  @Action(CustomerHistoryGet)
  history(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new CustomerHistoryGetResource(deps).id(id), session);
  }
}

@Controller('cep')
export class CepController {
  @Get(':cep')
  @Action(CepGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('cep') cep: string): Promise<Response> {
    return execute(new CepGetResource(deps).cep(cep), session);
  }
}

@Module({ controllers: [CustomersController, CepController] })
export class CustomersModule {}
