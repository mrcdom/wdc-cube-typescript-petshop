/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The users in memory, with their units (child table `user_units`, in cascade).
 */
import { User, UserCriteria, UserRepository, type ChildRow, type UserUnit } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryCriterionTranslator, MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { tableIndex } from '../base/table_index';
import type { StoredRow } from '../tables';
import { UserUnitMapping } from './user_unit_mapping';

type UserRow = StoredRow<'users'>;
const changed = Repository.changed;

/** The units as values (what `update` compares to decide whether to rewrite them). */
const unitIdsOf = (u: User) => u.units?.map((x) => x.unit?.id);
const unitRow = (unit: UserUnit) => ({ unitId: MemoryRepositoryBase.requireKey(unit.unit?.id, 'unit of a User') });

/** The user of a `user_units` row (the index of the `unitId` criterion). */
const userOfUnit = (r: ChildRow) => r['userId'];

export class UserRepositoryImpl extends MemoryRepositoryBase<User, UserCriteria, number> implements UserRepository {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<User, UserRow> = new MemoryQueryBuilder<User, UserRow>()
    .setBeanFactory(() => new User())
    .setTable((ctx) => ctx.ambient.db.tables.users)
    .setOrdering(() => UserRepositoryImpl.orderingOf())
    .setProjectionCheck((projection) => UserRepositoryImpl.checkProjection(projection))
    .addI64('id',       (r) => r.id)
    .addStr('name',     (r) => r.name)
    .addStr('login',    (r) => r.login)
    .addStr('profile',  (b) => b.profile, (b, v) => (b.profile = v as NonNullable<User['profile']>), (r) => r.profile)
    .addStr('initials', (r) => r.initials)
    .addI32('hue',      (r) => r.hue)
    .lazy((qb) => qb
      .addBeanListField('units', UserUnitMapping.QUERY, { parent: (r) => r.id, child: (r) => r['userId'] }))
    .lazy((qb) => UserRepositoryImpl.applyConditions(qb))
    .build();

  /** What a query that starts from the users must not be asked for (see the SQL repository). */
  static checkProjection(projection: User): void {
    for (const unit of projection.units ?? []) {
      if ((unit?.user?.units?.length ?? 0) > 0) throw new InvalidRequestException("The units of a user do not bring the user's units again");
    }
  }

  /** No ordering provisioned: by key. */
  static orderingOf(): SortKey<UserRow>[] {
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions (the criteria's fields over the row; a collection of users filters with these too)

  static applyConditions(qb: MemoryQueryBuilder<User, UserRow>): void {
    qb.addKeyCriterion('userId', (r) => r.id)
      .addCriterion('login', (r) => r.login)
      .addCriterion('profile', (r) => r.profile)
      // works at the unit: some row of the child table `user_units` matches
      .addCriterionCondition('unitId', (criterion, ctx) => {
        const onUnit = MemoryCriterionTranslator.translate((row: { unitId: unknown }) => row.unitId, criterion);
        if (!onUnit) return null;
        const unitsOf = tableIndex(ctx.ambient.db.child('user_units'), userOfUnit);
        return (r) => unitsOf.get(r.id).some((u) => onUnit({ unitId: u['unitId'] }));
      });
  }

  // :: UserRepository

  newProjection(): User {
    return UserRepository.newProjection();
  }

  fetchById(id: number, projection?: User | null): Promise<User | null> {
    return UserRepository.fetchById(this, id, projection);
  }

  async count(criteria: UserCriteria): Promise<number> {
    return UserRepositoryImpl.QUERY.count(criteria, { projection: criteria?.projection, ...this.options() });
  }

  async fetch(criteria: UserCriteria, offset = 0, limit = 0): Promise<User[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return UserRepositoryImpl.QUERY.fetch(criteria, projection, { offset, limit, ...this.options() });
  }

  async insert(user: User): Promise<boolean> {
    const table = this.db.tables.users;
    user.id ??= table.nextId();
    table.insert({
      id: user.id,
      name: user.name ?? '',
      login: user.login ?? '',
      profile: user.profile ?? 'receptionist',
      initials: user.initials ?? '',
      hue: user.hue ?? 0,
    });
    this.insertChildren(this.db.child('user_units'), 'userId', user.id, user.units, unitRow);
    return true;
  }

  async update(newBean: User, oldBean?: User | null, projection?: User | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of User');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    if (!this.db.tables.users.has(id)) return false;
    const changes: Partial<UserRow> = {};
    if (changed(newBean, oldBean, projection, (u) => u.name)) changes.name = newBean.name ?? '';
    if (changed(newBean, oldBean, projection, (u) => u.login)) changes.login = newBean.login ?? '';
    if (changed(newBean, oldBean, projection, (u) => u.profile)) changes.profile = newBean.profile!;
    if (changed(newBean, oldBean, projection, (u) => u.initials)) changes.initials = newBean.initials ?? '';
    if (changed(newBean, oldBean, projection, (u) => u.hue)) changes.hue = newBean.hue ?? 0;
    let updated = Object.keys(changes).length > 0 && this.db.tables.users.patch(id, changes);
    // the units: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, unitIdsOf)) {
      this.replaceChildren(this.db.child('user_units'), 'userId', id, newBean.units, unitRow);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: UserCriteria): Promise<number> {
    // users go by key: the other subjects keep their ids (visits, sales, notes, files), a mass delete is a mistake
    if (criteria == null || !criteria.userId().isSet()) throw new InvalidRequestException('delete of User without the key (userId)');
    const ids = UserRepositoryImpl.QUERY.rows(criteria, null, this.options()).map((r) => r.id);
    this.deleteChildren(this.db.child('user_units'), 'userId', ids);
    // the changed password goes with the user (SQL: `ON DELETE CASCADE`)
    for (const id of ids) {
      this.db.tables.passwords.delete(id);
      this.db.tables.users.delete(id);
    }
    return ids.length;
  }
}
