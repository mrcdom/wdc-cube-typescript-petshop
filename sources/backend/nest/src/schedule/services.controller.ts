/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/services` (subject `schedule`; see `schedule.module.ts`).
 */
import { Controller, Get, Patch, Post, Put } from '@nestjs/common';
import { ServiceCategoryQuery, ServiceCreate, ServicePriceUpdate, ServiceQuery, ServiceUpdate } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('services')
export class ServicesController {
  @Get('categories')
  @Action(ServiceCategoryQuery)
  async categories(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new ServiceCategoryQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Get()
  @Action(ServiceQuery)
  async list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new ServiceQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Post()
  @Action(ServiceCreate)
  async create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new ServiceCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Patch('prices')
  @Action(ServicePriceUpdate)
  async prices(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new ServicePriceUpdate(), input);
    return replyOf(action, await action.run(session));
  }

  @Put(':id')
  @Action(ServiceUpdate)
  async update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new ServiceUpdate(), input);
    return replyOf(action, await action.run(session));
  }
}
