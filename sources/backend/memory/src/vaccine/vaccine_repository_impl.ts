/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The vaccines in memory: translatable name.
 */
import { Vaccine, VaccineCriteria, VaccineOrderBy, VaccineRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
import { PetRepositoryImpl } from '../pet/pet_repository_impl';
import type { StoredRow } from '../tables';

type VaccineRow = StoredRow<'vaccines'>;
const changed = Repository.changed;
const { translated } = MemoryRepositoryBase;

export class VaccineRepositoryImpl extends MemoryRepositoryBase<Vaccine, VaccineCriteria, number> implements VaccineRepository {
  static readonly QUERY: MemoryQuery<Vaccine, VaccineRow> = new MemoryQueryBuilder<Vaccine, VaccineRow>()
    .setBeanFactory(() => new Vaccine())
    .setTable(MemoryScope.source((db) => db.tables.vaccines))
    .setOrdering((criteria) => VaccineRepositoryImpl.orderingOf(criteria))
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
      (r) => translated(r, 'name'),
    )
    .addDate(
      'date',
      (b) => b.date,
      (b, v) => (b.date = v),
      (r) => r.date,
    )
    .addStr(
      'batch',
      (b) => b.batch,
      (b, v) => (b.batch = v),
      (r) => r.batch,
    )
    .addDate(
      'next',
      (b) => b.next,
      (b, v) => (b.next = v),
      (r) => r.next,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'pet',
        (b) => b.pet,
        (b, v) => (b.pet = v),
        PetRepositoryImpl.QUERY,
        { parent: (r) => r.petId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.petId),
      );
    })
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
    qb.addCriterion('vaccineId', (r) => r.id)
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
    return this.inScope(() => VaccineRepositoryImpl.QUERY.count(criteria));
  }

  async fetch(criteria: VaccineCriteria, offset = 0, limit = 0): Promise<Vaccine[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.inScope(() => VaccineRepositoryImpl.QUERY.fetch(criteria, projection, offset, limit));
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
    const rows = this.inScope(() => VaccineRepositoryImpl.QUERY.rows(criteria));
    for (const row of rows) this.db.tables.vaccines.delete(row.id);
    return rows.length;
  }
}
