/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/cep` (subject `customers`; see `customers.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { CepGet } from 'petshop-shared-api';
import { CepGetImpl, type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('cep')
export class CepController {
  @Get(':cep')
  @Action(CepGet)
  get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CepGetImpl(), session, input);
  }
}
