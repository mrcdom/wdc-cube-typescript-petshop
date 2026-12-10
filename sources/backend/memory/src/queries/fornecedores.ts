/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `fornecedores` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const fornecedores: QueryMapping<'fornecedores'> = () => (b) =>
  b
    .addCriterion('supplierId', (r: Row<'fornecedores'>) => r.id)
    .addCriterion('name', (r: Row<'fornecedores'>) => r.name)
    .addCriterion('cnpj', (r: Row<'fornecedores'>) => r.cnpj);
