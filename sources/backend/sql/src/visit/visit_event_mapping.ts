/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a visit's timeline (child table `visit_events`, owned by the visit: no repository of its own; read
 * through the visit's projection, written by `VisitRepositoryImpl` in cascade). The note is translatable.
 */
import { VISIT_STATUS_VALUES, VisitEvent } from 'petshop-backend-domain';
import { JsonQueryBuilder, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { SqlRepositoryBase, type TranslatedColumns } from '../base/sql_repository_base';
import { UserRepositoryImpl } from '../user/user_repository_impl';
import { EN_VISIT_EVENT, type EnVisitEvent } from './en_visit_event';
import { visitStatusOf } from './visit_status';
import { VisitRepositoryImpl } from './visit_repository_impl';

/** The note's columns. */
export const eventNoteOf = (t: EnVisitEvent): TranslatedColumns => [t.NOTE, t.NOTE_PT, t.NOTE_IT];

export class VisitEventMapping {
  // prettier-ignore
  static readonly QUERY: JsonQuery<VisitEvent, EnVisitEvent> = new JsonQueryBuilder<VisitEvent, EnVisitEvent>()
    .setAlias('ve')
    .setBeanFactory(() => new VisitEvent())
    .setTableFactory((alias) => EN_VISIT_EVENT.as(alias))
    .setOrdering((t) => VisitEventMapping.orderingOf(t))
    .addI32('position', (t) => t.POS)
    .addStr('at',       (t) => SqlRepositoryBase.isoMinute(t.AT))
    .addEnm('status',   VISIT_STATUS_VALUES, (t) => t.STATUS)
    .addStr('note',     (t, ctx) => SqlRepositoryBase.translated(eventNoteOf(t), ctx))
    .lazy((qb) => qb
      .addBeanField('visit', VisitRepositoryImpl.QUERY, (cq) => cq.child.ID.eq(cq.parent.VISIT_ID), VisitRepositoryImpl.applyConditions, (k) => k.addI64('id', (t) => t.VISIT_ID))
      .addBeanField('user',  UserRepositoryImpl.QUERY,  (cq) => cq.child.ID.eq(cq.parent.USER_ID),  UserRepositoryImpl.applyConditions,  (k) => k.addI64('id', (t) => t.USER_ID)))
    .build();

  /** The list order. */
  static orderingOf(t: EnVisitEvent): SortField[] {
    return [t.POS.asc()];
  }
}
