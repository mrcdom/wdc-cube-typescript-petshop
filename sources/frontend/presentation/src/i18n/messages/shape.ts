/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

/** The shape of a catalog: the same keys as the base one, with text in each leaf. */
export type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };
