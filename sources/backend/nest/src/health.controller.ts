/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /api/health`: o servidor está de pé e o banco responde (o healthcheck do compose). Só do Nest: o worker não tem.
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
    return { status: 'ok', units: await RequestContext.current().data.units.count(new UnitCriteria()) };
  }
}

@Module({ controllers: [HealthController] })
export class HealthModule {}
