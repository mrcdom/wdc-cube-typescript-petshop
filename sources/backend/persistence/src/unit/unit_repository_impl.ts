/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The units over SQL.
 */
import { Unit, UnitCriteria, UnitRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-persistence-domain';
import {
  CriterionTranslator,
  deleteFrom,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  select,
  update,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
  type QueryContext,
} from 'wdc-persistence-sql';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { EN_UNIT, SQ_UNIT, type EnUnit } from './en_unit';

const changed = Repository.changed;

export class UnitRepositoryImpl extends SqlRepositoryBase<Unit, UnitCriteria, number> implements UnitRepository {
  // prettier-ignore
  static readonly QUERY: JsonQuery<Unit, EnUnit> = new JsonQueryBuilder<Unit, EnUnit>()
    .setAlias('u')
    .setBeanFactory(() => new Unit())
    .setTableFactory((alias) => EN_UNIT.as(alias))
    .setOrdering((t, criteria, ctx) => UnitRepositoryImpl.orderingOf(t, criteria, ctx))
    .addI64('id',          (t) => t.ID)
    .addStr('name',        (t) => t.NAME)
    .addStr('city',        (t) => t.CITY)
    .addStr('state',       (t) => t.STATE)
    .addF64('lat',         (t) => t.LAT)
    .addF64('long',        (t) => t.LONG)
    .addJson('hours',       (t) => t.HOURS)
    .addJson('holidays',    (t) => t.HOLIDAYS)
    .addI32('monthlyGoal', (t) => t.MONTHLY_GOAL)
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(t: EnUnit, _criteria: unknown, _ctx?: QueryContext): SortField[] {
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of units)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnUnit>): Condition {
    return cq.criteria instanceof UnitCriteria ? UnitRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnUnit, criteria: UnitCriteria | null | undefined, ctx: QueryContext): Condition {
    return new ApplyConditions(t, ctx).apply(criteria);
  }

  // :: UnitRepository

  newProjection(): Unit {
    return UnitRepository.newProjection();
  }

  fetchById(id: number, projection?: Unit | null): Promise<Unit | null> {
    return UnitRepository.fetchById(this, id, projection);
  }

  count(criteria: UnitCriteria): Promise<number> {
    return this.countWhere(UnitRepositoryImpl.QUERY, (t, ctx) => UnitRepositoryImpl.conditions(t, criteria, ctx), undefined, criteria?.projection);
  }

  fetch(criteria: UnitCriteria, offset = 0, limit = 0): Promise<Unit[]> {
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.fetchWhere(
      UnitRepositoryImpl.QUERY,
      projection,
      (t, ctx) => UnitRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => UnitRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
    );
  }

  async insert(unit: Unit): Promise<boolean> {
    unit.id ??= await nextval(this.executor, SQ_UNIT);
    const step = insertInto(EN_UNIT).set(EN_UNIT.ID, unit.id);
    if (unit.name != null) step.set(EN_UNIT.NAME, unit.name);
    if (unit.city != null) step.set(EN_UNIT.CITY, unit.city);
    if (unit.state != null) step.set(EN_UNIT.STATE, unit.state);
    if (unit.lat != null) step.set(EN_UNIT.LAT, SqlRepositoryBase.decimal(unit.lat));
    if (unit.long != null) step.set(EN_UNIT.LONG, SqlRepositoryBase.decimal(unit.long));
    step.set(EN_UNIT.HOURS, JSON.stringify(unit.hours ?? []));
    step.set(EN_UNIT.HOLIDAYS, JSON.stringify(unit.holidays ?? []));
    if (unit.monthlyGoal != null) step.set(EN_UNIT.MONTHLY_GOAL, unit.monthlyGoal);
    const inserted = (await this.execute(step)) > 0;
    // every product has a level per unit in the index
    if (inserted) await this.changed('units', [unit.id]);
    return inserted;
  }

  async update(newBean: Unit, oldBean?: Unit | null, projection?: Unit | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of Unit');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_UNIT).set(EN_UNIT.ID, id);
    let hasChanges = false;
    const renamed = changed(newBean, oldBean, projection, (u) => u.name);
    if (renamed) {
      step.set(EN_UNIT.NAME, newBean.name ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (u) => u.city)) {
      step.set(EN_UNIT.CITY, newBean.city ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (u) => u.state)) {
      step.set(EN_UNIT.STATE, newBean.state ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (u) => u.lat)) {
      step.set(EN_UNIT.LAT, SqlRepositoryBase.decimal(newBean.lat));
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (u) => u.long)) {
      step.set(EN_UNIT.LONG, SqlRepositoryBase.decimal(newBean.long));
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (u) => u.hours)) {
      step.set(EN_UNIT.HOURS, JSON.stringify(newBean.hours ?? []));
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (u) => u.holidays)) {
      step.set(EN_UNIT.HOLIDAYS, JSON.stringify(newBean.holidays ?? []));
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (u) => u.monthlyGoal)) {
      step.set(EN_UNIT.MONTHLY_GOAL, newBean.monthlyGoal ?? null);
      hasChanges = true;
    }
    if (!hasChanges) return false;
    const updated = (await this.execute(step.where(EN_UNIT.ID.eq(id)))) > 0;
    // the unit's customers hold its name
    if (updated && renamed) await this.changed('unitNames', [id]);
    return updated;
  }

  async delete(criteria: UnitCriteria): Promise<number> {
    if (criteria == null || !criteria.unitId().isSet()) throw new InvalidRequestException('delete of Unit without the key (unitId)');
    const where = () => UnitRepositoryImpl.conditions(EN_UNIT, criteria, this.queryContext());
    // every product has a level per unit in the index: the keys the search side follows, read before they go
    if (this.reporting)
      await this.changed(
        'units',
        (await select(EN_UNIT.ID).from(EN_UNIT).where(where()).fetch(this.executor)).map((row) => Number(row['id'])),
      );
    return this.execute(deleteFrom(EN_UNIT).where(where()));
  }
}

/** The units' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(
    readonly t: EnUnit,
    readonly ctx: QueryContext,
  ) {}

  apply(criteria: UnitCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(this.t.ID, criteria.unitId()),
      CriterionTranslator.anyOf(criteria.anyOf() as UnitCriteria[], (group) => this.apply(group)),
    ]);
  }
}
