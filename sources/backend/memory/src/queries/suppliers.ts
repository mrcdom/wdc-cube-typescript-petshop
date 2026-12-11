/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria of the `suppliers` collection over the in-memory table.
 */
import type { QueryMapping, Row } from './query-mapping';

export const suppliers: QueryMapping<'suppliers'> = () => (b) =>
  b
    .addCriterion('supplierId', (r: Row<'suppliers'>) => r.id)
    .addCriterion('name', (r: Row<'suppliers'>) => r.name)
    .addCriterion('cnpj', (r: Row<'suppliers'>) => r.cnpj);
