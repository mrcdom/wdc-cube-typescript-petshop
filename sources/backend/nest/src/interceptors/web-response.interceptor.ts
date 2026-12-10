/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `WebResponseInterceptor`: um dos interceptadores globais (a ordem está em `index.ts`).
 */
import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import type { Response as ExpressResponse } from 'express';
import { from, mergeMap, of, type Observable } from 'rxjs';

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
