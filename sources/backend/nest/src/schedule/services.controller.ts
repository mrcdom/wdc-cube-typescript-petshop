/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/services` (subject `schedule`; see `schedule.module.ts`).
 */
import { Controller, Get, Patch, Post, Put } from '@nestjs/common';
import { ServiceCategoryQuery, ServiceCreate, ServicePriceUpdate, ServiceQuery, ServiceUpdate } from 'petshop-shared-api';
import {
  ServiceCategoryQueryImpl,
  ServiceCreateImpl,
  ServicePriceUpdateImpl,
  ServiceQueryImpl,
  ServiceUpdateImpl,
  type ServerSession,
} from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('services')
export class ServicesController {
  @Get('categories')
  @Action(ServiceCategoryQuery)
  categories(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new ServiceCategoryQueryImpl(), session, input);
  }

  @Get()
  @Action(ServiceQuery)
  list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new ServiceQueryImpl(), session, input);
  }

  @Post()
  @Action(ServiceCreate)
  create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new ServiceCreateImpl(), session, input);
  }

  @Patch('prices')
  @Action(ServicePriceUpdate)
  prices(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new ServicePriceUpdateImpl(), session, input);
  }

  @Put(':id')
  @Action(ServiceUpdate)
  update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new ServiceUpdateImpl(), session, input);
  }
}
