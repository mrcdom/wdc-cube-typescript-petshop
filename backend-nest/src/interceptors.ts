/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os interceptadores globais, de fora para dentro:
 *
 * 1. `WebResponseInterceptor` — o adaptador genérico devolve a `Response` (Fetch) do núcleo; ela é escrita no Express
 *    só aqui, depois do commit.
 * 2. `SimulationInterceptor` — latência e falha simuladas da demonstração (`/_demo/config`); desligadas por padrão no
 *    servidor (a configuração inicial é zero), as rotas da demonstração nunca as sofrem.
 * 3. `TransactionInterceptor` — todo pedido que não é GET roda em `required` (o `TransactionServiceImpl` do
 *    wdc-framework-persistence): um erro no meio desfaz o que o pedido gravou; a resposta sai depois do commit.
 */
import { Inject, Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response as ExpressResponse } from 'express';
import { HttpError, msg, type PetshopBackend, type ServerOptions } from 'petshop-core';
import { from, lastValueFrom, mergeMap, of, type Observable } from 'rxjs';
import { CORE_ADAPTER, coreMatchOf } from './core-routes/core-routes';
import { ACTION } from './actions';
import { RequestContext } from './request-context';
import { BACKEND, NO_SIMULATION, SERVER_OPTIONS } from './tokens';

@Injectable()
export class WebResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const res = context.switchToHttp().getResponse<ExpressResponse>();
    return next.handle().pipe(mergeMap((value) => (value instanceof Response ? from(writeResponse(res, value)) : of(value))));
  }
}

/** Escreve uma `Response` (Fetch) no Express. */
async function writeResponse(res: ExpressResponse, response: Response): Promise<undefined> {
  res.status(response.status);
  response.headers.forEach((value, name) => res.setHeader(name, value));
  res.end(response.body ? Buffer.from(await response.arrayBuffer()) : undefined);
  return undefined;
}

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
      if (failRate > 0 && Math.random() < failRate) throw new HttpError(500, 'falha_simulada', msg('server.simulated'));
    }
    return next.handle();
  }

  #simulated(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    const action = this.reflector.getAllAndOverride<{ simulated: boolean } | undefined>(ACTION, targets);
    if (action) return action.simulated;
    if (this.reflector.getAllAndOverride<boolean>(CORE_ADAPTER, targets)) {
      const match = coreMatchOf(context.switchToHttp().getRequest<Request>());
      return typeof match === 'object' && match.route.simulate !== false;
    }
    return !this.reflector.getAllAndOverride<boolean>(NO_SIMULATION, targets);
  }
}

@Injectable()
export class TransactionInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.switchToHttp().getRequest<Request>().method === 'GET') return next.handle();
    const { data } = RequestContext.current();
    return from(data.transactions.required(() => lastValueFrom(next.handle(), { defaultValue: undefined })));
  }
}
