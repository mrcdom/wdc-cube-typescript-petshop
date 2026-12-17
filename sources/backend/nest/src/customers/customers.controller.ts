/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/customers` (subject `customers`; see `customers.module.ts`).
 */
import { Controller, Delete, Get, Post, Put } from '@nestjs/common';
import {
  CustomerCreate,
  CustomerDelete,
  CustomerFacetsGet,
  CustomerGet,
  CustomerHistoryGet,
  CustomerPetQuery,
  CustomerQuery,
  CustomerUpdate,
} from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('customers')
export class CustomersController {
  @Get()
  @Action(CustomerQuery)
  async list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CustomerQuery(), input);
    return replyOf(action, await action.run(session));
  }

  // the fixed paths before `:id`
  @Get('facets')
  @Action(CustomerFacetsGet)
  async facets(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CustomerFacetsGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id')
  @Action(CustomerGet)
  async get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CustomerGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Post()
  @Action(CustomerCreate)
  async create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CustomerCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Put(':id')
  @Action(CustomerUpdate)
  async update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CustomerUpdate(), input);
    return replyOf(action, await action.run(session));
  }

  @Delete(':id')
  @Action(CustomerDelete)
  async remove(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CustomerDelete(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id/pets')
  @Action(CustomerPetQuery)
  async pets(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CustomerPetQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id/history')
  @Action(CustomerHistoryGet)
  async history(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CustomerHistoryGet(), input);
    return replyOf(action, await action.run(session));
  }
}
