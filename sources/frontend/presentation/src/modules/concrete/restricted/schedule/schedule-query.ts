/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Os tipos que as telas da agenda leem de outros assuntos (tutor e pet) e a consulta à agenda em forma de filtro
 * (`VisitQuery`).
 */
import { VisitQuery, type FreeSlot, type NewVisit, type ServiceCategory, type VisitRow } from 'petshop-shared-api';
import type { CustomerRow, PetRow } from 'petshop-shared-api';
import { apiSession } from '../../../../infra/index';

export type { FreeSlot, NewVisit, ServiceCategory, VisitRow };

/** Tutor encontrado na busca (o que a agenda lê da linha de tutor). */
export type CustomerHit = Pick<CustomerRow, 'id' | 'name' | 'cpf' | 'phones' | 'petCount'>;

/** Pet de um tutor (o que a agenda lê da linha de pet). */
export type PetHit = Pick<PetRow, 'id' | 'name' | 'customerId' | 'speciesName' | 'breedName' | 'size' | 'sex' | 'birth' | 'photoUrl'>;

/** Filtros da consulta à agenda. */
export interface ScheduleQuery {
  unitId: number;
  from: string;
  to: string;
  professionalId?: number | undefined;
  kind?: string | undefined;
  /** Situações, separadas por vírgula. */
  statuses?: string | undefined;
}

/** Atendimentos da unidade no intervalo (datas inclusivas), pela ação `VisitQuery`. */
export async function queryVisits(q: ScheduleQuery): Promise<VisitRow[]> {
  const action = new VisitQuery().unit(q.unitId).from(q.from).to(q.to).professional(q.professionalId).category(q.kind).statuses(q.statuses);
  return (await action.run(apiSession())).visits;
}
