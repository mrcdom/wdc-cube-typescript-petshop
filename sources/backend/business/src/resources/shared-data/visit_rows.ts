/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The visit as the API sees it: the projections the resources fetch with and the bean → DTO conversion (the record,
 * `Visit`, and the schedule's row, `VisitRow`). The row comes from a single query: the pet with its customer, the
 * services and the professional are fields of the projection (`Visit.pet.customer.name`...), not reads joined here.
 */
import type { Visit as VisitDto, VisitRow } from 'petshop-shared-api';
import { fetchAll, Visit, VisitCriteria, type Locale, type PetshopRepo } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { Translator } from '../../i18n/i18n';

const PV = ProjectionValues.INSTANCE;

/** The record's fields (with the services and the timeline, and the keys of the relations): what the API's `Visit` has. */
// prettier-ignore
export function visitRecordProjection(): Visit {
  return {
    id:           PV.i64,
    unit:         { id: PV.i64 },
    pet:          { id: PV.i64 },
    services:     PV.singletonList({ service: { id: PV.i64 } }),
    professional: { id: PV.i64 },
    start:        PV.str,
    end:          PV.str,
    status:       'scheduled',
    notes:        PV.str,
    events:       PV.singletonList({ at: PV.str, status: 'scheduled', user: { id: PV.i64 }, note: PV.str }),
  };
};

/** The schedule's row: the record plus the pet (with its customer), the services' data and the professional's name. */
// prettier-ignore
export function visitRowProjection(): Visit {
  return {
    ...visitRecordProjection(),
    pet:          { id: PV.i64, name: PV.str, species: { id: PV.str }, size: 'M', customer: { id: PV.i64, name: PV.str } },
    services:     PV.singletonList({ service: { id: PV.i64, name: PV.str, category: PV.str, color: PV.str, prices: { S: 1, M: 1, L: 1, XL: 1 } } }),
    professional: { id: PV.i64, name: PV.str },
  };
};

/** The API's record of a visit bean (fetched with `visitRecordProjection`). */
export function visitOf(visit: Visit): VisitDto {
  return {
    id: visit.id!,
    unitId: visit.unit?.id ?? 0,
    petId: visit.pet?.id ?? 0,
    serviceIds: (visit.services ?? []).flatMap((s) => (s.service ? [s.service.id!] : [])),
    professionalId: visit.professional?.id ?? 0,
    start: visit.start ?? '',
    end: visit.end ?? '',
    status: visit.status ?? 'scheduled',
    notes: visit.notes ?? '',
    events: (visit.events ?? []).map((e) => ({ at: e.at ?? '', status: e.status ?? 'scheduled', userId: e.user?.id ?? 0, note: e.note ?? '' })),
  };
}

/** The API's row of a visit bean (fetched with `visitRowProjection`); a missing pet shows the stand-in name. */
export function visitRowOf(visit: Visit, locale: Locale): VisitRow {
  const pet = visit.pet?.name != null ? visit.pet : null;
  const customer = pet?.customer ?? null;
  const services = (visit.services ?? []).flatMap((s) => (s.service ? [s.service] : []));
  return {
    ...visitOf(visit),
    petName: pet?.name ?? Translator.of(locale).t('fallback.deleted'),
    speciesId: pet?.species?.id ?? '',
    customerId: customer?.id ?? 0,
    customerName: customer?.name ?? '',
    serviceNames: services.map((s) => s.name ?? ''),
    category: services[0]?.category ?? '',
    color: services[0]?.color ?? '#888888',
    professionalName: visit.professional?.name ?? '',
    price: services.reduce((sum, s) => sum + (pet?.size ? s.prices![pet.size] : s.prices!.M), 0),
  };
}

/** A visit's row, or `null` when there is none. */
export async function visitRow(repo: PetshopRepo, id: number): Promise<VisitRow | null> {
  // prettier-ignore
  const visit = await repo.visits.fetchById(id, visitRowProjection());
  return visit ? visitRowOf(visit, repo.context.locale) : null;
}

/** The rows of the visits that match, in the criteria's order (every one, page by page: an internal read). */
export async function visitRows(repo: PetshopRepo, criteria: VisitCriteria): Promise<VisitRow[]> {
  // prettier-ignore
  const visits = await fetchAll(repo.visits, criteria
    .withProjection(visitRowProjection()));
  return visits.map((v) => visitRowOf(v, repo.context.locale));
}

/** The rows of the visits with these ids, in the order of the ids (one query). */
export async function visitRowsOf(repo: PetshopRepo, ids: readonly number[]): Promise<VisitRow[]> {
  if (ids.length === 0) return [];
  const byId = new Map((await visitRows(repo, new VisitCriteria().visitId().in([...ids]))).map((r) => [r.id, r]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}
