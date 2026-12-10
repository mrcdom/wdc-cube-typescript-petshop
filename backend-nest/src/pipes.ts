/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Pipes de entrada com as mesmas respostas do roteador neutro (`idParam`, `bodyOf`).
 */
import { Injectable, type PipeTransform } from '@nestjs/common';
import { badRequest, HttpError, msg, type Body } from 'petshop-core';
import { BAD_JSON } from './request-context.middleware';

/** Id numérico do caminho; senão, 404 (o recurso não existe). */
@Injectable()
export class IdPipe implements PipeTransform<string, number> {
  transform(raw: string): number {
    if (!/^\d{1,9}$/.test(raw ?? '')) throw new HttpError(404, 'nao_encontrado', msg('server.notFound'));
    return Number(raw);
  }
}

/** Corpo JSON como objeto; JSON malformado ou ausente, 400 `request.badJson`; outro valor, 400 `request.notObject`. */
@Injectable()
export class ObjectBodyPipe implements PipeTransform<unknown, Body> {
  transform(value: unknown): Body {
    if (value === undefined || value === BAD_JSON) throw badRequest('request.badJson');
    if (typeof value !== 'object' || value === null || Array.isArray(value)) throw badRequest('request.notObject');
    return value as Body;
  }
}

/** Corpo como veio (o serviço decide o que fazer com JSON malformado): `BAD_JSON` vira `undefined`. */
@Injectable()
export class LenientBodyPipe implements PipeTransform<unknown, unknown> {
  transform(value: unknown): unknown {
    return value === BAD_JSON ? undefined : value;
  }
}
