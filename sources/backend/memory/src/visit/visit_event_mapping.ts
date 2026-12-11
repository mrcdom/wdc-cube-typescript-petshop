/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a visit's timeline (child table `visit_events`, owned by the visit: no repository of its own; read
 * through the visit's projection, written by `VisitRepositoryImpl` in cascade). The note is translatable.
 */
import type { VisitStatus } from 'petshop-shared-api';
import { VisitEvent, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
import { UserRepositoryImpl } from '../user/user_repository_impl';
import { VisitRepositoryImpl } from './visit_repository_impl';

export class VisitEventMapping {
  static readonly QUERY: MemoryQuery<VisitEvent, ChildRow> = new MemoryQueryBuilder<VisitEvent, ChildRow>()
    .setBeanFactory(() => new VisitEvent())
    .setTable(MemoryScope.source((db) => db.child('visit_events')))
    .setOrdering(() => VisitEventMapping.orderingOf())
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (r) => r['pos'] as number,
    )
    .addStr(
      'at',
      (b) => b.at,
      (b, v) => (b.at = v),
      (r) => r['at'] as string,
    )
    .addEnm(
      'status',
      (b) => b.status,
      (b, v) => (b.status = v),
      (r) => r['status'] as VisitStatus,
      'scheduled',
    )
    .addStr(
      'note',
      (b) => b.note,
      (b, v) => (b.note = v),
      (r) => MemoryRepositoryBase.translated(r, 'note'),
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
        'user',
        (b) => b.user,
        (b, v) => (b.user = v),
        UserRepositoryImpl.QUERY,
        { parent: (r) => r['userId'], child: (r) => r.id },
        (key) => key.addI64('id', (r) => r['userId'] as number),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
