/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `TransactionInterceptor`: um dos interceptadores globais (a ordem está em `index.ts`).
 */
import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import type { Request } from 'express';
import { from, lastValueFrom, type Observable } from 'rxjs';
import { RequestContext } from '../request-context';

@Injectable()
export class TransactionInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.switchToHttp().getRequest<Request>().method === 'GET') return next.handle();
    const { data } = RequestContext.current();
    return from(data.transactions.required(() => lastValueFrom(next.handle(), { defaultValue: undefined })));
  }
}
