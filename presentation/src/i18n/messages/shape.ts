/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */

/** A forma de um catálogo: as mesmas chaves do base, com texto em cada folha. */
export type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };
