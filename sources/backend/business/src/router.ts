/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The API router: `Request` → `Response`, neutral. Runs over any backend (`PetshopBackend`): in-memory data
 * (service worker, tests) or a server. The routes come from each resource.
 */
import { failure } from './http';
import { negotiate, Translator } from './i18n/i18n';
import { CAMPAIGN_RESOURCES } from './resources/campaigns/index';
import { CATALOG_RESOURCES } from './resources/catalog/index';
import { CEP_RESOURCES, CUSTOMER_RESOURCES } from './resources/customers/index';
import { DEMO_RESOURCES } from './resources/demo/index';
import { FILE_RESOURCES } from './resources/files/index';
import { PET_RESOURCES } from './resources/pets/index';
import { REPORT_RESOURCES } from './resources/reports/index';
import { SALE_RESOURCES } from './resources/sales/index';
import { CASH_RESOURCES } from './resources/cash/index';
import { SCHEDULE_RESOURCES } from './resources/schedule/index';
import { STOCK_RESOURCES } from './resources/stock/index';
import { SUPPLIER_RESOURCES } from './resources/suppliers/index';
import { SESSION_RESOURCES } from './resources/session/index';
import { UNIT_RESOURCES } from './resources/units/index';
import { actionRoute } from './rest/resource';
import { compile, type Route } from './route';
import type { PetshopBackend } from 'petshop-backend-domain';
import { Server, type ServerOptions } from './server';

/**
 * All routes, in lookup order (fixed ones before parameterized ones with the same prefix). Subjects converted to
 * actions come in through their Resources (`actionRoute`: the action's route and profiles, a new Resource per
 * request); the others, through the old `{ run(ctx) }` routes, until they are converted.
 */
export const ROUTES: readonly Route[] = [
  ...SESSION_RESOURCES.map(actionRoute),
  ...UNIT_RESOURCES.map(actionRoute),
  ...CUSTOMER_RESOURCES.map(actionRoute),
  ...PET_RESOURCES.map(actionRoute),
  ...CEP_RESOURCES.map(actionRoute),
  ...SCHEDULE_RESOURCES.map(actionRoute),
  ...CATALOG_RESOURCES.map(actionRoute),
  ...STOCK_RESOURCES.map(actionRoute),
  ...SUPPLIER_RESOURCES.map(actionRoute),
  ...SALE_RESOURCES.map(actionRoute),
  ...CASH_RESOURCES.map(actionRoute),
  ...CAMPAIGN_RESOURCES.map(actionRoute),
  ...REPORT_RESOURCES.map(actionRoute),
  ...FILE_RESOURCES.map(actionRoute),
  ...DEMO_RESOURCES.map(actionRoute),
];

/** Router options. */
export interface HandleOptions {
  /** API base path (default `/api`): the worker uses the registration scope + `api`. */
  base?: string;
}

/** The API: the server and the function that handles requests. */
export interface PetshopApi {
  server: Server;
  handle(request: Request, options?: HandleOptions): Promise<Response>;
}

/**
 * Creates the API over a backend (any `PetshopBackend`: a storage adapter's `SqlBackend`, `MemoryBackend`...). The
 * hosts assemble the application with it: `createApi(new MemoryBackend({ journal }), options)`. The backend comes
 * back alongside, with its own type.
 */
export function createApi<B extends PetshopBackend>(backend: B, options: ServerOptions = {}): PetshopApi & { backend: B } {
  const server = new Server(backend, options);
  server.setRoutes(ROUTES.map(compile));
  return {
    backend,
    server,
    async handle(request, handleOptions = {}) {
      const base = (handleOptions.base ?? '/api').replace(/\/$/, '');
      const { pathname } = new URL(request.url);
      const i18n = Translator.of(negotiate(request.headers.get('Accept-Language')));
      if (!pathname.startsWith(`${base}/`)) return failure(404, 'not_found', i18n.t('server.notFound'));
      try {
        return await server.dispatch(request, pathname.slice(base.length));
      } catch (caught) {
        console.error('[petshop-shared-api]', caught);
        return failure(500, 'internal', i18n.t('server.internal', { error: String(caught) }));
      }
    },
  };
}
