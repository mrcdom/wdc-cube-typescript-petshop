/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The units over SQL.
 */
import { Unit, UnitCriteria, UnitRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, RowCap } from 'wdc-framework-domain';
import {
  CriterionTranslator,
  deleteFrom,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  update,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { EN_UNIT, SQ_UNIT, type EnUnit } from './en_unit';

const changed = Repository.changed;
const { json, jsonText } = SqlRepositoryBase;

export class UnitRepositoryImpl extends SqlRepositoryBase<Unit, UnitCriteria, number> implements UnitRepository {
  static readonly QUERY: JsonQuery<Unit, EnUnit> = new JsonQueryBuilder<Unit, EnUnit>()
    .setAlias('u')
    .setBeanFactory(() => new Unit())
    .setTableFactory((alias) => EN_UNIT.as(alias))
    .setOrdering((t, criteria) => UnitRepositoryImpl.orderingOf(t, criteria))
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
      'city',
      (b) => b.city,
      (b, v) => (b.city = v),
      (t) => t.CITY,
    )
    .addStr(
      'state',
      (b) => b.state,
      (b, v) => (b.state = v),
      (t) => t.STATE,
    )
    .addF64(
      'lat',
      (b) => b.lat,
      (b, v) => (b.lat = v),
      (t) => t.LAT,
    )
    .addF64(
      'long',
      (b) => b.long,
      (b, v) => (b.long = v),
      (t) => t.LONG,
    )
    .addStr(
      'hours',
      (b) => (b.hours == null ? undefined : '[]'),
      (b, v) => (b.hours = json(v)),
      (t) => jsonText(t.HOURS),
    )
    .addStr(
      'holidays',
      (b) => (b.holidays == null ? undefined : '[]'),
      (b, v) => (b.holidays = json(v)),
      (t) => jsonText(t.HOLIDAYS),
    )
    .addI32(
      'monthlyGoal',
      (b) => b.monthlyGoal,
      (b, v) => (b.monthlyGoal = v),
      (t) => t.MONTHLY_GOAL,
    )
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(t: EnUnit, _criteria: unknown): SortField[] {
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of units)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnUnit>): Condition {
    return cq.criteria instanceof UnitCriteria ? UnitRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnUnit, criteria: UnitCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: UnitRepository

  newProjection(): Unit {
    return UnitRepository.newProjection();
  }

  fetchById(id: number, projection?: Unit | null): Promise<Unit | null> {
    return UnitRepository.fetchById(this, id, projection);
  }

  count(criteria: UnitCriteria): Promise<number> {
    return this.countWhere(EN_UNIT, (t) => UnitRepositoryImpl.conditions(t, criteria));
  }

  async fetch(criteria: UnitCriteria, offset = 0, limit = 0): Promise<Unit[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    const rows = await this.fetchBeans(UnitRepositoryImpl.QUERY, projection, (t, q) =>
      this.slice(
        t,
        q,
        (x) => x.ID,
        (x) => UnitRepositoryImpl.conditions(x, criteria),
        (x) => UnitRepositoryImpl.orderingOf(x, criteria),
        offset,
        queryLimit,
      ),
    );
    return RowCap.fetched(limit, rows);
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
    return (await this.execute(() => step)) > 0;
  }

  async update(newBean: Unit, oldBean?: Unit | null, projection?: Unit | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of Unit');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_UNIT).set(EN_UNIT.ID, id);
    let hasChanges = false;
    if (changed(newBean, oldBean, projection, (u) => u.name)) {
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
    return (await this.execute(() => step.where(EN_UNIT.ID.eq(id)))) > 0;
  }

  async delete(criteria: UnitCriteria): Promise<number> {
    if (criteria == null || !criteria.unitId().isSet()) throw new InvalidRequestException('delete of Unit without the key (unitId)');
    return this.execute(() => deleteFrom(EN_UNIT).where(UnitRepositoryImpl.conditions(EN_UNIT, criteria)));
  }
}

/** The units' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnUnit) {}

  apply(criteria: UnitCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(this.t.ID, criteria.unitId()),
      CriterionTranslator.anyOf(criteria.anyOf() as UnitCriteria[], (group) => this.apply(group)),
    ]);
  }
}
