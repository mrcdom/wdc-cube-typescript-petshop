/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A tabela de rotas do núcleo (`ROUTES`), compilada, para o adaptador genérico: as áreas que ainda não têm
 * serviços tipados são atendidas por um controlador só (`CoreRoutesController`), que acha a rota aqui. A guarda lê
 * os perfis da rota achada; o interceptador de simulação, o `simulate`.
 */
import type { Request } from 'express';
import { compile, ROUTES, type CompiledRoute } from 'petshop-core';

/** Metadado: o manipulador é o adaptador genérico. */
export const CORE_ADAPTER = 'petshop:core-adapter';

/** Resultado da busca: a rota com os parâmetros, "método errado" ou nada. */
export type CoreMatch = { route: CompiledRoute; params: Record<string, string> } | 'method' | undefined;

const COMPILED = ROUTES.map(compile);

/** Caminho relativo à API (`/tutores`), sem a consulta. */
export function apiPath(req: Request): string {
  const pathname = new URL(req.originalUrl, 'http://localhost').pathname;
  return pathname.replace(/^\/api(?=\/)/, '');
}

/** Acha a rota do núcleo (a mesma ordem de busca do roteador neutro). */
export function findCoreRoute(method: string, path: string): CoreMatch {
  let other = false;
  for (const route of COMPILED) {
    const match = route.regex.exec(path);
    if (!match) continue;
    if (route.method === method) {
      const params: Record<string, string> = {};
      route.names.forEach((name, i) => (params[name] = decodeURIComponent(match[i + 1]!)));
      return { route, params };
    }
    other = true;
  }
  return other ? 'method' : undefined;
}

const MATCH = Symbol('coreMatch');

/** A rota do núcleo deste pedido (achada uma vez, guardada no pedido). */
export function coreMatchOf(req: Request): CoreMatch {
  const holder = req as unknown as { [MATCH]?: CoreMatch };
  if (!(MATCH in holder)) holder[MATCH] = findCoreRoute(req.method, apiPath(req));
  return holder[MATCH];
}
