/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria of the `customers` collection over the in-memory table.
 */
import { customerOrdering, situationCondition } from './customer-situation';
import type { QueryMapping, Row } from './query-mapping';

export const customers: QueryMapping<'customers'> = (_t, tables) => (b) =>
  b
    .addCriterion('customerId', (r: Row<'customers'>) => r.id)
    .addCriterion('unitId', (r: Row<'customers'>) => r.unitId)
    .addCriterion('cpf', (r: Row<'customers'>) => r.cpf)
    .addCriterion('name', (r: Row<'customers'>) => r.name)
    .addCriterion('email', (r: Row<'customers'>) => r.email)
    .addCriterion('referredBy', (r: Row<'customers'>) => r.referredBy)
    .addCriterion('createdAt', (r: Row<'customers'>) => r.createdAt)
    .addCriterion('balance', (r: Row<'customers'>) => r.balance)
    .addCriterion('marketing', (r: Row<'customers'>) => r.marketing)
    .addCriterionCondition('situation', situationCondition(tables))
    .setOrdering(customerOrdering(tables));
