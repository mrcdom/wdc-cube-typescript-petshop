/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Common reads and rules of the `schedule` subject, used by more than one Resource: finding the visit (404), reading
 * the requested services, checking the professional, opening hours and conflicts, reading the price table and the
 * service from the body, and the query parameters (text) with the usual responses. What belongs to a single action
 * stays in its Resource.
 */
import { ScheduleErrors, SIZES, type AnimalSize, type Service, type User, type Visit } from 'petshop-shared-api';
import { badRequest } from '../../http';
import { VisitCriteria } from 'petshop-backend-domain';
import type { PetshopRepo } from 'petshop-backend-domain';
import type { Translator } from '../../i18n/i18n';
import { assertUnit, type Caller } from '../../rest/params';
import { fail, pathId } from '../../rest/resource';
import type { QueryValue } from 'petshop-shared-api';
import { openHours } from 'petshop-backend-domain';
import { CATEGORY_PROFILE, SERVICE_CATEGORIES, workUnitOf } from 'petshop-backend-domain';
import { absMinutes, dateTimeOfAbs, dayNumber } from 'petshop-backend-domain/util/dates';
import { int, oneOf, str } from '../../validate';
import { unitById } from '../shared-data';

// :: Visits

const blocks = async (repo: PetshopRepo, visit: Pick<Visit, 'serviceIds'>) => (await repo.services.fetchById(visit.serviceIds[0]!))?.category !== 'boarding';

/** The professional's non-cancelled visits (the basis of `overlapping`). */
export function activeVisitsOf(repo: PetshopRepo, professionalId: number): Promise<Visit[]> {
  return repo.visits.list(new VisitCriteria().professionalId().eq(professionalId).status().ne('cancelled'));
}

/** A visit of the same professional that overlaps the interval, if any (`visits`: those from `activeVisitsOf`). */
export async function overlapping(repo: PetshopRepo, visits: Visit[], start: number, end: number, ignoreId?: number): Promise<Visit | undefined> {
  for (const v of visits) {
    if (v.id !== ignoreId && absMinutes(v.start) < end && absMinutes(v.end) > start && (await blocks(repo, v))) return v;
  }
  return undefined;
}

/** The visit from the path; otherwise, 404. */
export async function findVisit(repo: PetshopRepo, id: string | number | undefined): Promise<Visit> {
  const visit = await repo.visits.fetchById(pathId(id));
  if (!visit) throw fail(ScheduleErrors.VisitNotFound, 'notFound.visit');
  return visit;
}

/** The requested services: at least one, all existing and of the same professional profile (422). */
export async function readServices(repo: PetshopRepo, ids: number[]): Promise<Service[]> {
  if (!ids.length) throw fail(ScheduleErrors.ServiceRequired, 'schedule.serviceRequired');
  const services = await Promise.all(ids.map((id) => repo.services.fetchById(id)));
  if (services.some((s) => !s)) throw fail(ScheduleErrors.ServiceMissing, 'schedule.serviceMissing');
  const list = services as Service[];
  const profile = CATEGORY_PROFILE[list[0]!.category];
  if (list.some((s) => CATEGORY_PROFILE[s.category] !== profile)) throw fail(ScheduleErrors.MixedProfessionals, 'schedule.mixedProfessionals');
  return list;
}

/** Checks the professional, opening hours and conflicts; returns the end. */
export async function checkSlot(
  repo: PetshopRepo,
  i18n: Translator,
  unitId: number,
  services: Service[],
  professional: User,
  start: string,
  ignoreId?: number,
): Promise<string> {
  const unit = (await unitById(repo, unitId))!;
  const profile = CATEGORY_PROFILE[services[0]!.category];
  if (professional.profile !== profile && !(profile === 'receptionist' && professional.profile === 'manager')) {
    throw fail(ScheduleErrors.NotProvided, 'schedule.notProvided', { professional: professional.name, service: services[0]!.name.toLowerCase() });
  }
  const date = start.slice(0, 10);
  if (!professional.unitIds.includes(unitId) || (professional.unitIds.length > 1 && workUnitOf(professional, date) !== unitId)) {
    throw fail(ScheduleErrors.NotWorking, 'schedule.notWorking', { professional: professional.name, date: i18n.date(date) });
  }
  const hours = openHours(unit, date);
  if (!hours) throw fail(ScheduleErrors.Closed, 'schedule.closed');
  const minutes = services.reduce((sum, s) => sum + s.minutes, 0);
  const begin = absMinutes(start);
  const dayStart = dayNumber(date) * 1440;
  const end = Math.min(begin + minutes, profile === 'receptionist' ? dayStart + hours[1] : Infinity);
  if (begin < dayStart + hours[0] || end > dayStart + hours[1]) throw fail(ScheduleErrors.OutsideHours, 'schedule.outsideHours');
  if (profile !== 'receptionist') {
    const other = await overlapping(repo, await activeVisitsOf(repo, professional.id), begin, end, ignoreId);
    if (other)
      throw fail(ScheduleErrors.Overlap, 'schedule.overlap', { professional: professional.name, start: other.start.slice(11), end: other.end.slice(11) });
  }
  return dateTimeOfAbs(end);
}

// :: Services

/** The price table by size (422 per field). */
export function readPrices(value: unknown): Record<AnimalSize, number> {
  const o = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const prices = {} as Record<AnimalSize, number>;
  for (const size of SIZES) prices[size] = int(o, size, { label: `price${size}` as const, min: 0, max: 10_000_000 });
  return prices;
}

/** The service fields (on update, `current`: absent ones stay as they are). */
export function readService(body: Record<string, unknown>, current?: Service): Omit<Service, 'id'> {
  const partial = current !== undefined;
  const category =
    oneOf(
      body,
      'category',
      SERVICE_CATEGORIES.map((c) => c.id),
      { label: 'category', required: !partial },
    ) ?? current!.category;
  return {
    category,
    name: str(body, 'name', { label: 'name', max: 60, required: !partial }) ?? current!.name,
    minutes: int(body, 'minutes', { label: 'duration', min: 5, max: 720, required: !partial }) ?? current!.minutes,
    prices: body['prices'] !== undefined || !partial ? readPrices(body['prices']) : current!.prices,
    color:
      str(body, 'color', { label: 'color', required: false, pattern: /^#[0-9a-fA-F]{6}$/ }) ??
      current?.color ??
      SERVICE_CATEGORIES.find((c) => c.id === category)!.color,
  };
}
