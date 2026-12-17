/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The API router: `Request` → `Response`, neutral. Runs over any backend (`PetshopBackend`): the SQL backend in the
 * browser (service worker, page; PGlite), in the tests or in a server. The routes come from each resource.
 */
import { failure } from './http';
import { negotiate, Translator } from './i18n/i18n';
import { actionRoute } from './rest/resource';
import { compile, type Route } from './route';
import { installServerApi, SERVER_API } from './server-api';
import type { PetshopBackend } from 'petshop-backend-domain';
import { Server, type ServerOptions } from './server';

/**
 * All routes, in lookup order (fixed ones before parameterized ones with the same prefix): one per implemented action
 * (`actionRoute`: the action's route and profiles; a new action per request, filled from it and run — its listener,
 * the implementation).
 */
export const ROUTES: readonly Route[] = SERVER_API.map((impl) => actionRoute(impl.action));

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

/** Creates the API over a backend. */
export function createApi(backend: PetshopBackend, options: ServerOptions = {}): PetshopApi {
  // first of all: the actions the server's code runs go to their implementations, in the process
  installServerApi();
  const server = new Server(backend, options);
  server.setRoutes(ROUTES.map(compile));
  return {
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
