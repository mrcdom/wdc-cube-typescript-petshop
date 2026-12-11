/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria of the `users` collection over the in-memory table.
 */
import { anyItem } from './any-item';
import type { QueryMapping, Row } from './query-mapping';

export const users: QueryMapping<'users'> = () => (b) =>
  b
    .addCriterion('userId', (r: Row<'users'>) => r.id)
    .addCriterion('login', (r: Row<'users'>) => r.login)
    .addCriterion('profile', (r: Row<'users'>) => r.profile)
    .addCriterionCondition(
      'unitId',
      anyItem((r: Row<'users'>) => r.unitIds),
    );
