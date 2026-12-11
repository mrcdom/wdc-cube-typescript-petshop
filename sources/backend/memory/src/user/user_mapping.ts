/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * TEMPORARY: subject not converted yet. The read mapping of the users, for the relations of the converted subjects
 * (`MedicalNote.vet`, `FileRecord.user`): the users' repository is still the generic one, and this mapping moves into
 * `UserRepositoryImpl` when the users subject converts (plan-repositories, phase 2).
 */
import { User } from 'petshop-backend-domain';
import { MemoryCriterionTranslator, MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryScope } from '../base/memory_scope';
import type { StoredRow } from '../tables';

type UserRow = StoredRow<'users'>;

export class UserMapping {
  static readonly QUERY: MemoryQuery<User, UserRow> = new MemoryQueryBuilder<User, UserRow>()
    .setBeanFactory(() => new User())
    .setTable(MemoryScope.source((db) => db.tables.users))
    .setOrdering(() => UserMapping.orderingOf())
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (r) => r.id,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (r) => r.name,
    )
    .addStr(
      'login',
      (b) => b.login,
      (b, v) => (b.login = v),
      (r) => r.login,
    )
    .addStr(
      'profile',
      (b) => b.profile,
      (b, v) => (b.profile = v as NonNullable<User['profile']>),
      (r) => r.profile,
    )
    .addStr(
      'initials',
      (b) => b.initials,
      (b, v) => (b.initials = v),
      (r) => r.initials,
    )
    .addI32(
      'hue',
      (b) => b.hue,
      (b, v) => (b.hue = v),
      (r) => r.hue,
    )
    .lazy((qb) => UserMapping.applyConditions(qb))
    .build();

  static orderingOf(): SortKey<UserRow>[] {
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions

  static applyConditions(qb: MemoryQueryBuilder<User, UserRow>): void {
    qb.addCriterion('userId', (r) => r.id)
      .addCriterion('login', (r) => r.login)
      .addCriterion('profile', (r) => r.profile)
      // the units are in the child table `user_units`
      .addCriterionCondition('unitId', (criterion) => {
        const onUnit = MemoryCriterionTranslator.translate((row: { unitId: unknown }) => row.unitId, criterion);
        if (!onUnit) return null;
        return (r) =>
          MemoryScope.current()
            .db.child('user_units')
            .filter((u) => u['userId'] === r.id)
            .some((u) => onUnit({ unitId: u['unitId'] }));
      });
  }
}
