/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * TEMPORARY: subject not converted yet. The read mapping of the users, for the relations of the converted subjects
 * (`MedicalNote.vet`, `FileRecord.user`): the users' repository is still the generic one, and this mapping moves into
 * `UserRepositoryImpl` when the users subject converts (plan-repositories, phase 2).
 */
import { User, UserCriteria } from 'petshop-backend-domain';
import {
  CriterionTranslator,
  exists,
  JsonQueryBuilder,
  noCondition,
  selectOne,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
import { EN_USER, type EnUser } from './en_user';
import { EN_USER_UNIT } from './en_user_unit';

export class UserMapping {
  static readonly QUERY: JsonQuery<User, EnUser> = new JsonQueryBuilder<User, EnUser>()
    .setAlias('us')
    .setBeanFactory(() => new User())
    .setTableFactory((alias) => EN_USER.as(alias))
    .setOrdering((t, criteria) => UserMapping.orderingOf(t, criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (t) => t.NAME,
    )
    .addStr(
      'login',
      (b) => b.login,
      (b, v) => (b.login = v),
      (t) => t.LOGIN,
    )
    .addStr(
      'profile',
      (b) => b.profile,
      (b, v) => (b.profile = v as NonNullable<User['profile']>),
      (t) => t.PROFILE,
    )
    .addStr(
      'initials',
      (b) => b.initials,
      (b, v) => (b.initials = v),
      (t) => t.INITIALS,
    )
    .addI32(
      'hue',
      (b) => b.hue,
      (b, v) => (b.hue = v),
      (t) => t.HUE,
    )
    .build();

  static orderingOf(t: EnUser, _criteria: unknown): SortField[] {
    return [t.ID.asc()];
  }

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnUser>): Condition {
    return cq.criteria instanceof UserCriteria ? UserMapping.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnUser, criteria: UserCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    let ofUnit: Condition | null = null;
    if (criteria.unitId().isSet()) {
      // the units are in the child table: an alias of its own, which no query context makes
      const uu = EN_USER_UNIT.as('user_unit_of_user');
      const onUnit = CriterionTranslator.translate(uu.UNIT_ID, criteria.unitId());
      if (onUnit !== null) ofUnit = exists(selectOne().from(uu).where(uu.USER_ID.eq(t.ID), onUnit));
    }
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.userId()),
      CriterionTranslator.translate(t.LOGIN, criteria.login()),
      CriterionTranslator.translate(t.PROFILE, criteria.profile()),
      ofUnit,
      CriterionTranslator.anyOf(criteria.anyOf() as UserCriteria[], (group) => UserMapping.conditions(t, group)),
    ]);
  }
}
