/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/services` (subject `schedule`; see `schedule.module.ts`).
 */
import { Controller, Get, Patch, Post, Put } from '@nestjs/common';
import { ServiceCategoryQuery, ServiceCreate, ServicePriceUpdate, ServiceQuery, ServiceUpdate } from 'petshop-shared-api';
import {
  ServiceCategoryQueryResource,
  ServiceCreateResource,
  ServicePriceUpdateResource,
  ServiceQueryResource,
  ServiceUpdateResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('services')
export class ServicesController {
  @Get('categories')
  @Action(ServiceCategoryQuery)
  categories(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new ServiceCategoryQueryResource(deps), session, input);
  }

  @Get()
  @Action(ServiceQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new ServiceQueryResource(deps), session, input);
  }

  @Post()
  @Action(ServiceCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new ServiceCreateResource(deps), session, input);
  }

  @Patch('prices')
  @Action(ServicePriceUpdate)
  prices(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new ServicePriceUpdateResource(deps), session, input);
  }

  @Put(':id')
  @Action(ServiceUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new ServiceUpdateResource(deps), session, input);
  }
}
