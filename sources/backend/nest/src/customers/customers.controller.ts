/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/customers` (subject `customers`; see `customers.module.ts`).
 */
import { Controller, Delete, Get, Post, Put } from '@nestjs/common';
import { CustomerCreate, CustomerDelete, CustomerGet, CustomerHistoryGet, CustomerPetQuery, CustomerQuery, CustomerUpdate } from 'petshop-shared-api';
import {
  CustomerCreateImpl,
  CustomerDeleteImpl,
  CustomerGetImpl,
  CustomerHistoryGetImpl,
  CustomerPetQueryImpl,
  CustomerQueryImpl,
  CustomerUpdateImpl,
  type ServerSession,
} from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('customers')
export class CustomersController {
  @Get()
  @Action(CustomerQuery)
  list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CustomerQueryImpl(), session, input);
  }

  @Get(':id')
  @Action(CustomerGet)
  get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CustomerGetImpl(), session, input);
  }

  @Post()
  @Action(CustomerCreate)
  create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CustomerCreateImpl(), session, input);
  }

  @Put(':id')
  @Action(CustomerUpdate)
  update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CustomerUpdateImpl(), session, input);
  }

  @Delete(':id')
  @Action(CustomerDelete)
  remove(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CustomerDeleteImpl(), session, input);
  }

  @Get(':id/pets')
  @Action(CustomerPetQuery)
  pets(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CustomerPetQueryImpl(), session, input);
  }

  @Get(':id/history')
  @Action(CustomerHistoryGet)
  history(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CustomerHistoryGetImpl(), session, input);
  }
}
