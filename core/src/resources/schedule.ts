/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Agenda (atendimentos, horários livres, linha do tempo) e serviços — área B (fase 3) e o catálogo de
 * serviços (fase 4).
 */
import { SIZES, VISIT_STATUSES, type AnimalSize, type Service, type User, type Visit, type VisitStatus } from 'petshop-contract';
import { badRequest, conflict, created, invalid, notFound } from '../http';
import { ServiceCriteria, UserCriteria, VisitCriteria } from '../data/criteria';
import type { PetshopData } from '../data/petshop-data';
import { bodyOf, idParam, listBodyOf, queryDate, queryId, unitOf, type Ctx, type Route } from '../route';
import { Translator } from '../i18n/i18n';
import { CATEGORY_PROFILE, openHours, SERVICE_CATEGORIES, serviceCategories, workUnitOf } from '../seed/schedule';
import { absMinutes, addDays, at, dateTimeOfAbs, dayNumber } from '../util/dates';
import { int, ints, isoDate, objects, oneOf, str } from '../validate';
import { visitRow } from './shared-data';

/** Maior intervalo de uma consulta à agenda (dias). */
const MAX_RANGE_DAYS = 62;

/** Próximas situações aceitas a partir de cada uma. */
const NEXT_STATUS: Record<VisitStatus, readonly VisitStatus[]> = {
  agendado: ['confirmado', 'em_atendimento', 'cancelado'],
  confirmado: ['em_atendimento', 'cancelado'],
  em_atendimento: ['pronto'],
  pronto: ['entregue'],
  entregue: [],
  cancelado: [],
};

const blocks = async (data: PetshopData, visit: Pick<Visit, 'serviceIds'>) => (await data.services.fetchById(visit.serviceIds[0]!))?.category !== 'hospedagem';

/** Atendimentos não cancelados do profissional (base de `overlapping`). */
function activeVisitsOf(ctx: Ctx, professionalId: number): Promise<Visit[]> {
  return ctx.data.visits.list(new VisitCriteria().professionalId().eq(professionalId).status().ne('cancelado'));
}

/** Atendimento do mesmo profissional que se sobrepõe ao intervalo, se houver (`visits`: os de `activeVisitsOf`). */
async function overlapping(ctx: Ctx, visits: Visit[], start: number, end: number, ignoreId?: number): Promise<Visit | undefined> {
  for (const v of visits) {
    if (v.id !== ignoreId && absMinutes(v.start) < end && absMinutes(v.end) > start && (await blocks(ctx.data, v))) return v;
  }
  return undefined;
}

async function getVisit(ctx: Ctx): Promise<Visit> {
  const visit = await ctx.data.visits.fetchById(idParam(ctx));
  if (!visit) throw notFound('visit');
  return visit;
}

async function readServices(ctx: Ctx, ids: number[]): Promise<Service[]> {
  if (!ids.length) throw invalid('schedule.serviceRequired');
  const services = await Promise.all(ids.map((id) => ctx.data.services.fetchById(id)));
  if (services.some((s) => !s)) throw invalid('schedule.serviceMissing');
  const list = services as Service[];
  const profile = CATEGORY_PROFILE[list[0]!.category];
  if (list.some((s) => CATEGORY_PROFILE[s.category] !== profile)) throw invalid('schedule.mixedProfessionals');
  return list;
}

/** Confere profissional, horário de funcionamento e conflito; devolve o fim. */
async function checkSlot(ctx: Ctx, unitId: number, services: Service[], professional: User, start: string, ignoreId?: number): Promise<string> {
  const unit = (await ctx.data.units.fetchById(unitId))!;
  const profile = CATEGORY_PROFILE[services[0]!.category];
  if (professional.profile !== profile && !(profile === 'recepcao' && professional.profile === 'gerente')) {
    throw invalid('schedule.notProvided', { professional: professional.name, service: services[0]!.name.toLowerCase() });
  }
  const date = start.slice(0, 10);
  if (!professional.unitIds.includes(unitId) || (professional.unitIds.length > 1 && workUnitOf(professional, date) !== unitId)) {
    throw conflict('schedule.notWorking', { professional: professional.name, date: ctx.i18n.date(date) });
  }
  const hours = openHours(unit, date);
  if (!hours) throw invalid('schedule.closed');
  const minutes = services.reduce((sum, s) => sum + s.minutes, 0);
  const begin = absMinutes(start);
  const dayStart = dayNumber(date) * 1440;
  const end = Math.min(begin + minutes, profile === 'recepcao' ? dayStart + hours[1] : Infinity);
  if (begin < dayStart + hours[0] || end > dayStart + hours[1]) throw invalid('schedule.outsideHours');
  if (profile !== 'recepcao') {
    const other = await overlapping(ctx, await activeVisitsOf(ctx, professional.id), begin, end, ignoreId);
    if (other) throw conflict('schedule.overlap', { professional: professional.name, start: other.start.slice(11), end: other.end.slice(11) });
  }
  return dateTimeOfAbs(end);
}

const SERVICE_PROFILES = ['gerente'] as const;

function readPrices(value: unknown): Record<AnimalSize, number> {
  const o = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const prices = {} as Record<AnimalSize, number>;
  for (const size of SIZES) prices[size] = int(o, size, { label: `Preço ${size}` as const, min: 0, max: 10_000_000 });
  return prices;
}

function readService(body: Record<string, unknown>, current?: Service): Omit<Service, 'id'> {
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

export const scheduleRoutes: Route[] = [
  {
    method: 'GET',
    path: '/agenda',
    async run(ctx) {
      const unitId = await unitOf(ctx);
      const from = queryDate(ctx, 'de') ?? ctx.data.context.now().slice(0, 10);
      const to = queryDate(ctx, 'ate') ?? from;
      if (to < from) throw badRequest('schedule.rangeOrder');
      if (dayNumber(to) - dayNumber(from) > MAX_RANGE_DAYS) throw badRequest('schedule.rangeMax', { days: MAX_RANGE_DAYS });
      // banho e tosa vê a própria agenda
      const professionalId = ctx.user.profile === 'banho_tosa' ? ctx.user.id : queryId(ctx, 'profissional');
      const category = ctx.query.get('tipo') || undefined;
      const statuses = ctx.query.get('situacao')?.split(',').filter(Boolean);
      const last = addDays(to, 1);
      const criteria = new VisitCriteria().unitId().eq(unitId).start().ge(from).start().lt(last);
      if (professionalId !== undefined) criteria.professionalId().eq(professionalId);
      const visits = (await ctx.data.visits.list(criteria)).filter((v) => !statuses || statuses.includes(v.status));
      const rows = [];
      for (const v of visits) rows.push(await visitRow(ctx.data, v));
      return rows
        .filter((r) => !category || r.category === category)
        .sort((a, b) => a.start.localeCompare(b.start) || a.professionalId - b.professionalId);
    },
  },
  {
    method: 'GET',
    path: '/agenda/livres',
    async run(ctx) {
      const unitId = await unitOf(ctx);
      const date = queryDate(ctx, 'data') ?? ctx.data.context.now().slice(0, 10);
      const ids = (ctx.query.get('servicos') ?? '').split(',').filter(Boolean).map(Number);
      if (ids.some((id) => !Number.isInteger(id))) throw badRequest('schedule.servicesParam');
      const services = await readServices(ctx, ids);
      const minutes = services.reduce((sum, s) => sum + s.minutes, 0);
      const profile = CATEGORY_PROFILE[services[0]!.category];
      const onlyId = queryId(ctx, 'profissional');
      const unit = (await ctx.data.units.fetchById(unitId))!;
      const hours = openHours(unit, date);
      if (!hours) return [];
      const dayStart = dayNumber(date) * 1440;
      const now = absMinutes(ctx.data.context.now());
      const slots: { professionalId: number; professionalName: string; start: string; end: string }[] = [];
      const users = new UserCriteria().profile().eq(profile).unitId().eq(unitId);
      if (onlyId !== undefined) users.userId().eq(onlyId);
      for (const user of await ctx.data.users.list(users)) {
        if (workUnitOf(user, date) !== unitId) continue;
        const busy = profile !== 'recepcao' ? await activeVisitsOf(ctx, user.id) : [];
        for (let t = hours[0]; t + minutes <= hours[1]; t += 15) {
          const start = dayStart + t;
          if (start <= now) continue;
          if (profile !== 'recepcao' && (await overlapping(ctx, busy, start, start + minutes))) continue;
          slots.push({ professionalId: user.id, professionalName: user.name, start: at(date, t), end: dateTimeOfAbs(start + minutes) });
        }
      }
      return slots;
    },
  },
  { method: 'GET', path: '/agenda/:id', run: async (ctx) => visitRow(ctx.data, await getVisit(ctx)) },
  {
    method: 'POST',
    path: '/agenda',
    profiles: ['gerente', 'recepcao', 'veterinario'],
    async run(ctx) {
      const body = await bodyOf(ctx);
      const unitId = int(body, 'unitId', { label: 'Unidade' });
      if (!ctx.user.unitIds.includes(unitId)) throw invalid('schedule.notYourUnit');
      const pet = await ctx.data.pets.fetchById(int(body, 'petId', { label: 'Pet' }));
      if (!pet) throw invalid('schedule.petMissing');
      const services = await readServices(ctx, ints(body, 'serviceIds', { label: 'Serviços', min: 1 }));
      const professional = await ctx.data.users.fetchById(int(body, 'professionalId', { label: 'Profissional' }));
      if (!professional) throw invalid('schedule.professionalMissing');
      const start = isoDate(body, 'start', { label: 'Início', time: true });
      if (absMinutes(start) < absMinutes(ctx.data.context.now()) - 15) throw invalid('schedule.past');
      const end = await checkSlot(ctx, unitId, services, professional, start);
      const visit = await ctx.data.visits.create({
        unitId,
        petId: pet.id,
        serviceIds: services.map((s) => s.id),
        professionalId: professional.id,
        start,
        end,
        status: 'agendado',
        notes: str(body, 'notes', { label: 'Observações', required: false, max: 500 }) ?? '',
        events: [{ at: ctx.data.context.now(), status: 'agendado', userId: ctx.user.id, note: '' }],
      });
      return created(await visitRow(ctx.data, visit));
    },
  },
  {
    method: 'PATCH',
    path: '/agenda/:id',
    async run(ctx) {
      const visit = await getVisit(ctx);
      const body = await bodyOf(ctx);
      const moving = body['start'] !== undefined || body['professionalId'] !== undefined || body['serviceIds'] !== undefined;
      let { start, end, professionalId, serviceIds } = visit;
      if (moving) {
        if (visit.status !== 'agendado' && visit.status !== 'confirmado') throw conflict('schedule.moveStatus');
        start = isoDate(body, 'start', { label: 'Início', time: true, required: false }) ?? start;
        professionalId = int(body, 'professionalId', { label: 'Profissional', required: false }) ?? professionalId;
        serviceIds = ints(body, 'serviceIds', { label: 'Serviços', required: false, min: 1 }) ?? serviceIds;
        const professional = await ctx.data.users.fetchById(professionalId);
        if (!professional) throw invalid('schedule.professionalMissing');
        end = await checkSlot(ctx, visit.unitId, await readServices(ctx, serviceIds), professional, start, visit.id);
      }
      const notes = str(body, 'notes', { label: 'Observações', required: false, max: 500 }) ?? visit.notes;
      const events = moving && start !== visit.start ? [...visit.events, { at: ctx.data.context.now(), status: visit.status, userId: ctx.user.id, ...movedNote(visit.start, start) }] : visit.events;
      return visitRow(ctx.data, await ctx.data.visits.save({ ...visit, start, end, professionalId, serviceIds, notes, events }));
    },
  },
  {
    method: 'POST',
    path: '/agenda/:id/eventos',
    async run(ctx) {
      const visit = await getVisit(ctx);
      const body = await bodyOf(ctx);
      const status = oneOf(body, 'status', VISIT_STATUSES, { label: 'Situação' });
      if (!NEXT_STATUS[visit.status].includes(status)) throw conflict('schedule.transition', { from: visit.status, to: status });
      const note = str(body, 'note', { label: 'Observação', required: false, max: 300 }) ?? '';
      return created(await visitRow(ctx.data, await ctx.data.visits.save({ ...visit, status, events: [...visit.events, { at: ctx.data.context.now(), status, userId: ctx.user.id, note }] })));
    },
  },

  { method: 'GET', path: '/servicos/categorias', run: (ctx) => serviceCategories(ctx.i18n.locale) },
  {
    method: 'GET',
    path: '/servicos',
    run(ctx) {
      const category = ctx.query.get('categoria') || undefined;
      const criteria = new ServiceCriteria();
      if (category) criteria.category().eq(category);
      return ctx.data.services.list(criteria);
    },
  },
  {
    method: 'POST',
    path: '/servicos',
    profiles: SERVICE_PROFILES,
    async run(ctx) {
      return created(await ctx.data.services.create(readService(await bodyOf(ctx))));
    },
  },
  {
    method: 'PUT',
    path: '/servicos/:id',
    profiles: SERVICE_PROFILES,
    async run(ctx) {
      const current = await ctx.data.services.fetchById(idParam(ctx));
      if (!current) throw notFound('service');
      return ctx.data.services.save({ ...current, ...readService(await bodyOf(ctx), current) });
    },
  },
  {
    method: 'PATCH',
    path: '/servicos/precos',
    profiles: SERVICE_PROFILES,
    async run(ctx) {
      const list = objects({ list: await listBodyOf(ctx) }, 'list', { label: 'Preços' });
      const updates: Service[] = [];
      for (const o of list) {
        const service = await ctx.data.services.fetchById(int(o, 'id', { label: 'Serviço' }));
        if (!service) throw invalid('schedule.serviceMissing');
        updates.push({ ...service, prices: readPrices(o['prices']) });
      }
      const saved: Service[] = [];
      for (const s of updates) saved.push(await ctx.data.services.save(s));
      return saved;
    },
  },
];

/** A nota de remarcação, gravada nas três colunas (texto gerado pela API: ver `data/localized.ts`). */
function movedNote(before: string, after: string): { note: string; note_pt: string; note_it: string } {
  const text = (locale: 'en-US' | 'pt-BR' | 'it-IT') => Translator.of(locale).t('schedule.movedNote', { from: before.replace('T', ' '), to: after.replace('T', ' ') });
  return { note: text('en-US'), note_pt: text('pt-BR'), note_it: text('it-IT') };
}
