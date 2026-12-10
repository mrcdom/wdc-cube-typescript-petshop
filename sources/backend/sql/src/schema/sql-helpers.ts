/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Pedaços de SQL comuns às migrações.
 */

/** Texto comparado por código, como a memória. */
export const C = 'COLLATE "C"';

/** Sequência da chave numérica de uma tabela. */
export const seq = (table: string) => [`CREATE SEQUENCE ${table}_id_seq`];
export const ownSeq = (table: string) => `ALTER SEQUENCE ${table}_id_seq OWNED BY ${table}.id`;
export const idColumn = (table: string) => `id bigint NOT NULL DEFAULT nextval('${table}_id_seq') PRIMARY KEY`;
