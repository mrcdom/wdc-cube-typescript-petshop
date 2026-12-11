/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * As tabelas tipadas (wdc-framework-sql): uma por coleção de `petshop-backend-domain` (`schema.ts`), com uma coluna por campo
 * do registro guardado. O esquema em si (tipos, chaves, índices) está nas migrações (`migrations.ts`); aqui fica o
 * mapeamento campo ↔ coluna que os repositórios e a carga da semente usam, e o dos critérios (`XxxCriteria`) para as
 * colunas.
 *
 * - Nomes: a tabela é o nome da coleção (`customers`); a coluna é o campo em snake_case (`referredBy` → `referred_by`).
 * - Tipos (`ColumnType`): chaves numéricas `bigint`; inteiros (dinheiro em centavos, pesos em gramas) `integer`;
 *   datas `AAAA-MM-DD` em `date` e instantes `AAAA-MM-DDTHH:MM` em `timestamp(0)`, lidos de volta no mesmo texto
 *   (`to_char`); listas e objetos aninhados em `jsonb`.
 * - Textos traduzíveis (`TRANSLATABLE` do núcleo): a coluna do campo (inglês) e as dos idiomas (`name_pt`,
 *   `name_it`). Nos itens das listas em `jsonb` (`events[].note`), as traduções ficam dentro do JSON.
 */
import { COLLECTION_NAMES, type CollectionName } from 'petshop-backend-domain';
import { COLLECTIONS } from './collections';
import { mapping, type TableMapping } from './table/table-mapping';

export { SQL_TYPE, type ColumnSpec, type ColumnType } from './table/column-spec';
export { PetshopTable } from './table/petshop-table';
export type { TableMapping } from './table/table-mapping';

/** O mapeamento de todas as coleções. */
export const TABLES = Object.fromEntries(COLLECTION_NAMES.map((name) => [name, mapping(name, COLLECTIONS[name])])) as Record<CollectionName, TableMapping>;

/** Como os critérios de cada coleção chegam às colunas (ver `CollectionDef.criteria`). */
export const CRITERIA: Record<CollectionName, Readonly<Record<string, string>>> = Object.fromEntries(
  COLLECTION_NAMES.map((name) => [name, COLLECTIONS[name].criteria]),
) as Record<CollectionName, Readonly<Record<string, string>>>;

/** A ordem de carga e de esvaziamento (as referenciadas antes das que as referenciam). */
export const LOAD_ORDER: readonly CollectionName[] = [
  'units',
  'users',
  'passwords',
  'species',
  'breeds',
  'customers',
  'pets',
  'vaccines',
  'medical_notes',
  'services',
  'visits',
  'categories',
  'suppliers',
  'products',
  'stock_levels',
  'stock_movements',
  'purchase_orders',
  'cash_registers',
  'sales',
  'campaigns',
  'files',
];
