/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The vaccines in memory: translatable name.
 */
import { Vaccine, VaccineCriteria, VaccineOrderBy, VaccineRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { PetRepositoryImpl } from '../pet/pet_repository_impl';
import type { StoredRow } from '../tables';

type VaccineRow = StoredRow<'vaccines'>;
const changed = Repository.changed;
const { translated } = MemoryRepositoryBase;

export class VaccineRepositoryImpl extends MemoryRepositoryBase<Vaccine, VaccineCriteria, number> implements VaccineRepository {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<Vaccine, VaccineRow> = new MemoryQueryBuilder<Vaccine, VaccineRow>()
    .setBeanFactory(() => new Vaccine())
    .setTable((ctx) => ctx.ambient.db.tables.vaccines)
    .setOrdering((criteria) => VaccineRepositoryImpl.orderingOf(criteria))
    .addI64('id',    (r) => r.id)
    .addStr('name',  (r, ctx) => translated(r, 'name', ctx))
    .addDate('date', (r) => r.date)
    .addStr('batch', (r) => r.batch)
    .addDate('next', (r) => r.next)
    .lazy((qb) => qb
      .addBeanField('pet', PetRepositoryImpl.QUERY, { parent: (r) => r.petId, child: (r) => r.id }, PetRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r.petId)))
    .lazy((qb) => VaccineRepositoryImpl.applyConditions(qb))
    .build();

  /** `MOST_RECENT_FIRST`: by date, most recent first; none: by key. Ties by key. */
  static orderingOf(criteria: unknown): SortKey<VaccineRow>[] {
    if (criteria instanceof VaccineCriteria && criteria.orderBy === VaccineOrderBy.MOST_RECENT_FIRST) {
      return [MemoryOrder.desc((r) => r.date), MemoryOrder.asc((r) => r.id)];
    }
    if (criteria instanceof VaccineCriteria && criteria.orderBy) throw new InvalidRequestException(`vaccines: unknown order: ${criteria.orderBy}`);
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions

  static applyConditions(qb: MemoryQueryBuilder<Vaccine, VaccineRow>): void {
    qb.addKeyCriterion('vaccineId', (r) => r.id)
      .addCriterion('petId', (r) => r.petId)
      .addCriterion('date', (r) => r.date)
      .addCriterion('next', (r) => r.next);
  }

  // :: VaccineRepository

  newProjection(): Vaccine {
    return VaccineRepository.newProjection();
  }

  fetchById(id: number, projection?: Vaccine | null): Promise<Vaccine | null> {
    return VaccineRepository.fetchById(this, id, projection);
  }

  async count(criteria: VaccineCriteria): Promise<number> {
    return VaccineRepositoryImpl.QUERY.count(criteria, { projection: criteria?.projection, ...this.options() });
  }

  async fetch(criteria: VaccineCriteria, offset = 0, limit = 0): Promise<Vaccine[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return VaccineRepositoryImpl.QUERY.fetch(criteria, projection, { offset, limit, ...this.options() });
  }

  async insert(vaccine: Vaccine): Promise<boolean> {
    const table = this.db.tables.vaccines;
    vaccine.id ??= table.nextId();
    const row: Record<string, unknown> = {
      id: vaccine.id,
      petId: vaccine.pet?.id ?? null,
      date: vaccine.date ?? null,
      batch: vaccine.batch ?? '',
      next: vaccine.next ?? null,
    };
    this.setTranslated(row, 'name', vaccine.name, true);
    table.insert(row as unknown as VaccineRow);
    return true;
  }

  async update(newBean: Vaccine, oldBean?: Vaccine | null, projection?: Vaccine | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of Vaccine');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const changes: Record<string, unknown> = {};
    if (changed(newBean, oldBean, projection, (v) => v.pet?.id)) changes['petId'] = newBean.pet?.id ?? null;
    if (changed(newBean, oldBean, projection, (v) => v.name)) this.setTranslated(changes, 'name', newBean.name, false);
    if (changed(newBean, oldBean, projection, (v) => v.date)) changes['date'] = newBean.date ?? null;
    if (changed(newBean, oldBean, projection, (v) => v.batch)) changes['batch'] = newBean.batch ?? '';
    if (changed(newBean, oldBean, projection, (v) => v.next)) changes['next'] = newBean.next ?? null;
    if (Object.keys(changes).length === 0) return false;
    return this.db.tables.vaccines.patch(id, changes as Partial<VaccineRow>);
  }

  async delete(criteria: VaccineCriteria): Promise<number> {
    if (!MemoryRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Vaccine without any criterion');
    const rows = VaccineRepositoryImpl.QUERY.rows(criteria, null, this.options());
    for (const row of rows) this.db.tables.vaccines.delete(row.id);
    return rows.length;
  }
}
