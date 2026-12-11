/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Writes the assembled grid (`boardOf`) to the schedule's scope, reconciling columns and cards by identity
 * (rule 16). Receives the scope EXPLICITLY from the presenter, which decides when to write (on a delivery
 * or in an action, rule 19); the new objects and their actions come from the presenter through the hooks (`this.action`).
 */
import type { ScheduleReferences } from './schedule-data';
import type { VisitRow } from './schedule-query';
import type { ScheduleColumnScope, ScheduleScope, VisitCardScope } from './schedule.scope';
import { isMovable } from './schedule-time';
import { kindOptionsOf, optionsSignatureOf, professionalOptionsOf } from './schedule-board';
import { laidOut, writeCard } from './schedule-card';
import type { BoardLayout } from './schedule-layout';

/** What only the presenter knows how to do: create columns and cards with the actions bound. */
export interface BoardHooks {
  /** New column, with the drop action bound. */
  newColumn(identity: string): ScheduleColumnScope;
  /** New card, with the open and advance actions bound to the visit. */
  newCard(id: number): VisitCardScope;
  photoUrl(petId: number): string;
  /** Whether whoever is in the session reschedules (the movable cards depend on it). */
  canMove: boolean;
}

/** Writes the grid, the filter options and the reminders to the scope. */
export function writeBoard(scope: ScheduleScope, board: BoardLayout, refs: ScheduleReferences, unitId: number, hooks: BoardHooks): void {
  scope.dayStart = board.dayStart;
  scope.dayEnd = board.dayEnd;
  writeOptions(scope, refs, unitId);
  scope.total = board.total;
  scope.cancelled = board.cancelled;

  const cards = new Map<number, VisitCardScope>();
  for (const column of scope.columns) for (const card of column.cards) cards.set(card.id, card);
  for (const card of scope.lodging) cards.set(card.id, card);
  const cardOf = (visit: VisitRow, reuse: VisitCardScope | undefined, lane: number, lanes: number) => {
    const card = reuse ?? hooks.newCard(visit.id);
    writeCard(card, visit, lane, lanes, hooks.photoUrl(visit.petId), isMovable(visit.status) && hooks.canMove);
    return card;
  };

  const before = new Map(scope.columns.map((column) => [String(column.identity), column]));
  scope.columns = board.columns.map((layout) => {
    const column = before.get(layout.identity) ?? hooks.newColumn(layout.identity);
    column.title = layout.title;
    column.subtitle = layout.subtitle;
    column.today = layout.today;
    column.closed = layout.closed;
    column.droppable = !layout.closed;
    column.day = layout.day;
    column.professionalId = layout.professionalId;
    column.cards = laidOut(layout.visits).map(({ visit, lane, lanes }) => cardOf(visit, cards.get(visit.id), lane, lanes));
    return column;
  });
  scope.lodging = board.lodging.map((v) => cardOf(v, cards.get(v.id), 0, 1));
  // the reminders are another list (other cards), reconciled by id like the grid
  const reminders = new Map(scope.reminders.map((card) => [card.id, card]));
  scope.reminders = board.reminders.map((v) => cardOf(v, reminders.get(v.id), 0, 1));
}

/** Filter options: redone only when they change (the combo does not lose the choice for nothing). */
function writeOptions(scope: ScheduleScope, refs: ScheduleReferences, unitId: number): void {
  const professionals = professionalOptionsOf(refs.users, unitId);
  if (optionsSignatureOf(professionals) !== optionsSignatureOf(scope.professionals)) scope.professionals = professionals;
  const kinds = kindOptionsOf(refs.categories);
  if (optionsSignatureOf(kinds) !== optionsSignatureOf(scope.kinds)) scope.kinds = kinds;
}

/** Marks (or unmarks) the grid card that waits for the server. */
export function markPending(scope: ScheduleScope, id: number, pending: boolean): void {
  for (const column of scope.columns) for (const card of column.cards) if (card.id === id) card.pending = pending;
}
