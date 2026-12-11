/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The units in memory.
 */
import { Unit, UnitCriteria, UnitRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
import type { StoredRow } from '../tables';

type UnitRow = StoredRow<'units'>;
const changed = Repository.changed;

export class UnitRepositoryImpl extends MemoryRepositoryBase<Unit, UnitCriteria, number> implements UnitRepository {
  static readonly QUERY: MemoryQuery<Unit, UnitRow> = new MemoryQueryBuilder<Unit, UnitRow>()
    .setBeanFactory(() => new Unit())
    .setTable(MemoryScope.source((db) => db.tables.units))
    .setOrdering((criteria) => UnitRepositoryImpl.orderingOf(criteria))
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
      'city',
      (b) => b.city,
      (b, v) => (b.city = v),
      (r) => r.city,
    )
    .addStr(
      'state',
      (b) => b.state,
      (b, v) => (b.state = v),
      (r) => r.state,
    )
    .addF64(
      'lat',
      (b) => b.lat,
      (b, v) => (b.lat = v),
      (r) => r.lat,
    )
    .addF64(
      'long',
      (b) => b.long,
      (b, v) => (b.long = v),
      (r) => r.long,
    )
    .addField(
      'hours',
      (b) => b.hours,
      (b, v) => (b.hours = v),
      (r) => r.hours,
      [],
    )
    .addField(
      'holidays',
      (b) => b.holidays,
      (b, v) => (b.holidays = v),
      (r) => r.holidays,
      [],
    )
    .addI32(
      'monthlyGoal',
      (b) => b.monthlyGoal,
      (b, v) => (b.monthlyGoal = v),
      (r) => r.monthlyGoal,
    )
    .lazy((qb) => UnitRepositoryImpl.applyConditions(qb))
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(_criteria: unknown): SortKey<UnitRow>[] {
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions (the criteria's fields over the row; a collection of units filters with these too)

  static applyConditions(qb: MemoryQueryBuilder<Unit, UnitRow>): void {
    qb.addCriterion('unitId', (r) => r.id);
  }

  // :: UnitRepository

  newProjection(): Unit {
    return UnitRepository.newProjection();
  }

  fetchById(id: number, projection?: Unit | null): Promise<Unit | null> {
    return UnitRepository.fetchById(this, id, projection);
  }

  async count(criteria: UnitCriteria): Promise<number> {
    return this.inScope(() => UnitRepositoryImpl.QUERY.count(criteria));
  }

  async fetch(criteria: UnitCriteria, offset = 0, limit = 0): Promise<Unit[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.inScope(() => UnitRepositoryImpl.QUERY.fetch(criteria, projection, offset, limit));
  }

  async insert(unit: Unit): Promise<boolean> {
    const table = this.db.tables.units;
    unit.id ??= table.nextId();
    table.insert({
      id: unit.id,
      name: unit.name ?? null,
      city: unit.city ?? null,
      state: unit.state ?? null,
      lat: MemoryRepositoryBase.decimal(unit.lat),
      long: MemoryRepositoryBase.decimal(unit.long),
      hours: unit.hours ?? [],
      holidays: unit.holidays ?? [],
      monthlyGoal: unit.monthlyGoal ?? null,
    } as unknown as UnitRow);
    return true;
  }

  async update(newBean: Unit, oldBean?: Unit | null, projection?: Unit | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of Unit');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const changes: Record<string, unknown> = {};
    if (changed(newBean, oldBean, projection, (u) => u.name)) changes['name'] = newBean.name ?? null;
    if (changed(newBean, oldBean, projection, (u) => u.city)) changes['city'] = newBean.city ?? null;
    if (changed(newBean, oldBean, projection, (u) => u.state)) changes['state'] = newBean.state ?? null;
    if (changed(newBean, oldBean, projection, (u) => u.lat)) changes['lat'] = MemoryRepositoryBase.decimal(newBean.lat);
    if (changed(newBean, oldBean, projection, (u) => u.long)) changes['long'] = MemoryRepositoryBase.decimal(newBean.long);
    if (changed(newBean, oldBean, projection, (u) => u.hours)) changes['hours'] = newBean.hours ?? [];
    if (changed(newBean, oldBean, projection, (u) => u.holidays)) changes['holidays'] = newBean.holidays ?? [];
    if (changed(newBean, oldBean, projection, (u) => u.monthlyGoal)) changes['monthlyGoal'] = newBean.monthlyGoal ?? null;
    if (Object.keys(changes).length === 0) return false;
    return this.db.tables.units.patch(id, changes as Partial<UnitRow>);
  }

  async delete(criteria: UnitCriteria): Promise<number> {
    if (criteria == null || !criteria.unitId().isSet()) throw new InvalidRequestException('delete of Unit without the key (unitId)');
    const rows = this.inScope(() => UnitRepositoryImpl.QUERY.rows(criteria));
    for (const row of rows) this.db.tables.units.delete(row.id);
    return rows.length;
  }
}
