/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Escreve a grade montada (`boardOf`) no scope da agenda, reconciliando colunas e cartões pela identidade
 * (regra 16). Recebe o scope EXPLICITAMENTE do presenter, que é quem decide quando escrever (numa entrega
 * ou numa ação, regra 19); os objetos novos e as suas ações vêm do presenter pelos ganchos (`this.action`).
 */
import type { ScheduleReferences } from './schedule-data';
import type { VisitRow } from './schedule-query';
import type { ScheduleColumnScope, ScheduleScope, VisitCardScope } from './schedule.scope';
import { isMovable } from './schedule-time';
import { kindOptionsOf, optionsSignatureOf, professionalOptionsOf } from './schedule-board';
import { laidOut, writeCard } from './schedule-card';
import type { BoardLayout } from './schedule-layout';

/** O que só o presenter sabe fazer: criar colunas e cartões com as ações ligadas. */
export interface BoardHooks {
  /** Coluna nova, com a ação de soltar ligada. */
  newColumn(identity: string): ScheduleColumnScope;
  /** Cartão novo, com as ações de abrir e avançar ligadas ao atendimento. */
  newCard(id: number): VisitCardScope;
  photoUrl(petId: number): string;
  /** Se quem está na sessão remarca (os cartões movíveis dependem disso). */
  canMove: boolean;
}

/** Escreve a grade, as opções dos filtros e os lembretes no scope. */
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
  // os lembretes são outra lista (outros cartões), reconciliada pelo id como a grade
  const reminders = new Map(scope.reminders.map((card) => [card.id, card]));
  scope.reminders = board.reminders.map((v) => cardOf(v, reminders.get(v.id), 0, 1));
}

/** Opções dos filtros: refeitas só quando mudam (a combo não perde a escolha à toa). */
function writeOptions(scope: ScheduleScope, refs: ScheduleReferences, unitId: number): void {
  const professionals = professionalOptionsOf(refs.users, unitId);
  if (optionsSignatureOf(professionals) !== optionsSignatureOf(scope.professionals)) scope.professionals = professionals;
  const kinds = kindOptionsOf(refs.categories);
  if (optionsSignatureOf(kinds) !== optionsSignatureOf(scope.kinds)) scope.kinds = kinds;
}

/** Marca (ou desmarca) o cartão da grade que espera o servidor. */
export function markPending(scope: ScheduleScope, id: number, pending: boolean): void {
  for (const column of scope.columns) for (const card of column.cards) if (card.id === id) card.pending = pending;
}
