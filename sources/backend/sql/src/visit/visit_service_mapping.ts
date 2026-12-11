/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a visit's services (child table `visit_services`, owned by the visit: no repository of its own; read
 * through the visit's projection, written by `VisitRepositoryImpl` in cascade). A visit's lines filter by the
 * services' criteria (`ServiceCriteria` on the collection): the line whose service matches.
 */
import { ServiceCriteria, VisitService } from 'petshop-backend-domain';
import {
  exists,
  JsonQueryBuilder,
  noCondition,
  selectOne,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
import { EN_SERVICE } from '../service/en_service';
import { ServiceRepositoryImpl } from '../service/service_repository_impl';
import { EN_VISIT_SERVICE, type EnVisitService } from './en_visit_service';
import { VisitRepositoryImpl } from './visit_repository_impl';

export class VisitServiceMapping {
  static readonly QUERY: JsonQuery<VisitService, EnVisitService> = new JsonQueryBuilder<VisitService, EnVisitService>()
    .setAlias('vs')
    .setBeanFactory(() => new VisitService())
    .setTableFactory((alias) => EN_VISIT_SERVICE.as(alias))
    .setOrdering((t) => VisitServiceMapping.orderingOf(t))
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (t) => t.POS,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'visit',
        (b) => b.visit,
        (b, v) => (b.visit = v),
        VisitRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().VISIT_ID)),
        (key) => key.addI64('id', (t) => t.VISIT_ID),
      );
      qb.addBeanField(
        'service',
        (b) => b.service,
        (b, v) => (b.service = v),
        ServiceRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().SERVICE_ID), ServiceRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.SERVICE_ID),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(t: EnVisitService): SortField[] {
    return [t.POS.asc()];
  }

  // :: Conditions (a visit's lines by the services' criteria)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnVisitService>): Condition {
    return cq.criteria instanceof ServiceCriteria ? VisitServiceMapping.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  /** The lines whose service matches the criteria. */
  static conditions(t: EnVisitService, criteria: ServiceCriteria): Condition {
    // the service is another table: an alias of its own, which no query context makes
    const s = EN_SERVICE.as('service_of_line');
    return exists(selectOne().from(s).where(s.ID.eq(t.SERVICE_ID), ServiceRepositoryImpl.conditions(s, criteria)));
  }
}
