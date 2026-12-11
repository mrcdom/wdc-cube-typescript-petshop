/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a visit's timeline (child table `visit_events`, owned by the visit: no repository of its own; read
 * through the visit's projection, written by `VisitRepositoryImpl` in cascade). The note is translatable.
 */
import { VisitEvent } from 'petshop-backend-domain';
import { JsonQueryBuilder, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { SqlRepositoryBase, type TranslatedColumns } from '../base/sql_repository_base';
import { UserRepositoryImpl } from '../user/user_repository_impl';
import { EN_VISIT_EVENT, type EnVisitEvent } from './en_visit_event';
import { visitStatusOf } from './visit_status';
import { VisitRepositoryImpl } from './visit_repository_impl';

/** The note's columns. */
export const eventNoteOf = (t: EnVisitEvent): TranslatedColumns => [t.NOTE, t.NOTE_PT, t.NOTE_IT];

export class VisitEventMapping {
  static readonly QUERY: JsonQuery<VisitEvent, EnVisitEvent> = new JsonQueryBuilder<VisitEvent, EnVisitEvent>()
    .setAlias('ve')
    .setBeanFactory(() => new VisitEvent())
    .setTableFactory((alias) => EN_VISIT_EVENT.as(alias))
    .setOrdering((t) => VisitEventMapping.orderingOf(t))
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (t) => t.POS,
    )
    .addStr(
      'at',
      (b) => b.at,
      (b, v) => (b.at = v),
      (t) => SqlRepositoryBase.isoMinute(t.AT),
    )
    .addEnm(
      'status',
      (b) => b.status,
      (b, v) => (b.status = v),
      'scheduled',
      visitStatusOf,
      (t) => t.STATUS,
    )
    .addStr(
      'note',
      (b) => b.note,
      (b, v) => (b.note = v),
      (t) => SqlRepositoryBase.translated(eventNoteOf(t)),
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
        'user',
        (b) => b.user,
        (b, v) => (b.user = v),
        UserRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().USER_ID), UserRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.USER_ID),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(t: EnVisitEvent): SortField[] {
    return [t.POS.asc()];
  }
}
