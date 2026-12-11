/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Dados do pet shop em SQL (PostgreSQL, wdc-framework-sql): o esquema (migrações), as tabelas tipadas, os
 * repositórios do núcleo, a carga da semente e o backend sobre as transações do wdc-framework-persistence.
 */
export type { PetshopApi } from 'petshop-backend-resources';
export { createSqlApi, SqlBackend, type SqlBackendOptions } from './backend';
export { loadSeed } from './load-seed';
export { migrate, MIGRATIONS, SCHEMA_LOCK, type Migration } from './migrations';
export { SqlRepository } from './repository';
export { CRITERIA, LOAD_ORDER, PetshopTable, SQL_TYPE, TABLES, type ColumnSpec, type ColumnType, type TableMapping } from './tables';
