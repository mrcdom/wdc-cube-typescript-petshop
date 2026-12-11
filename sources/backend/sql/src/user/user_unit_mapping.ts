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
  static readonly QUERY: JsonQuery<UserUnit, EnUserUnit> = new JsonQueryBuilder<UserUnit, EnUserUnit>()
    .setAlias('uun')
    .setBeanFactory(() => new UserUnit())
    .setTableFactory((alias) => EN_USER_UNIT.as(alias))
    .setOrdering((t) => UserUnitMapping.orderingOf(t))
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (t) => t.POS,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'user',
        (b) => b.user,
        (b, v) => (b.user = v),
        UserRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().USER_ID)),
        (key) => key.addI64('id', (t) => t.USER_ID),
      );
      qb.addBeanField(
        'unit',
        (b) => b.unit,
        (b, v) => (b.unit = v),
        UnitRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().UNIT_ID), UnitRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.UNIT_ID),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(t: EnUserUnit): SortField[] {
    return [t.POS.asc()];
  }
}
