/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a visit's timeline (child table `visit_events`, owned by the visit: no repository of its own; read
 * through the visit's projection, written by `VisitRepositoryImpl` in cascade). The note is translatable.
 */
import type { VisitStatus } from 'petshop-shared-api';
import { VISIT_STATUS_VALUES, VisitEvent, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { UserRepositoryImpl } from '../user/user_repository_impl';
import { VisitRepositoryImpl } from './visit_repository_impl';

export class VisitEventMapping {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<VisitEvent, ChildRow> = new MemoryQueryBuilder<VisitEvent, ChildRow>()
    .setBeanFactory(() => new VisitEvent())
    .setTable((ctx) => ctx.ambient.db.child('visit_events'))
    .setOrdering(() => VisitEventMapping.orderingOf())
    .addI32('position', (r) => r['pos'] as number)
    .addStr('at',       (r) => r['at'] as string)
    .addEnm('status',   VISIT_STATUS_VALUES, (r) => r['status'] as VisitStatus)
    .addStr('note',     (r, ctx) => MemoryRepositoryBase.translated(r, 'note', ctx))
    .lazy((qb) => qb
      .addBeanField('visit', VisitRepositoryImpl.QUERY, { parent: (r) => r['visitId'], child: (r) => r.id }, VisitRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r['visitId'] as number))
      .addBeanField('user',  UserRepositoryImpl.QUERY,  { parent: (r) => r['userId'], child: (r) => r.id },  UserRepositoryImpl.QUERY.applyConditions,  (k) => k.addI64('id', (r) => r['userId'] as number)))
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
