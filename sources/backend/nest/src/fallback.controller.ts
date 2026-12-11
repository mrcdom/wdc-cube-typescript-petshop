/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O que nenhum controlador atende: 405 `method_not_allowed` se o caminho existe com outro método, senão 404 `not_found`,
 * com as mensagens do roteador neutro (que procura a rota antes de autenticar: aqui também não pede sessão).
 * Registrado por último; os caminhos vêm das mesmas ações que os controladores atendem (`ROUTES` do núcleo).
 */
import { All, Controller, Module, Req, Res } from '@nestjs/common';
import type { Request } from 'express';
import { compile, failure, ROUTES } from 'petshop-backend-resources';
import { RequestContext } from './request-context';
import { NoSimulation, Public } from './tokens';

const COMPILED = ROUTES.map(compile);

@Controller()
export class FallbackController {
  @All('*path')
  @Public()
  @NoSimulation()
  handle(@Req() req: Request, @Res() _res: unknown): Response {
    const { i18n } = RequestContext.current();
    const path = new URL(req.originalUrl, 'http://localhost').pathname.replace(/^\/api(?=\/)/, '');
    if (COMPILED.some((route) => route.regex.test(path))) return failure(405, 'method_not_allowed', i18n.t('server.method', { method: req.method, path }));
    return failure(404, 'not_found', i18n.t('server.routeNotFound', { method: req.method, path }));
  }
}

@Module({ controllers: [FallbackController] })
export class FallbackModule {}
