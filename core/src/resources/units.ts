/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Unidades e usuários no roteador neutro: só transporte (caminho, perfis, corpo); as regras estão em
 * `services/units.ts`, as mesmas que os controladores do Nest chamam.
 */
import { created } from '../http';
import { bodyOf, idParam, type Route } from '../route';
import * as units from '../services/units';

const { UNIT_PROFILES: P } = units;

export const unitRoutes: Route[] = [
  { method: 'GET', path: '/unidades', run: (ctx) => units.listUnits(ctx) },
  { method: 'GET', path: '/unidades/:id', run: (ctx) => units.getUnit(ctx, idParam(ctx)) },
  { method: 'PUT', path: '/unidades/:id', profiles: P.updateUnit, run: async (ctx) => units.updateUnit(ctx, idParam(ctx), await bodyOf(ctx)) },
  { method: 'GET', path: '/usuarios', run: (ctx) => units.listUsers(ctx) },
  { method: 'GET', path: '/usuarios/:id', run: (ctx) => units.getUser(ctx, idParam(ctx)) },
  { method: 'POST', path: '/usuarios', profiles: P.createUser, run: async (ctx) => created(await units.createUser(ctx, await bodyOf(ctx))) },
  { method: 'PUT', path: '/usuarios/:id', run: async (ctx) => units.updateUser(ctx, idParam(ctx), await bodyOf(ctx)) },
  { method: 'DELETE', path: '/usuarios/:id', profiles: P.deleteUser, run: (ctx) => units.deleteUser(ctx, idParam(ctx)) },
];
