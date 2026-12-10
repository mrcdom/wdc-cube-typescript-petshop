/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Abre o contexto do pedido (`RequestContext`) e lê o corpo. O analisador de corpo do Nest fica desligado: o corpo
 * é lido aqui, inteiro, para valer a mesma regra do roteador neutro — o JSON é lido pela rota que o pede, sem olhar
 * o `Content-Type`, e um JSON malformado só é erro (400 `request.badJson`) se a rota exigir um objeto
 * (`ObjectBodyPipe`). `req.body` fica com o valor lido, `BAD_JSON` ou `undefined` (vazio); `req.rawBody`, com os bytes
 * (o adaptador genérico refaz o `Request` com eles: formulários e CSV).
 */
import { Inject, Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { negotiate, Translator, type PetshopBackend, type Server } from 'petshop-core';
import { RequestContext, RequestState } from './request-context';
import { BACKEND, CORE_SERVER } from './tokens';

/** Corpo que não é JSON válido. */
export const BAD_JSON = Symbol('BAD_JSON');

/** Teto do corpo (fotos e anexos da demonstração). */
const MAX_BODY = 25 * 1024 * 1024;

/** O pedido do Express com o corpo lido. */
export interface PetshopRequest extends Request {
  rawBody?: Buffer;
}

/** O corpo como JSON, se couber. */
function parseBody(raw: Buffer, type: string): unknown {
  if (!raw.length || type.startsWith('multipart/form-data')) return undefined;
  try {
    return JSON.parse(raw.toString('utf8'));
  } catch {
    return BAD_JSON;
  }
}

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  constructor(
    @Inject(BACKEND) private readonly backend: PetshopBackend,
    @Inject(CORE_SERVER) private readonly server: Server,
  ) {}

  use(req: PetshopRequest, res: Response, next: NextFunction): void {
    const state = new RequestState(Translator.of(negotiate(req.headers['accept-language'] ?? null)), this.backend, this.server);
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        res.status(413).json({ code: 'pedido', message: 'payload too large' });
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('error', next);
    req.on('end', () => {
      if (size > MAX_BODY) return;
      req.rawBody = Buffer.concat(chunks);
      req.body = parseBody(req.rawBody, req.headers['content-type'] ?? '');
      RequestContext.run(state, () => next());
    });
  }
}
