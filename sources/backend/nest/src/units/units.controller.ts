/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/units` (subject `units`; see `units.module.ts`).
 */
import { Controller, Get, Put } from '@nestjs/common';
import { UnitGet, UnitQuery, UnitUpdate } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('units')
export class UnitsController {
  @Get()
  @Action(UnitQuery)
  async list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new UnitQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id')
  @Action(UnitGet)
  async get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new UnitGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Put(':id')
  @Action(UnitUpdate)
  async update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new UnitUpdate(), input);
    return replyOf(action, await action.run(session));
  }
}
