/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a visit's services (child table `visit_services`, owned by the visit: no repository of its own; read
 * through the visit's projection, written by `VisitRepositoryImpl` in cascade). A visit's lines filter by the
 * services' criteria (`ServiceCriteria` on the collection): the line whose service matches.
 */
import { VisitService, type ChildRow } from 'petshop-backend-domain';
import { MemoryCriterionTranslator, MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryScope } from '../base/memory_scope';
import { ServiceRepositoryImpl } from '../service/service_repository_impl';
import { VisitRepositoryImpl } from './visit_repository_impl';

export class VisitServiceMapping {
  static readonly QUERY: MemoryQuery<VisitService, ChildRow> = new MemoryQueryBuilder<VisitService, ChildRow>()
    .setBeanFactory(() => new VisitService())
    .setTable(MemoryScope.source((db) => db.child('visit_services')))
    .setOrdering(() => VisitServiceMapping.orderingOf())
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (r) => r['pos'] as number,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'visit',
        (b) => b.visit,
        (b, v) => (b.visit = v),
        VisitRepositoryImpl.QUERY,
        { parent: (r) => r['visitId'], child: (r) => r.id },
        (key) => key.addI64('id', (r) => r['visitId'] as number),
      );
      qb.addBeanField(
        'service',
        (b) => b.service,
        (b, v) => (b.service = v),
        ServiceRepositoryImpl.QUERY,
        { parent: (r) => r['serviceId'], child: (r) => r.id },
        (key) => key.addI64('id', (r) => r['serviceId'] as number),
      );
    })
    .lazy((qb) => VisitServiceMapping.applyConditions(qb))
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }

  // :: Conditions (a visit's lines by the services' criteria: the line whose service matches)

  static applyConditions(qb: MemoryQueryBuilder<VisitService, ChildRow>): void {
    qb.addCriterion('serviceId', (r) => r['serviceId']).addCriterionCondition('category', (criterion) => {
      const onCategory = MemoryCriterionTranslator.translate((row: { category: unknown }) => row.category, criterion);
      if (!onCategory) return null;
      return (r) => {
        const service = MemoryScope.current().db.tables.services.get(r['serviceId'] as number);
        return service !== undefined && onCategory({ category: service.category });
      };
    });
  }
}
