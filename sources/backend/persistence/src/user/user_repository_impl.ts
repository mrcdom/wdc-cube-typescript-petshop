/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The users over SQL, with their units (child table `user_units`, in cascade).
 */
import { User, USER_PROFILES, UserCriteria, UserRepository, type UserUnit } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-persistence-domain';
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
  type ColumnSetter,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type QueryContext,
  type SortField,
} from 'wdc-persistence-sql';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { EN_USER, SQ_USER, type EnUser } from './en_user';
import { EN_USER_UNIT, type EnUserUnit } from './en_user_unit';
import { UserUnitMapping } from './user_unit_mapping';

const changed = Repository.changed;

/** The units as values (what `update` compares to decide whether to rewrite them). */
const unitIdsOf = (u: User) => u.units?.map((x) => x.unit?.id);

export class UserRepositoryImpl extends SqlRepositoryBase<User, UserCriteria, number> implements UserRepository {
  // prettier-ignore
  static readonly QUERY: JsonQuery<User, EnUser> = new JsonQueryBuilder<User, EnUser>()
    .setAlias('us')
    .setBeanFactory(() => new User())
    .setTableFactory((alias) => EN_USER.as(alias))
    .setOrdering((t, criteria, ctx) => UserRepositoryImpl.orderingOf(t, criteria, ctx))
    .setProjectionCheck((projection) => UserRepositoryImpl.checkProjection(projection))
    .addI64('id',       (t) => t.ID)
    .addStr('name',     (t) => t.NAME)
    .addStr('login',    (t) => t.LOGIN)
    .addEnm('profile',  USER_PROFILES, (t) => t.PROFILE)
    .addStr('initials', (t) => t.INITIALS)
    .addI32('hue',      (t) => t.HUE)
    .lazy((qb) => qb
      .addBeanListField('units', UserUnitMapping, (cq) => cq.child.USER_ID.eq(cq.parent.ID)))
    .build();

  /** What a query that starts from the users must not be asked for: a unit's user with the user's units again. */
  static checkProjection(projection: User): void {
    for (const unit of projection.units ?? []) {
      if ((unit?.user?.units?.length ?? 0) > 0) throw new InvalidRequestException("The units of a user do not bring the user's units again");
    }
  }

  /** No ordering provisioned: by key. */
  static orderingOf(t: EnUser, _criteria: unknown, _ctx?: QueryContext): SortField[] {
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of users: `MedicalNote.vet`, `FileRecord.user`)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnUser>): Condition {
    return cq.criteria instanceof UserCriteria ? UserRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnUser, criteria: UserCriteria | null | undefined, ctx: QueryContext): Condition {
    return new ApplyConditions(t, ctx).apply(criteria);
  }

  // :: UserRepository

  newProjection(): User {
    return UserRepository.newProjection();
  }

  fetchById(id: number, projection?: User | null): Promise<User | null> {
    return UserRepository.fetchById(this, id, projection);
  }

  count(criteria: UserCriteria): Promise<number> {
    return this.countWhere(UserRepositoryImpl.QUERY, (t, ctx) => UserRepositoryImpl.conditions(t, criteria, ctx), undefined, criteria?.projection);
  }

  fetch(criteria: UserCriteria, offset = 0, limit = 0): Promise<User[]> {
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.fetchWhere(
      UserRepositoryImpl.QUERY,
      projection,
      (t, ctx) => UserRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => UserRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
    );
  }

  async insert(user: User): Promise<boolean> {
    user.id ??= await nextval(this.executor, SQ_USER);
    const step = insertInto(EN_USER).set(EN_USER.ID, user.id);
    if (user.name != null) step.set(EN_USER.NAME, user.name);
    if (user.login != null) step.set(EN_USER.LOGIN, user.login);
    if (user.profile != null) step.set(EN_USER.PROFILE, user.profile);
    if (user.initials != null) step.set(EN_USER.INITIALS, user.initials);
    if (user.hue != null) step.set(EN_USER.HUE, user.hue);
    const inserted = (await this.execute(step)) > 0;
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
    const renamed = changed(newBean, oldBean, projection, (u) => u.name);
    if (renamed) {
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
    let updated = hasChanges && (await this.execute(step.where(EN_USER.ID.eq(id)))) > 0;
    // their sales hold the seller's name
    if (updated && renamed) await this.changed('userNames', [id]);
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
    const where = () => UserRepositoryImpl.conditions(EN_USER, criteria, this.queryContext());
    await this.deleteChildrenWhere(EN_USER_UNIT, (t) => t.USER_ID, select(EN_USER.ID).from(EN_USER).where(where()));
    // the changed password goes with the user: `passwords` references it `ON DELETE CASCADE`
    return this.execute(deleteFrom(EN_USER).where(where()));
  }
}

/** A unit's columns. */
function setUnit(step: ColumnSetter, t: EnUserUnit, unit: UserUnit): void {
  step.set(t.UNIT_ID, SqlRepositoryBase.requireKey(unit.unit?.id, 'unit of a User'));
}

/** The users' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(
    readonly t: EnUser,
    readonly ctx: QueryContext,
  ) {}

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
