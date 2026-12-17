/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/breeds` (subject `pets`; see `pets.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { BreedQuery } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('breeds')
export class BreedsController {
  @Get()
  @Action(BreedQuery)
  async list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new BreedQuery(), input);
    return replyOf(action, await action.run(session));
  }
}
