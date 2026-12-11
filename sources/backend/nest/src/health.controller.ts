/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /api/health`: the server is up and the database answers (the compose healthcheck). Nest only: the worker has none.
 */
import { Controller, Get, Module } from '@nestjs/common';
import { UnitCriteria } from 'petshop-backend-domain';
import { RequestContext } from './request-context';
import { NoSimulation, Public } from './tokens';

@Controller('health')
export class HealthController {
  @Get()
  @Public()
  @NoSimulation()
  async check(): Promise<{ status: 'ok'; units: number }> {
    // prettier-ignore
    return { status: 'ok', units: await RequestContext.current().repo.units.count(new UnitCriteria()) };
  }
}

@Module({ controllers: [HealthController] })
export class HealthModule {}
