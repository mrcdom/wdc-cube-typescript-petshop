/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recurso `/sessao` no roteador neutro: só transporte; as regras estão em `services/session.ts`.
 */
import { readJson } from '../http';
import type { Route } from '../route';
import { login, recover, sessionOf } from '../services/session';

export const sessionRoutes: Route[] = [
  { method: 'POST', path: '/sessao', auth: false, run: async (ctx) => login(ctx.data, await readJson(ctx.request)) },
  {
    method: 'GET',
    path: '/sessao',
    run: (ctx) => sessionOf(ctx, (ctx.request.headers.get('Authorization') ?? '').slice('Bearer '.length)),
  },
  { method: 'DELETE', path: '/sessao', auth: false, run: () => undefined },
  { method: 'POST', path: '/sessao/recuperar', auth: false, run: async (ctx) => recover(await readJson(ctx.request)) },
];
