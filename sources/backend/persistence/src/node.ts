/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `petshop-backend-persistence/node`: the SQL backend's database over a Node connection pool (`wdc-persistence-node`).
 * Apart from the main entry, so the browser builds (PGlite) never reach Node's modules.
 */
export { nodeDatabase } from './database/node_database';
