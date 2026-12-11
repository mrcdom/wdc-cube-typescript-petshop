/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Superfície pública da área `schedule` (subcaminho do pacote).
 */
export { ScheduleKeys, SCHEDULE_KINDS, SCHEDULE_VIEWS, type ScheduleKind, type ScheduleViewMode } from './schedule.key';
export { SchedulePresenter } from './schedule.presenter';
export { ScheduleColumnScope, ScheduleScope, VisitCardScope, type ScheduleOption, type StatusStep } from './schedule.scope';
export {
  queryVisits,
  type CustomerHit,
  type FreeSlot,
  type NewVisit,
  type PetHit,
  type ScheduleQuery,
  type ServiceCategory,
  type VisitRow,
} from './schedule-query';
export * from './schedule-time';
export * from './schedule-board';
export { laidOut } from './schedule-card';
export { boardOf, type BoardLayout, type ColumnLayout } from './schedule-layout';
export type { ScheduleLoaded, ScheduleReferences } from './schedule-data';
export * from './new/schedule-new-choices';
export { NewVisitCache, type NewVisitWants } from './new/schedule-new-cache';
export { NEW_VISIT_STEPS, ScheduleNewKeys } from './new/schedule-new.key';
export { ScheduleNewPresenter } from './new/schedule-new.presenter';
export { ScheduleNewScope, type CustomerChoice, type PetChoice, type ServiceChoice, type SlotChoice, type SlotGroup } from './new/schedule-new.scope';
export { ScheduleVisitKeys } from './visit/schedule-visit.key';
export { ScheduleVisitPresenter } from './visit/schedule-visit.presenter';
export { NOTES_MAX, ScheduleVisitScope, type TimelineItem } from './visit/schedule-visit.scope';
