/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria mapping of each collection served by the generic repository.
 *
 * TEMPORARY: the subjects not converted yet; the converted ones (units, species, breeds, customers, pets, vaccines,
 * medical notes, files) have their `XxxRepositoryImpl` and leave this list.
 */
import type { CollectionName } from 'petshop-backend-domain';
import { users } from './users';
import { passwords } from './passwords';
import { services } from './services';
import { visits } from './visits';
import { categories } from './categories';
import { suppliers } from './suppliers';
import { products } from './products';
import { stock_levels } from './stock_levels';
import { stock_movements } from './stock_movements';
import { purchase_orders } from './purchase_orders';
import { sales } from './sales';
import { cash_registers } from './cash_registers';
import { campaigns } from './campaigns';
import type { QueryMapping } from './query-mapping';

/** The collections still served by the generic repository. */
export type BridgedName = Exclude<CollectionName, 'units' | 'species' | 'breeds' | 'customers' | 'pets' | 'vaccines' | 'medical_notes' | 'files'>;

/** The mapping of each collection served by the generic repository. */
export const MAPPINGS: { [N in BridgedName]: QueryMapping<N> } = {
  users,
  passwords,
  services,
  visits,
  categories,
  suppliers,
  products,
  stock_levels,
  stock_movements,
  purchase_orders,
  sales,
  cash_registers,
  campaigns,
};
