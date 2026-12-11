/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a user's units (child table `user_units`, owned by the user: no repository of its own; read through
 * the user's projection, written by `UserRepositoryImpl` in cascade).
 */
import { UserUnit } from 'petshop-backend-domain';
import { JsonQueryBuilder, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { EN_USER_UNIT, type EnUserUnit } from './en_user_unit';
import { UserRepositoryImpl } from './user_repository_impl';

export class UserUnitMapping {
  // prettier-ignore
  static readonly QUERY: JsonQuery<UserUnit, EnUserUnit> = new JsonQueryBuilder<UserUnit, EnUserUnit>()
    .setAlias('uun')
    .setBeanFactory(() => new UserUnit())
    .setTableFactory((alias) => EN_USER_UNIT.as(alias))
    .setOrdering((t) => UserUnitMapping.orderingOf(t))
    .addI32('position', (t) => t.POS)
    .lazy((qb) => qb
      .addBeanField('user', UserRepositoryImpl.QUERY, (cq) => cq.child.ID.eq(cq.parent.USER_ID), UserRepositoryImpl.applyConditions, (k) => k.addI64('id', (t) => t.USER_ID))
      .addBeanField('unit', UnitRepositoryImpl.QUERY, (cq) => cq.child.ID.eq(cq.parent.UNIT_ID), UnitRepositoryImpl.applyConditions, (k) => k.addI64('id', (t) => t.UNIT_ID)))
    .build();

  /** The list order. */
  static orderingOf(t: EnUserUnit): SortField[] {
    return [t.POS.asc()];
  }
}
