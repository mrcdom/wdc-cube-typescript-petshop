/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `tutores` sobre a tabela em memória.
 */
import { customerOrdering, situationCondition } from './customer-situation';
import type { QueryMapping, Row } from './query-mapping';

export const tutores: QueryMapping<'tutores'> = (_t, tables) => (b) =>
  b
    .addCriterion('customerId', (r: Row<'tutores'>) => r.id)
    .addCriterion('unitId', (r: Row<'tutores'>) => r.unitId)
    .addCriterion('cpf', (r: Row<'tutores'>) => r.cpf)
    .addCriterion('name', (r: Row<'tutores'>) => r.name)
    .addCriterion('email', (r: Row<'tutores'>) => r.email)
    .addCriterion('referredBy', (r: Row<'tutores'>) => r.referredBy)
    .addCriterion('createdAt', (r: Row<'tutores'>) => r.createdAt)
    .addCriterion('balance', (r: Row<'tutores'>) => r.balance)
    .addCriterion('marketing', (r: Row<'tutores'>) => r.marketing)
    .addCriterionCondition('situation', situationCondition(tables))
    .setOrdering(customerOrdering(tables));
