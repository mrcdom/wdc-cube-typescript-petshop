/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/customers` (subject `customers`; see `customers.module.ts`).
 */
import { Controller, Delete, Get, Post, Put } from '@nestjs/common';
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
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('customers')
export class CustomersController {
  @Get()
  @Action(CustomerQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CustomerQueryResource(deps), session, input);
  }

  @Get(':id')
  @Action(CustomerGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CustomerGetResource(deps), session, input);
  }

  @Post()
  @Action(CustomerCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CustomerCreateResource(deps), session, input);
  }

  @Put(':id')
  @Action(CustomerUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CustomerUpdateResource(deps), session, input);
  }

  @Delete(':id')
  @Action(CustomerDelete)
  remove(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CustomerDeleteResource(deps), session, input);
  }

  @Get(':id/pets')
  @Action(CustomerPetQuery)
  pets(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CustomerPetQueryResource(deps), session, input);
  }

  @Get(':id/history')
  @Action(CustomerHistoryGet)
  history(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CustomerHistoryGetResource(deps), session, input);
  }
}
