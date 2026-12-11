/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The services of the schedule in memory: translatable name, the price table as a JSON value.
 */
import { Service, ServiceCriteria, ServiceRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
import type { StoredRow } from '../tables';

type ServiceRow = StoredRow<'services'>;
const changed = Repository.changed;
const { translated } = MemoryRepositoryBase;

export class ServiceRepositoryImpl extends MemoryRepositoryBase<Service, ServiceCriteria, number> implements ServiceRepository {
  static readonly QUERY: MemoryQuery<Service, ServiceRow> = new MemoryQueryBuilder<Service, ServiceRow>()
    .setBeanFactory(() => new Service())
    .setTable(MemoryScope.source((db) => db.tables.services))
    .setOrdering((criteria) => ServiceRepositoryImpl.orderingOf(criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (r) => r.id,
    )
    .addStr(
      'category',
      (b) => b.category,
      (b, v) => (b.category = v),
      (r) => r.category,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (r) => translated(r, 'name'),
    )
    .addI32(
      'minutes',
      (b) => b.minutes,
      (b, v) => (b.minutes = v),
      (r) => r.minutes,
    )
    .addField(
      'prices',
      (b) => b.prices,
      (b, v) => (b.prices = v),
      (r) => r.prices,
      { S: 0, M: 0, L: 0, XL: 0 },
    )
    .addStr(
      'color',
      (b) => b.color,
      (b, v) => (b.color = v),
      (r) => r.color,
    )
    .lazy((qb) => ServiceRepositoryImpl.applyConditions(qb))
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(criteria: unknown): SortKey<ServiceRow>[] {
    if (criteria instanceof ServiceCriteria && criteria.orderBy) throw new InvalidRequestException(`services: unknown order: ${criteria.orderBy}`);
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions (the criteria's fields over the row; a collection of services filters with these too)

  static applyConditions(qb: MemoryQueryBuilder<Service, ServiceRow>): void {
    qb.addCriterion('serviceId', (r) => r.id).addCriterion('category', (r) => r.category);
  }

  // :: ServiceRepository

  newProjection(): Service {
    return ServiceRepository.newProjection();
  }

  fetchById(id: number, projection?: Service | null): Promise<Service | null> {
    return ServiceRepository.fetchById(this, id, projection);
  }

  async count(criteria: ServiceCriteria): Promise<number> {
    return this.inScope(() => ServiceRepositoryImpl.QUERY.count(criteria));
  }

  async fetch(criteria: ServiceCriteria, offset = 0, limit = 0): Promise<Service[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.inScope(() => ServiceRepositoryImpl.QUERY.fetch(criteria, projection, offset, limit));
  }

  async insert(service: Service): Promise<boolean> {
    const table = this.db.tables.services;
    service.id ??= table.nextId();
    const row: Record<string, unknown> = {
      id: service.id,
      category: service.category ?? null,
      minutes: service.minutes ?? null,
      prices: service.prices ? { ...service.prices } : null,
      color: service.color ?? null,
    };
    this.setTranslated(row, 'name', service.name ?? '', true);
    table.insert(row as unknown as ServiceRow);
    return true;
  }

  async update(newBean: Service, oldBean?: Service | null, projection?: Service | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of Service');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    if (!this.db.tables.services.has(id)) return false;
    const changes: Record<string, unknown> = {};
    if (changed(newBean, oldBean, projection, (s) => s.category)) changes['category'] = newBean.category ?? null;
    if (changed(newBean, oldBean, projection, (s) => s.name)) this.setTranslated(changes, 'name', newBean.name ?? '', false);
    if (changed(newBean, oldBean, projection, (s) => s.minutes)) changes['minutes'] = newBean.minutes ?? null;
    if (changed(newBean, oldBean, projection, (s) => s.prices)) changes['prices'] = newBean.prices ? { ...newBean.prices } : null;
    if (changed(newBean, oldBean, projection, (s) => s.color)) changes['color'] = newBean.color ?? null;
    return Object.keys(changes).length > 0 && this.db.tables.services.patch(id, changes as Partial<ServiceRow>);
  }

  async delete(criteria: ServiceCriteria): Promise<number> {
    if (!MemoryRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Service without any criterion');
    const ids = this.inScope(() => ServiceRepositoryImpl.QUERY.rows(criteria).map((r) => r.id));
    // a service some visit uses stays (the visit would lose its line)
    const used = new Set(ids);
    if (this.db.child('visit_services').filter((r) => used.has(r['serviceId'] as number)).length > 0) {
      throw new InvalidRequestException('delete of Service used by a visit');
    }
    for (const id of ids) this.db.tables.services.delete(id);
    return ids.length;
  }
}
