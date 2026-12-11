/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a user's units (child table `user_units`, owned by the user: no repository of its own; read through
 * the user's projection, written by `UserRepositoryImpl` in cascade).
 */
import { UserUnit, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { UserRepositoryImpl } from './user_repository_impl';

export class UserUnitMapping {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<UserUnit, ChildRow> = new MemoryQueryBuilder<UserUnit, ChildRow>()
    .setBeanFactory(() => new UserUnit())
    .setTable((ctx) => ctx.ambient.db.child('user_units'))
    .setOrdering(() => UserUnitMapping.orderingOf())
    .addI32('position', (r) => r['pos'] as number)
    .lazy((qb) => qb
      .addBeanField('user', UserRepositoryImpl.QUERY, { parent: (r) => r['userId'], child: (r) => r.id }, UserRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r['userId'] as number))
      .addBeanField('unit', UnitRepositoryImpl.QUERY, { parent: (r) => r['unitId'], child: (r) => r.id }, UnitRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r['unitId'] as number)))
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
