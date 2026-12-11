/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): as tabelas na ordem de criação (as referenciadas antes) e, no fim, as sequências presas
 * às tabelas.
 */
import { ownSeq } from './sql-helpers';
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
import { cash_registers } from './cash_registers';
import { sales } from './sales';
import { campaigns } from './campaigns';
import { files } from './files';

/** Os comandos da migração 1. */
export const SCHEMA: string[] = [
  ...units,
  ...users,
  ...passwords,
  ...species,
  ...breeds,
  ...customers,
  ...pets,
  ...vaccines,
  ...medical_notes,
  ...services,
  ...visits,
  ...categories,
  ...suppliers,
  ...products,
  ...stock_levels,
  ...stock_movements,
  ...purchase_orders,
  ...cash_registers,
  ...sales,
  ...campaigns,
  ...files,

  ...[
    'units',
    'users',
    'passwords',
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
    'stock_movements',
    'purchase_orders',
    'cash_registers',
    'sales',
    'campaigns',
    'files',
  ].map(ownSeq),
];
