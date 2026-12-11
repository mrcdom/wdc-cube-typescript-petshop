/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento dos critérios de cada coleção.
 */
import type { CollectionName } from 'petshop-backend-domain';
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
import type { QueryMapping } from './query-mapping';

/** O mapeamento de cada coleção. */
export const MAPPINGS: { [N in CollectionName]: QueryMapping<N> } = {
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
