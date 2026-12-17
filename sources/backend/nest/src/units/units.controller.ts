/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/units` (subject `units`; see `units.module.ts`).
 */
import { Controller, Get, Put } from '@nestjs/common';
import { UnitGet, UnitQuery, UnitUpdate } from 'petshop-shared-api';
import { UnitGetImpl, UnitQueryImpl, UnitUpdateImpl, type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('units')
export class UnitsController {
  @Get()
  @Action(UnitQuery)
  list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new UnitQueryImpl(), session, input);
  }

  @Get(':id')
  @Action(UnitGet)
  get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new UnitGetImpl(), session, input);
  }

  @Put(':id')
  @Action(UnitUpdate)
  update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new UnitUpdateImpl(), session, input);
  }
}
