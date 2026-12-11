/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The types shared by the mapping of each collection's criteria to the columns of the in-memory table.
 */
import type { CollectionName, Collections } from 'petshop-backend-domain';
import type { MemoryQueryBuilder } from 'wdc-framework-memory';
import type { Tables } from '../tables';

export type Builder<N extends CollectionName> = MemoryQueryBuilder<Collections[N], Collections[N]>;
export type Row<N extends CollectionName> = Readonly<Collections[N]>;

/** Reads a field's translatable text in the query's language. */
export type Localized = (field: string) => (row: object) => string;

/** A collection's criteria mapping; `t(field)` reads the translatable text in the query's language. */
export type QueryMapping<N extends CollectionName> = (t: Localized, tables: Tables) => (b: Builder<N>) => Builder<N>;
