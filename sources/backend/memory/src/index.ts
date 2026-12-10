/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Dados do pet shop em memória (wdc-framework-memory): o backend (tabelas, repositórios, diário) e a API pronta
 * sobre ele. O service worker está em `petshop-backend-worker`.
 */
export type { PetshopApi } from 'petshop-backend-resources';
export { createMemoryApi, loadSeed, MemoryBackend, type MemoryBackendOptions } from './backend';
export { changeId, MemoryJournal, type Change, type Journal, type JournalMeta, type StoredBlob } from './journal';
export { MemoryRepository, type RepositorySpec } from './repository';
export { buildQueries, createTables, type Queries, type Tables } from './tables';
