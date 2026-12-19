/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pet shop's API over SQL: the core's neutral server (`createApi`) over the SQL backend, the backend beside it.
 */
import { createApi, type PetshopApi, type ServerOptions } from 'petshop-backend-business';
import { PersistenceBackend } from './persistence_backend';
import type { PersistenceBackendOptions } from './persistence_backend_options';

/** The API over SQL (the core's neutral server + this backend). */
export function createPersistenceApi(options: PersistenceBackendOptions & ServerOptions): PetshopApi & { backend: PersistenceBackend } {
  const backend = new PersistenceBackend(options);
  return { ...createApi(backend, options), backend };
}
