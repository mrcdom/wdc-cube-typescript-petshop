/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a visit's services (child table `visit_services`, owned by the visit: no repository of its own; read
 * through the visit's projection, written by `VisitRepositoryImpl` in cascade). A visit's lines filter by the
 * services' criteria through the line's relation: `service: ProjectionValues.filtered(projection, serviceCriteria)`.
 */
import { VisitService, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { ServiceRepositoryImpl } from '../service/service_repository_impl';
import { VisitRepositoryImpl } from './visit_repository_impl';

export class VisitServiceMapping {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<VisitService, ChildRow> = new MemoryQueryBuilder<VisitService, ChildRow>()
    .setBeanFactory(() => new VisitService())
    .setTable((ctx) => ctx.ambient.db.child('visit_services'))
    .setOrdering(() => VisitServiceMapping.orderingOf())
    .addI32('position', (r) => r['pos'] as number)
    .lazy((qb) => qb
      .addBeanField('visit',   VisitRepositoryImpl.QUERY,   { parent: (r) => r['visitId'], child: (r) => r.id },   VisitRepositoryImpl.QUERY.applyConditions,   (k) => k.addI64('id', (r) => r['visitId'] as number))
      .addBeanField('service', ServiceRepositoryImpl.QUERY, { parent: (r) => r['serviceId'], child: (r) => r.id }, ServiceRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r['serviceId'] as number)))
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
