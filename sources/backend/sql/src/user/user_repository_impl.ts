/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The users over SQL, with their units (child table `user_units`, in cascade).
 */
import { User, UserCriteria, UserRepository, type UserUnit } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, RowCap } from 'wdc-framework-domain';
import {
  CriterionTranslator,
  deleteFrom,
  exists,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  select,
  selectOne,
  update,
  type Condition,
  type Insert,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { EN_USER, SQ_USER, type EnUser } from './en_user';
import { EN_USER_UNIT, type EnUserUnit } from './en_user_unit';
import { UserUnitMapping } from './user_unit_mapping';

const changed = Repository.changed;

/** The units as values (what `update` compares to decide whether to rewrite them). */
const unitIdsOf = (u: User) => u.units?.map((x) => x.unit?.id);

export class UserRepositoryImpl extends SqlRepositoryBase<User, UserCriteria, number> implements UserRepository {
  static readonly QUERY: JsonQuery<User, EnUser> = new JsonQueryBuilder<User, EnUser>()
    .setAlias('us')
    .setBeanFactory(() => new User())
    .setTableFactory((alias) => EN_USER.as(alias))
    .setOrdering((t, criteria) => UserRepositoryImpl.orderingOf(t, criteria))
    .setProjectionCheck((projection) => UserRepositoryImpl.checkProjection(projection))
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
    .lazy((qb) => {
      qb.addBeanListField(
        'units',
        (b) => b.units,
        (b, v) => (b.units = v),
        UserUnitMapping.QUERY,
        (cq) => cq.where(cq.getChildTable().USER_ID.eq(cq.getSuperTable().ID)),
      );
    })
    .build();

  /** What a query that starts from the users must not be asked for: a unit's user with the user's units again. */
  static checkProjection(projection: User): void {
    for (const unit of projection.units ?? []) {
      if ((unit?.user?.units?.length ?? 0) > 0) throw new InvalidRequestException("The units of a user do not bring the user's units again");
    }
  }

  /** No ordering provisioned: by key. */
  static orderingOf(t: EnUser, _criteria: unknown): SortField[] {
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of users: `MedicalNote.vet`, `FileRecord.user`)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnUser>): Condition {
    return cq.criteria instanceof UserCriteria ? UserRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnUser, criteria: UserCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: UserRepository

  newProjection(): User {
    return UserRepository.newProjection();
  }

  fetchById(id: number, projection?: User | null): Promise<User | null> {
    return UserRepository.fetchById(this, id, projection);
  }

  count(criteria: UserCriteria): Promise<number> {
    return this.countWhere(EN_USER, (t) => UserRepositoryImpl.conditions(t, criteria));
  }

  async fetch(criteria: UserCriteria, offset = 0, limit = 0): Promise<User[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    const rows = await this.fetchBeans(UserRepositoryImpl.QUERY, projection, (t, q) =>
      this.slice(
        t,
        q,
        (x) => x.ID,
        (x) => UserRepositoryImpl.conditions(x, criteria),
        (x) => UserRepositoryImpl.orderingOf(x, criteria),
        offset,
        queryLimit,
      ),
    );
    return RowCap.fetched(limit, rows);
  }

  async insert(user: User): Promise<boolean> {
    user.id ??= await nextval(this.executor, SQ_USER);
    const step = insertInto(EN_USER).set(EN_USER.ID, user.id);
    if (user.name != null) step.set(EN_USER.NAME, user.name);
    if (user.login != null) step.set(EN_USER.LOGIN, user.login);
    if (user.profile != null) step.set(EN_USER.PROFILE, user.profile);
    if (user.initials != null) step.set(EN_USER.INITIALS, user.initials);
    if (user.hue != null) step.set(EN_USER.HUE, user.hue);
    const inserted = (await this.execute(() => step)) > 0;
    if (inserted) await this.insertChildren(EN_USER_UNIT, (t) => t.USER_ID, user.id, user.units, setUnit);
    return inserted;
  }

  async update(newBean: User, oldBean?: User | null, projection?: User | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of User');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_USER).set(EN_USER.ID, id);
    let hasChanges = false;
    if (changed(newBean, oldBean, projection, (u) => u.name)) {
      step.set(EN_USER.NAME, newBean.name ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (u) => u.login)) {
      step.set(EN_USER.LOGIN, newBean.login ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (u) => u.profile)) {
      step.set(EN_USER.PROFILE, newBean.profile ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (u) => u.initials)) {
      step.set(EN_USER.INITIALS, newBean.initials ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (u) => u.hue)) {
      step.set(EN_USER.HUE, newBean.hue ?? null);
      hasChanges = true;
    }
    let updated = hasChanges && (await this.execute(() => step.where(EN_USER.ID.eq(id)))) > 0;
    // the units: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, unitIdsOf)) {
      await this.replaceChildren(EN_USER_UNIT, (t) => t.USER_ID, id, newBean.units, setUnit);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: UserCriteria): Promise<number> {
    // users go by key: the other subjects keep their ids (visits, sales, notes, files), a mass delete is a mistake
    if (criteria == null || !criteria.userId().isSet()) throw new InvalidRequestException('delete of User without the key (userId)');
    const where = () => UserRepositoryImpl.conditions(EN_USER, criteria);
    await this.deleteChildrenWhere(
      EN_USER_UNIT,
      (t) => t.USER_ID,
      () => select(EN_USER.ID).from(EN_USER).where(where()),
    );
    // the changed password goes with the user: `passwords` references it `ON DELETE CASCADE`
    return this.execute(() => deleteFrom(EN_USER).where(where()));
  }
}

/** A unit's columns. */
function setUnit(step: Insert, t: EnUserUnit, unit: UserUnit): void {
  step.set(t.UNIT_ID, SqlRepositoryBase.requireKey(unit.unit?.id, 'unit of a User'));
}

/** The users' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnUser) {}

  apply(criteria: UserCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const t = this.t;
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.userId()),
      CriterionTranslator.translate(t.LOGIN, criteria.login()),
      CriterionTranslator.translate(t.PROFILE, criteria.profile()),
      this.ofUnit(criteria),
      CriterionTranslator.anyOf(criteria.anyOf() as UserCriteria[], (group) => this.apply(group)),
    ]);
  }

  /** Works at the unit: some row of the child table `user_units` matches (an alias of its own, which no query context makes). */
  private ofUnit(criteria: UserCriteria): Condition | null {
    if (!criteria.unitId().isSet()) return null;
    const uu = EN_USER_UNIT.as(`${this.t.qualifier}_uu`);
    const onUnit = CriterionTranslator.translate(uu.UNIT_ID, criteria.unitId());
    return onUnit === null ? null : exists(selectOne().from(uu).where(uu.USER_ID.eq(this.t.ID), onUnit));
  }
}
