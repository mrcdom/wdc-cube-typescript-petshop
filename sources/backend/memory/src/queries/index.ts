/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria mapping of each collection served by the generic repository.
 *
 * TEMPORARY: the subjects not converted yet; the converted ones (units, species, breeds, customers, pets, vaccines,
 * medical notes, files, users, passwords, campaigns, services, visits, suppliers,
 * purchase orders, categories, products,
 * stock levels and movements) have their `XxxRepositoryImpl` and leave this list.
 */
import type { CollectionName } from 'petshop-backend-domain';
import { sales } from './sales';
import { cash_registers } from './cash_registers';
import type { QueryMapping } from './query-mapping';

/** The collections still served by the generic repository. */
export type BridgedName = Exclude<
  CollectionName,
  | 'units'
  | 'species'
  | 'breeds'
  | 'customers'
  | 'pets'
  | 'vaccines'
  | 'medical_notes'
  | 'files'
  | 'users'
  | 'passwords'
  | 'campaigns'
  | 'services'
  | 'visits'
  | 'suppliers'
  | 'purchase_orders'
  | 'categories'
  | 'products'
  | 'stock_levels'
  | 'stock_movements'
>;

/** The mapping of each collection served by the generic repository. */
export const MAPPINGS: { [N in BridgedName]: QueryMapping<N> } = {
  sales,
  cash_registers,
};
