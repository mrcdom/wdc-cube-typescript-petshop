/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os tipos comuns ao mapeamento dos critérios de cada coleção para as colunas da tabela em memória.
 */
import type { CollectionName, Collections } from 'petshop-backend-domain';
import type { MemoryQueryBuilder } from 'wdc-framework-memory';
import type { Tables } from '../tables';

export type Builder<N extends CollectionName> = MemoryQueryBuilder<Collections[N], Collections[N]>;
export type Row<N extends CollectionName> = Readonly<Collections[N]>;

/** Lê o texto traduzível de um campo no idioma da consulta. */
export type Localized = (field: string) => (row: object) => string;

/** O mapeamento dos critérios de uma coleção; `t(campo)` lê o texto traduzível no idioma da consulta. */
export type QueryMapping<N extends CollectionName> = (t: Localized, tables: Tables) => (b: Builder<N>) => Builder<N>;
