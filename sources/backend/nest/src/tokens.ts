/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Tokens de injeção e metadados das rotas.
 */
import { SetMetadata } from '@nestjs/common';
import type { Profile } from 'petshop-shared-api';
import type { PetshopBackend } from 'petshop-backend-domain';
import type { Server, ServerOptions } from 'petshop-backend-resources';

/** O backend de dados (`SqlBackend`). */
export const BACKEND = Symbol('PetshopBackend');
/** O servidor neutro do núcleo: relógio, tarefas lentas, o que os Resources recebem em `ResourceDeps`. */
export const CORE_SERVER = Symbol('CoreServer');
/** Opções do servidor (relógio, espera da latência simulada). */
export const SERVER_OPTIONS = Symbol('ServerOptions');

/** O que o módulo recebe de quem o monta (`main.ts`, testes). */
export interface PetshopNestOptions {
  backend: PetshopBackend;
  server: Server;
  options?: ServerOptions;
}

/** Metadado: rota pública (sem sessão). */
export const PUBLIC = 'petshop:public';
/** Metadado: perfis com acesso. */
export const PROFILES = 'petshop:profiles';
/** Metadado: sem latência nem falha simulada. */
export const NO_SIMULATION = 'petshop:no-simulation';

/** Rota pública (o padrão é exigir sessão). */
export const Public = () => SetMetadata(PUBLIC, true);
/** Perfis com acesso (o padrão é todos). */
export const Profiles = (...profiles: readonly Profile[]) => SetMetadata(PROFILES, profiles);
/** Rota sem latência nem falha simulada (controles da demonstração). */
export const NoSimulation = () => SetMetadata(NO_SIMULATION, true);
