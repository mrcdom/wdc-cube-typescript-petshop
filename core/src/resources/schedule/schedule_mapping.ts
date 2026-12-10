/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Leituras e regras comuns do assunto `schedule`, usadas por mais de um Resource: achar o atendimento (404), ler os
 * serviços pedidos, conferir profissional, horário de funcionamento e conflito, ler a tabela de preços e o serviço
 * do corpo, e os parâmetros de consulta (texto) com as respostas de sempre. O que é de uma ação só fica no Resource
 * dela.
 */
import { ScheduleErrors, SIZES, type AnimalSize, type Service, type User, type Visit } from 'petshop-api';
import { badRequest } from '../../http';
import { VisitCriteria } from '../../data/criteria';
import type { PetshopData } from '../../data/petshop-data';
import type { Translator } from '../../i18n/i18n';
import { assertUnit, type Caller } from '../../route';
import { fail, pathId } from '../../rest/resource';
import type { QueryValue } from 'petshop-api';
import { CATEGORY_PROFILE, openHours, SERVICE_CATEGORIES, workUnitOf } from '../../seed/schedule';
import { absMinutes, dateTimeOfAbs, dayNumber } from '../../util/dates';
import { int, oneOf, str } from '../../validate';

// :: Consulta

/** O texto de um parâmetro de consulta (o primeiro, se repetido); vazio conta como ausente. */
export function queryText(value: QueryValue): string | undefined {
  const first = Array.isArray(value) ? value[0] : value;
  if (first === undefined || first === '') return undefined;
  return String(first);
}

/** Id numérico opcional da consulta; inválido = 400. */
export function queryIdOf(value: QueryValue, name: string): number | undefined {
  const raw = queryText(value);
  if (raw === undefined) return undefined;
  if (!/^\d{1,9}$/.test(raw)) throw badRequest('request.param', { name });
  return Number(raw);
}

/** Data ISO opcional da consulta; inválida = 400. */
export function queryDateOf(value: QueryValue, name: string): string | undefined {
  const raw = queryText(value);
  if (raw === undefined) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw))) throw badRequest('request.paramDate', { name });
  return raw;
}

/** A unidade da consulta (`unidade`; padrão: a primeira do usuário), conferida (400/403). */
export async function unitOfQuery(caller: Caller, value: QueryValue): Promise<number> {
  const unitId = queryIdOf(value, 'unidade') ?? caller.user.unitIds[0]!;
  await assertUnit(caller, unitId);
  return unitId;
}

// :: Atendimentos

const blocks = async (data: PetshopData, visit: Pick<Visit, 'serviceIds'>) => (await data.services.fetchById(visit.serviceIds[0]!))?.category !== 'hospedagem';

/** Atendimentos não cancelados do profissional (base de `overlapping`). */
export function activeVisitsOf(data: PetshopData, professionalId: number): Promise<Visit[]> {
  return data.visits.list(new VisitCriteria().professionalId().eq(professionalId).status().ne('cancelado'));
}

/** Atendimento do mesmo profissional que se sobrepõe ao intervalo, se houver (`visits`: os de `activeVisitsOf`). */
export async function overlapping(data: PetshopData, visits: Visit[], start: number, end: number, ignoreId?: number): Promise<Visit | undefined> {
  for (const v of visits) {
    if (v.id !== ignoreId && absMinutes(v.start) < end && absMinutes(v.end) > start && (await blocks(data, v))) return v;
  }
  return undefined;
}

/** O atendimento do caminho; senão, 404. */
export async function findVisit(data: PetshopData, id: string | number | undefined): Promise<Visit> {
  const visit = await data.visits.fetchById(pathId(id));
  if (!visit) throw fail(ScheduleErrors.VisitNotFound, 'notFound.visit');
  return visit;
}

/** Os serviços pedidos: ao menos um, todos existentes e do mesmo perfil de profissional (422). */
export async function readServices(data: PetshopData, ids: number[]): Promise<Service[]> {
  if (!ids.length) throw fail(ScheduleErrors.ServiceRequired, 'schedule.serviceRequired');
  const services = await Promise.all(ids.map((id) => data.services.fetchById(id)));
  if (services.some((s) => !s)) throw fail(ScheduleErrors.ServiceMissing, 'schedule.serviceMissing');
  const list = services as Service[];
  const profile = CATEGORY_PROFILE[list[0]!.category];
  if (list.some((s) => CATEGORY_PROFILE[s.category] !== profile)) throw fail(ScheduleErrors.MixedProfessionals, 'schedule.mixedProfessionals');
  return list;
}

/** Confere profissional, horário de funcionamento e conflito; devolve o fim. */
export async function checkSlot(data: PetshopData, i18n: Translator, unitId: number, services: Service[], professional: User, start: string, ignoreId?: number): Promise<string> {
  const unit = (await data.units.fetchById(unitId))!;
  const profile = CATEGORY_PROFILE[services[0]!.category];
  if (professional.profile !== profile && !(profile === 'recepcao' && professional.profile === 'gerente')) {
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
  const end = Math.min(begin + minutes, profile === 'recepcao' ? dayStart + hours[1] : Infinity);
  if (begin < dayStart + hours[0] || end > dayStart + hours[1]) throw fail(ScheduleErrors.OutsideHours, 'schedule.outsideHours');
  if (profile !== 'recepcao') {
    const other = await overlapping(data, await activeVisitsOf(data, professional.id), begin, end, ignoreId);
    if (other) throw fail(ScheduleErrors.Overlap, 'schedule.overlap', { professional: professional.name, start: other.start.slice(11), end: other.end.slice(11) });
  }
  return dateTimeOfAbs(end);
}

// :: Serviços

/** A tabela de preços por porte (422 por campo). */
export function readPrices(value: unknown): Record<AnimalSize, number> {
  const o = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const prices = {} as Record<AnimalSize, number>;
  for (const size of SIZES) prices[size] = int(o, size, { label: `Preço ${size}` as const, min: 0, max: 10_000_000 });
  return prices;
}

/** Os campos do serviço (na alteração, `current`: os ausentes ficam como estão). */
export function readService(body: Record<string, unknown>, current?: Service): Omit<Service, 'id'> {
  const partial = current !== undefined;
  const category = oneOf(body, 'category', SERVICE_CATEGORIES.map((c) => c.id), { label: 'Categoria', required: !partial }) ?? current!.category;
  return {
    category,
    name: str(body, 'name', { label: 'Nome', max: 60, required: !partial }) ?? current!.name,
    minutes: int(body, 'minutes', { label: 'Duração', min: 5, max: 720, required: !partial }) ?? current!.minutes,
    prices: body['prices'] !== undefined || !partial ? readPrices(body['prices']) : current!.prices,
    color: str(body, 'color', { label: 'Cor', required: false, pattern: /^#[0-9a-fA-F]{6}$/ }) ?? current?.color ?? SERVICE_CATEGORIES.find((c) => c.id === category)!.color,
  };
}
