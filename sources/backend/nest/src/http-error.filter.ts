/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Exception filter: the same `{ code, message }` and the same statuses as the neutral router. The core's `HttpError`
 * (validation, conflict, session, profile...) becomes its response, with the message in the request's language;
 * `RestError` (an action's structured error, with the message already built), too; a route Nest does not know,
 * 404 `not_found`; any other error, 500 `internal` (and it goes to the log).
 */
import { Catch, HttpException, Logger, NotFoundException, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { Request, Response } from 'express';
import { RestError, type RestErrorBody } from 'petshop-shared-api';
import { HttpError, negotiate, Translator } from 'petshop-backend-resources';
import { RequestContext } from './request-context';

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  readonly #logger = new Logger('petshop-shared-api');

  catch(caught: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const i18n = RequestContext.find()?.i18n ?? Translator.of(negotiate(req.headers['accept-language'] ?? null));
    let status: number;
    let body: RestErrorBody;
    if (caught instanceof HttpError) {
      status = caught.status;
      body = { code: caught.code, message: i18n.t(caught.msg), ...(caught.reason !== undefined && { reason: caught.reason }) };
    } else if (caught instanceof RestError) {
      status = caught.status;
      body = caught.toBody();
    } else if (caught instanceof NotFoundException) {
      status = 404;
      body = { code: 'not_found', message: i18n.t('server.notFound') };
    } else if (caught instanceof HttpException && caught.getStatus() < 500) {
      status = caught.getStatus();
      body = { code: 'bad_request', message: caught.message };
    } else {
      this.#logger.error(caught instanceof Error ? (caught.stack ?? caught.message) : String(caught));
      status = 500;
      body = { code: 'internal', message: i18n.t('server.internal', { error: String(caught) }) };
    }
    if (res.headersSent) return;
    res.status(status).json(body);
  }
}
