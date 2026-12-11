/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The declared mapping of each collection.
 */
import type { CollectionName } from 'petshop-backend-domain';
import type { CollectionDef } from './collection-def';
import { units } from './units';
import { users } from './users';
import { passwords } from './passwords';
import { species } from './species';
import { breeds } from './breeds';
import { customers } from './customers';
import { pets } from './pets';
import { vaccines } from './vaccines';
import { medical_notes } from './medical_notes';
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
import { files } from './files';

export type { CollectionDef } from './collection-def';

/** The collections, by name. */
export const COLLECTIONS: Record<CollectionName, CollectionDef> = {
  units,
  users,
  passwords,
  species,
  breeds,
  customers,
  pets,
  vaccines,
  medical_notes,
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
  files,
};
