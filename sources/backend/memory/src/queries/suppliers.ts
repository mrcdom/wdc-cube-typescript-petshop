/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `suppliers` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const suppliers: QueryMapping<'suppliers'> = () => (b) =>
  b
    .addCriterion('supplierId', (r: Row<'suppliers'>) => r.id)
    .addCriterion('name', (r: Row<'suppliers'>) => r.name)
    .addCriterion('cnpj', (r: Row<'suppliers'>) => r.cnpj);
