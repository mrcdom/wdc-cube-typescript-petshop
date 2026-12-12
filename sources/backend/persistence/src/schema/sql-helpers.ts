/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * SQL snippets shared by the migrations.
 */

/** Text compared by code point (as JavaScript does). */
export const C = 'COLLATE "C"';

/** Sequence of a table's numeric key. */
export const seq = (table: string) => [`CREATE SEQUENCE ${table}_id_seq`];
export const ownSeq = (table: string) => `ALTER SEQUENCE ${table}_id_seq OWNED BY ${table}.id`;
export const idColumn = (table: string) => `id bigint NOT NULL DEFAULT nextval('${table}_id_seq') PRIMARY KEY`;
