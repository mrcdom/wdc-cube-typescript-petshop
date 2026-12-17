/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/species` (subject `pets`; see `pets.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { SpeciesQuery } from 'petshop-shared-api';
import { SpeciesQueryImpl, type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('species')
export class SpeciesController {
  @Get()
  @Action(SpeciesQuery)
  list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new SpeciesQueryImpl(), session, input);
  }
}
