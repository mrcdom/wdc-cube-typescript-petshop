/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What no controller serves: 405 `method_not_allowed` if the path exists with another method, otherwise 404
 * `not_found`, with the neutral router's messages (which looks up the route before authenticating: here it does not
 * ask for a session either). Registered last; the paths come from the same actions the controllers serve (the core
 * `ROUTES`).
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
