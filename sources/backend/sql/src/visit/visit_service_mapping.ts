/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a visit's services (child table `visit_services`, owned by the visit: no repository of its own; read
 * through the visit's projection, written by `VisitRepositoryImpl` in cascade). A visit's lines filter by the
 * services' criteria through the line's relation: `service: ProjectionValues.filtered(projection, serviceCriteria)`.
 */
import { VisitService } from 'petshop-backend-domain';
import { JsonQueryBuilder, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { ServiceRepositoryImpl } from '../service/service_repository_impl';
import { EN_VISIT_SERVICE, type EnVisitService } from './en_visit_service';
import { VisitRepositoryImpl } from './visit_repository_impl';

export class VisitServiceMapping {
  // prettier-ignore
  static readonly QUERY: JsonQuery<VisitService, EnVisitService> = new JsonQueryBuilder<VisitService, EnVisitService>()
    .setAlias('vs')
    .setBeanFactory(() => new VisitService())
    .setTableFactory((alias) => EN_VISIT_SERVICE.as(alias))
    .setOrdering((t) => VisitServiceMapping.orderingOf(t))
    .addI32('position', (t) => t.POS)
    .lazy((qb) => qb
      .addBeanField('visit',   VisitRepositoryImpl.QUERY,   (cq) => cq.child.ID.eq(cq.parent.VISIT_ID),   VisitRepositoryImpl.applyConditions,   (k) => k.addI64('id', (t) => t.VISIT_ID))
      .addBeanField('service', ServiceRepositoryImpl.QUERY, (cq) => cq.child.ID.eq(cq.parent.SERVICE_ID), ServiceRepositoryImpl.applyConditions, (k) => k.addI64('id', (t) => t.SERVICE_ID)))
    .build();

  /** The list order. */
  static orderingOf(t: EnVisitService): SortField[] {
    return [t.POS.asc()];
  }
}
