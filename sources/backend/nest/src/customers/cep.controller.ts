/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/cep` (subject `customers`; see `customers.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { CepGet } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('cep')
export class CepController {
  @Get(':cep')
  @Action(CepGet)
  async get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CepGet(), input);
    return replyOf(action, await action.run(session));
  }
}
