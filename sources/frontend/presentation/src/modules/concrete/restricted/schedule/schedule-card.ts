/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Schedule visit card: the order and the lanes of a column's cards and the filling of
 * a card from the row. Receives the card explicitly (new or reused, rule 16) and
 * rewrites ALL the data fields; binding the actions is left to the presenter.
 */
import type { VisitRow } from './schedule-query';
import type { VisitCardScope } from './schedule.scope';
import { assignLanes, minutesOf, NEXT_STATUS, STATUS_ACTION_LABELS } from './schedule-time';
import { endMinuteOf } from './schedule-board';

/** The column's visits by start, each with its lane. */
export function laidOut(visits: readonly VisitRow[]): { visit: VisitRow; lane: number; lanes: number }[] {
  const sorted = [...visits].sort((a, b) => a.start.localeCompare(b.start));
  const lanes = assignLanes(sorted.map((v) => ({ start: minutesOf(v.start), end: endMinuteOf(v) })));
  return sorted.map((visit, i) => ({ visit, lane: lanes[i]!.lane, lanes: lanes[i]!.lanes }));
}

/** Rewrites the card with the row, the lane, the photo and whether it can be moved. */
export function writeCard(card: VisitCardScope, visit: VisitRow, lane: number, lanes: number, photoUrl: string, movable: boolean): void {
  card.identity = visit.id;
  card.id = visit.id;
  card.petName = visit.petName;
  card.customerName = visit.customerName;
  card.professionalName = visit.professionalName;
  card.serviceNames = visit.serviceNames;
  card.start = visit.start;
  card.end = visit.end;
  card.startMinute = minutesOf(visit.start);
  card.endMinute = endMinuteOf(visit);
  card.lane = lane;
  card.lanes = lanes;
  card.status = visit.status;
  card.color = visit.color;
  card.price = visit.price;
  card.notes = visit.notes;
  card.photoUrl = photoUrl;
  card.movable = movable;
  card.steps = NEXT_STATUS[visit.status].map((status) => ({ status, label: STATUS_ACTION_LABELS[status] }));
}
