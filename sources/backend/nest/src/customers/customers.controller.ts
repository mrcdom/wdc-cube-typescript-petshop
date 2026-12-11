/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `/customers` (assunto `customers`; ver `customers.module.ts`).
 */
import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { CustomerCreate, CustomerDelete, CustomerGet, CustomerHistoryGet, CustomerPetQuery, CustomerQuery, CustomerUpdate } from 'petshop-shared-api';
import {
  CustomerCreateResource,
  CustomerDeleteResource,
  CustomerGetResource,
  CustomerHistoryGetResource,
  CustomerPetQueryResource,
  CustomerQueryResource,
  CustomerUpdateResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, withQuery } from '../actions';
import { IdPipe } from '../pipes';

@Controller('customers')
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

  @Get(':id/history')
  @Action(CustomerHistoryGet)
  history(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new CustomerHistoryGetResource(deps).id(id), session);
  }
}
