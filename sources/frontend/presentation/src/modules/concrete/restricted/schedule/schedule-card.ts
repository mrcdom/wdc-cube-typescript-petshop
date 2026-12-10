/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Cartão de atendimento da agenda: a ordem e as faixas dos cartões de uma coluna e o preenchimento de
 * um cartão a partir da linha. Recebe o cartão explicitamente (novo ou reaproveitado, regra 16) e
 * reescreve TODOS os campos de dados; ligar as ações fica com o presenter.
 */
import type { VisitRow } from './schedule-query';
import type { VisitCardScope } from './schedule.scope';
import { assignLanes, minutesOf, NEXT_STATUS, STATUS_ACTION_LABELS } from './schedule-time';
import { endMinuteOf } from './schedule-board';

/** Os atendimentos da coluna por início, cada um com a sua faixa. */
export function laidOut(visits: readonly VisitRow[]): { visit: VisitRow; lane: number; lanes: number }[] {
  const sorted = [...visits].sort((a, b) => a.start.localeCompare(b.start));
  const lanes = assignLanes(sorted.map((v) => ({ start: minutesOf(v.start), end: endMinuteOf(v) })));
  return sorted.map((visit, i) => ({ visit, lane: lanes[i]!.lane, lanes: lanes[i]!.lanes }));
}

/** Reescreve o cartão com a linha, a faixa, a foto e se pode ser movido. */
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
