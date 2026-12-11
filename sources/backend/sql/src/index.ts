/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Pet shop data in SQL (PostgreSQL, wdc-framework-sql): the schema (migrations), the typed tables, the core
 * repositories, the seed loading and the backend over the wdc-framework-persistence transactions.
 */
export type { PetshopApi } from 'petshop-backend-resources';
export { createSqlApi, SqlBackend, type SqlBackendOptions } from './backend';
export { loadSeed } from './load-seed';
export { migrate, MIGRATIONS, SCHEMA_LOCK, type Migration } from './migrations';
export { SqlRepository } from './repository';
export { CRITERIA, LOAD_ORDER, PetshopTable, SQL_TYPE, TABLE_NAMES, TABLES, type ColumnSpec, type ColumnType, type TableMapping } from './tables';
