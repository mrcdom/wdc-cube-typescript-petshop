/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O roteador da API: `Request` → `Response`, neutro. Roda sobre qualquer backend (`PetshopBackend`): os dados em
 * memória (service worker, testes) ou um servidor. As rotas vêm de cada recurso.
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
 * Todas as rotas, na ordem de busca (as fixas antes das com parâmetro do mesmo prefixo). Os assuntos convertidos
 * para ações entram pelos seus Resources (`actionRoute`: rota e perfis da ação, Resource novo a cada pedido); os
 * demais, pelas rotas `{ run(ctx) }` de antes, até serem convertidos.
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

/** Cria a API sobre um backend. */
export function createApi(backend: PetshopBackend, options: ServerOptions = {}): PetshopApi {
  const server = new Server(backend, options);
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
        console.error('[petshop-shared-api]', caught);
        return failure(500, 'interno', i18n.t('server.internal', { error: String(caught) }));
      }
    },
  };
}
