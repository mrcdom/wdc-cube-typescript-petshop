/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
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
export { NEW_VISIT_STEPS, ScheduleNewKeys } from './new/schedule-new.key';
export { ScheduleNewPresenter } from './new/schedule-new.presenter';
export { ScheduleNewScope, type CustomerChoice, type PetChoice, type ServiceChoice, type SlotChoice, type SlotGroup } from './new/schedule-new.scope';
export { ScheduleVisitKeys } from './visit/schedule-visit.key';
export { ScheduleVisitPresenter } from './visit/schedule-visit.presenter';
export { NOTES_MAX, ScheduleVisitScope, type TimelineItem } from './visit/schedule-visit.scope';
