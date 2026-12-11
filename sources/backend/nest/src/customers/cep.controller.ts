/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/cep` (subject `customers`; see `customers.module.ts`).
 */
import { Controller, Get, Param } from '@nestjs/common';
import { CepGet } from 'petshop-shared-api';
import { CepGetResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute } from '../actions';

@Controller('cep')
export class CepController {
  @Get(':cep')
  @Action(CepGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('cep') cep: string): Promise<Response> {
    return execute(new CepGetResource(deps).cep(cep), session);
  }
}
