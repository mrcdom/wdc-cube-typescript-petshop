/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O roteador da API: `Request` → `Response`, puro. Roda no service worker (diário no IndexedDB) e no
 * Node (testes, diário em memória). As rotas vêm de cada recurso.
 */
import { failure } from './http';
import { negotiate, Translator } from './i18n/i18n';
import { campaignRoutes } from './resources/campaigns';
import { catalogRoutes } from './resources/catalog';
import { customerRoutes } from './resources/customers';
import { demoRoutes } from './resources/demo';
import { fileRoutes } from './resources/files';
import { reportRoutes } from './resources/reports';
import { salesRoutes } from './resources/sales';
import { scheduleRoutes } from './resources/schedule';
import { sessionRoutes } from './resources/session';
import { unitRoutes } from './resources/units';
import { compile, type Route } from './route';
import { Server, type ServerOptions } from './server';
import { MemoryJournal } from './store/journal';

/** Todas as rotas, na ordem de busca (as fixas antes das com parâmetro do mesmo prefixo). */
export const ROUTES: readonly Route[] = [
  ...sessionRoutes,
  ...unitRoutes,
  ...customerRoutes,
  ...scheduleRoutes,
  ...catalogRoutes,
  ...salesRoutes,
  ...campaignRoutes,
  ...reportRoutes,
  ...fileRoutes,
  ...demoRoutes,
];

/** Opções do roteador. */
export interface HandleOptions {
  /** Caminho base da API (padrão `/api`): o worker usa o escopo do registro + `api`. */
  base?: string;
}

/** A API: o servidor e a função que atende pedidos. */
export interface PetshopApi {
  server: Server;
  handle(request: Request, options?: HandleOptions): Promise<Response>;
}

/** Cria a API sobre um diário (padrão: memória). */
export function createApi(options: Partial<ServerOptions> = {}): PetshopApi {
  const server = new Server({ journal: new MemoryJournal(), ...options });
  server.setRoutes(ROUTES.map(compile));
  return {
    server,
    async handle(request, handleOptions = {}) {
      const base = (handleOptions.base ?? '/api').replace(/\/$/, '');
      const { pathname } = new URL(request.url);
      const i18n = Translator.of(negotiate(request.headers.get('Accept-Language')));
      if (!pathname.startsWith(`${base}/`)) return failure(404, 'nao_encontrado', i18n.t('server.notFound'));
      try {
        return await server.dispatch(request, pathname.slice(base.length));
      } catch (caught) {
        console.error('[petshop-api]', caught);
        return failure(500, 'interno', i18n.t('server.internal', { error: String(caught) }));
      }
    },
  };
}
