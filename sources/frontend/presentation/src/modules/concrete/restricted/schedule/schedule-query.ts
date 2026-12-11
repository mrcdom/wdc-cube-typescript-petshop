/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The types the schedule screens read from other subjects (customer and pet) and the schedule query in the form of a filter
 * (`VisitQuery`).
 */
import { VisitQuery, type FreeSlot, type NewVisit, type ServiceCategory, type VisitRow, type VisitStatus } from 'petshop-shared-api';
import type { CustomerRow, PetRow } from 'petshop-shared-api';
import { apiSession } from '../../../../infra/index';

export type { FreeSlot, NewVisit, ServiceCategory, VisitRow };

/** Customer found in the search (what the schedule reads from the customer row). */
export type CustomerHit = Pick<CustomerRow, 'id' | 'name' | 'cpf' | 'phones' | 'petCount'>;

/** A customer's pet (what the schedule reads from the pet row). */
export type PetHit = Pick<PetRow, 'id' | 'name' | 'customerId' | 'speciesName' | 'breedName' | 'size' | 'sex' | 'birth' | 'photoUrl'>;

/** Filters of the schedule query. */
export interface ScheduleQuery {
  unitId: number;
  from: string;
  to: string;
  professionalId?: number | undefined;
  kind?: string | undefined;
  /** Statuses, comma-separated. */
  statuses?: string | undefined;
}

/** The unit's visits in the range (inclusive dates), through the `VisitQuery` action. */
export async function queryVisits(q: ScheduleQuery): Promise<VisitRow[]> {
  const statuses = q.statuses ? (q.statuses.split(',') as VisitStatus[]) : undefined;
  const action = new VisitQuery({ unit: q.unitId, from: q.from, to: q.to, professional: q.professionalId, category: q.kind, statuses });
  return (await action.run(apiSession())).visits;
}
