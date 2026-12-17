/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/breeds` (subject `pets`; see `pets.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { BreedQuery } from 'petshop-shared-api';
import { BreedQueryImpl, type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('breeds')
export class BreedsController {
  @Get()
  @Action(BreedQuery)
  list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new BreedQueryImpl(), session, input);
  }
}
