/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Pet shop data in memory (wdc-framework-memory): the backend (tables, repositories, journal) and the ready-made
 * API over it. The service worker lives in `petshop-backend-worker`.
 */
export type { PetshopApi } from 'petshop-backend-resources';
export { createMemoryApi, loadSeed, MemoryBackend, type MemoryBackendOptions } from './backend';
export { changeId, MemoryJournal, type Change, type Journal, type JournalMeta, type StoredBlob } from './journal';
export { MemoryRepository, type RepositorySpec } from './repository';
export { buildQueries, createTables, type Queries, type Tables } from './tables';
