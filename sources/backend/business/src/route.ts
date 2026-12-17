/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The neutral router's route and the request context. Every route comes from an action's implementation (`ApiImpl.route`, in
 * rest/api-impl.ts); the non-GET ones run inside a transaction (`required`) opened by the server.
 */
import type { Profile, User } from 'petshop-shared-api';
import type { Translator } from './i18n/i18n';
import type { PetshopRepo } from 'petshop-backend-domain';
import type { Server } from './server';

/** The context of a request. */
export interface Ctx {
  request: Request;
  url: URL;
  /** Path parameters (`:id`). */
  params: Record<string, string>;
  query: URLSearchParams;
  /** The repo in the request context (language, clock, user): repositories, transactions and files. */
  repo: PetshopRepo;
  server: Server;
  /** The token's user (always present on authenticated routes). */
  user: User;
  /** The request language (`Accept-Language`): messages and documents generated for the person. */
  i18n: Translator;
}

/** A route. */
export interface Route {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Path with parameters: `/customers/:id/pets`. */
  path: string;
  /** Requires a session (default: yes). */
  auth?: boolean;
  /** Profiles with access (default: all). */
  profiles?: readonly Profile[];
  /** Subject to simulated latency and failures (default: yes). */
  simulate?: boolean;
  run(ctx: Ctx): unknown;
}

/** Compiled route. */
export interface CompiledRoute extends Route {
  regex: RegExp;
  names: string[];
}

/** Compiles the route path into a regular expression. */
export function compile(route: Route): CompiledRoute {
  const names: string[] = [];
  const pattern = route.path.replace(/[.+*?^$()[\]{}|\\]/g, '\\$&').replace(/:([a-zA-Z]+)/g, (_, name: string) => {
    names.push(name);
    return '([^/]+)';
  });
  return { ...route, regex: new RegExp(`^${pattern}$`), names };
}
