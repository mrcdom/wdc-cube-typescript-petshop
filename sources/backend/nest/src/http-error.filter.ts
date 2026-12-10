/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Filtro de exceções: o mesmo `{ code, message }` e os mesmos estados do roteador neutro. `HttpError` do núcleo
 * (validação, conflito, sessão, perfil...) vira a sua resposta, com a mensagem no idioma do pedido; `RestError`
 * (erro estruturado de uma ação, com a mensagem já pronta), também; rota que o Nest
 * não conhece, 404 `nao_encontrado`; qualquer outro erro, 500 `interno` (e vai para o registro).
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
      body = { code: 'nao_encontrado', message: i18n.t('server.notFound') };
    } else if (caught instanceof HttpException && caught.getStatus() < 500) {
      status = caught.getStatus();
      body = { code: 'pedido', message: caught.message };
    } else {
      this.#logger.error(caught instanceof Error ? (caught.stack ?? caught.message) : String(caught));
      status = 500;
      body = { code: 'interno', message: i18n.t('server.internal', { error: String(caught) }) };
    }
    if (res.headersSent) return;
    res.status(status).json(body);
  }
}
