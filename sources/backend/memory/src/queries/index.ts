/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria mapping of each collection served by the generic repository.
 *
 * TEMPORARY: the subjects not converted yet; the converted ones (units, species, breeds, customers, pets, vaccines,
 * medical notes, files, users, passwords, campaigns, services, visits, suppliers,
 * purchase orders) have their `XxxRepositoryImpl` and leave this list.
 */
import type { CollectionName } from 'petshop-backend-domain';
import { stock_levels } from './stock_levels';
import { stock_movements } from './stock_movements';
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
>;

/** The mapping of each collection served by the generic repository. */
export const MAPPINGS: { [N in BridgedName]: QueryMapping<N> } = {
  stock_levels,
  stock_movements,
  sales,
  cash_registers,
};
