/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Injection tokens and route metadata.
 */
import { SetMetadata } from '@nestjs/common';
import type { Profile } from 'petshop-shared-api';
import type { PetshopBackend } from 'petshop-backend-domain';
import type { Server, ServerOptions } from 'petshop-backend-business';

/** The data backend (`PersistenceBackend`). */
export const BACKEND = Symbol('PetshopBackend');
/** The neutral core server: clock, slow tasks, what the `ServerSession` carries to the implementations. */
export const CORE_SERVER = Symbol('CoreServer');
/** Server options (clock, simulated latency wait). */
export const SERVER_OPTIONS = Symbol('ServerOptions');

/** What the module receives from whoever builds it (`main.ts`, tests). */
export interface PetshopNestOptions {
  backend: PetshopBackend;
  server: Server;
  options?: ServerOptions;
}

/** Metadata: public route (no session). */
export const PUBLIC = 'petshop:public';
/** Metadata: profiles with access. */
export const PROFILES = 'petshop:profiles';
/** Metadata: no simulated latency or failure. */
export const NO_SIMULATION = 'petshop:no-simulation';

/** Public route (the default is to require a session). */
export const Public = () => SetMetadata(PUBLIC, true);
/** Profiles with access (the default is all). */
export const Profiles = (...profiles: readonly Profile[]) => SetMetadata(PROFILES, profiles);
/** Route without simulated latency or failure (demo controls). */
export const NoSimulation = () => SetMetadata(NO_SIMULATION, true);
