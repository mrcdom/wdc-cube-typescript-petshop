/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A rota do roteador neutro e o contexto do pedido. Toda rota vem de um Resource (`actionRoute`, em
 * rest/resource.ts); as que não são GET rodam dentro de uma transação (`required`) aberta pelo servidor.
 */
import type { Profile, User } from 'petshop-shared-api';
import type { Translator } from './i18n/i18n';
import type { PetshopData } from 'petshop-backend-domain';
import type { Server } from './server';

/** O contexto de um pedido. */
export interface Ctx {
  request: Request;
  url: URL;
  /** Parâmetros do caminho (`:id`). */
  params: Record<string, string>;
  query: URLSearchParams;
  /** Os dados no contexto do pedido (idioma, relógio, usuário): repositórios, transações e arquivos. */
  data: PetshopData;
  server: Server;
  /** Usuário do token (sempre presente nas rotas autenticadas). */
  user: User;
  /** Idioma do pedido (`Accept-Language`): mensagens e documentos gerados para a pessoa. */
  i18n: Translator;
}

/** Uma rota. */
export interface Route {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Caminho com parâmetros: `/customers/:id/pets`. */
  path: string;
  /** Exige sessão (padrão: sim). */
  auth?: boolean;
  /** Perfis com acesso (padrão: todos). */
  profiles?: readonly Profile[];
  /** Sofre latência e falhas simuladas (padrão: sim). */
  simulate?: boolean;
  run(ctx: Ctx): unknown;
}

/** Rota compilada. */
export interface CompiledRoute extends Route {
  regex: RegExp;
  names: string[];
}

/** Compila o caminho da rota numa expressão. */
export function compile(route: Route): CompiledRoute {
  const names: string[] = [];
  const pattern = route.path.replace(/[.+*?^$()[\]{}|\\]/g, '\\$&').replace(/:([a-zA-Z]+)/g, (_, name: string) => {
    names.push(name);
    return '([^/]+)';
  });
  return { ...route, regex: new RegExp(`^${pattern}$`), names };
}
