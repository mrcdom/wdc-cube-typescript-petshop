/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `SimulationInterceptor`: one of the global interceptors (the order is in `index.ts`).
 */
import { Inject, Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type PetshopBackend } from 'petshop-backend-domain';
import { HttpError, msg, type ServerOptions } from 'petshop-backend-resources';
import { type Observable } from 'rxjs';
import { ACTION } from '../actions';
import { BACKEND, NO_SIMULATION, SERVER_OPTIONS } from '../tokens';

@Injectable()
export class SimulationInterceptor implements NestInterceptor {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(BACKEND) private readonly backend: PetshopBackend,
    @Inject(SERVER_OPTIONS) private readonly options: ServerOptions,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    if (this.#simulated(context)) {
      const { latencyMin, latencyMax, failRate } = (await this.backend.demo.state()).config;
      const delay = latencyMin + Math.random() * Math.max(0, latencyMax - latencyMin);
      if (delay > 0) await (this.options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))))(delay);
      if (failRate > 0 && Math.random() < failRate) throw new HttpError(500, 'simulated_failure', msg('server.simulated'));
    }
    return next.handle();
  }

  #simulated(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    const action = this.reflector.getAllAndOverride<{ simulated: boolean } | undefined>(ACTION, targets);
    if (action) return action.simulated;
    return !this.reflector.getAllAndOverride<boolean>(NO_SIMULATION, targets);
  }
}
