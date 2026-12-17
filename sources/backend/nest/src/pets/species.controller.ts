/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/species` (subject `pets`; see `pets.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { SpeciesQuery } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('species')
export class SpeciesController {
  @Get()
  @Action(SpeciesQuery)
  async list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new SpeciesQuery(), input);
    return replyOf(action, await action.run(session));
  }
}
