/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Agenda (atendimentos, horários livres, linha do tempo) e serviços — área B (fase 3) e o catálogo de
 * serviços (fase 4).
 */
import { SIZES, VISIT_STATUSES, type AnimalSize, type Service, type User, type Visit, type VisitStatus } from 'petshop-contract';
import { badRequest, conflict, created, invalid, notFound } from '../http';
import { bodyOf, idParam, listBodyOf, queryDate, queryId, legacyUnitOf, type Ctx, type Route } from '../route';
import { Translator } from '../i18n/i18n';
import { CATEGORY_PROFILE, openHours, SERVICE_CATEGORIES, serviceCategories, workUnitOf } from '../seed/schedule';
import { absMinutes, addDays, at, dateTimeOfAbs, dayNumber } from '../util/dates';
import { int, ints, isoDate, objects, oneOf, str } from '../validate';
import { visitRow } from './shared';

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

const blocks = (db: Ctx['db'], visit: Pick<Visit, 'serviceIds'>) => db.c('servicos').get(visit.serviceIds[0]!)?.category !== 'hospedagem';

/** Atendimento do mesmo profissional que se sobrepõe ao intervalo, se houver. */
function overlapping(ctx: Ctx, professionalId: number, start: number, end: number, ignoreId?: number): Visit | undefined {
  return ctx.db
    .c('atendimentos')
    .by('professionalId', professionalId)
    .find((v) => v.id !== ignoreId && v.status !== 'cancelado' && blocks(ctx.db, v) && absMinutes(v.start) < end && absMinutes(v.end) > start);
}

function getVisit(ctx: Ctx): Visit {
  const visit = ctx.db.c('atendimentos').get(idParam(ctx));
  if (!visit) throw notFound('visit');
  return visit;
}

function readServices(ctx: Ctx, ids: number[]): Service[] {
  if (!ids.length) throw invalid('schedule.serviceRequired');
  const services = ids.map((id) => ctx.db.c('servicos').get(id));
  if (services.some((s) => !s)) throw invalid('schedule.serviceMissing');
  const list = services as Service[];
  const profile = CATEGORY_PROFILE[list[0]!.category];
  if (list.some((s) => CATEGORY_PROFILE[s.category] !== profile)) throw invalid('schedule.mixedProfessionals');
  return list;
}

/** Confere profissional, horário de funcionamento e conflito; devolve o fim. */
function checkSlot(ctx: Ctx, unitId: number, services: Service[], professional: User, start: string, ignoreId?: number): string {
  const unit = ctx.db.c('unidades').get(unitId)!;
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
    const other = overlapping(ctx, professional.id, begin, end, ignoreId);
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
    run(ctx) {
      const unitId = legacyUnitOf(ctx);
      const from = queryDate(ctx, 'de') ?? ctx.server.now().slice(0, 10);
      const to = queryDate(ctx, 'ate') ?? from;
      if (to < from) throw badRequest('schedule.rangeOrder');
      if (dayNumber(to) - dayNumber(from) > MAX_RANGE_DAYS) throw badRequest('schedule.rangeMax', { days: MAX_RANGE_DAYS });
      // banho e tosa vê a própria agenda
      const professionalId = ctx.user.profile === 'banho_tosa' ? ctx.user.id : queryId(ctx, 'profissional');
      const category = ctx.query.get('tipo') || undefined;
      const statuses = ctx.query.get('situacao')?.split(',').filter(Boolean);
      const last = addDays(to, 1);
      return ctx.db
        .c('atendimentos')
        .by('unitId', unitId)
        .filter((v) => v.start >= from && v.start < last && (professionalId === undefined || v.professionalId === professionalId) && (!statuses || statuses.includes(v.status)))
        .map((v) => visitRow(ctx.db, v))
        .filter((r) => !category || r.category === category)
        .sort((a, b) => a.start.localeCompare(b.start) || a.professionalId - b.professionalId);
    },
  },
  {
    method: 'GET',
    path: '/agenda/livres',
    run(ctx) {
      const unitId = legacyUnitOf(ctx);
      const date = queryDate(ctx, 'data') ?? ctx.server.now().slice(0, 10);
      const ids = (ctx.query.get('servicos') ?? '').split(',').filter(Boolean).map(Number);
      if (ids.some((id) => !Number.isInteger(id))) throw badRequest('schedule.servicesParam');
      const services = readServices(ctx, ids);
      const minutes = services.reduce((sum, s) => sum + s.minutes, 0);
      const profile = CATEGORY_PROFILE[services[0]!.category];
      const onlyId = queryId(ctx, 'profissional');
      const unit = ctx.db.c('unidades').get(unitId)!;
      const hours = openHours(unit, date);
      if (!hours) return [];
      const dayStart = dayNumber(date) * 1440;
      const now = absMinutes(ctx.server.now());
      const slots: { professionalId: number; professionalName: string; start: string; end: string }[] = [];
      for (const user of ctx.db.c('usuarios').all()) {
        if (user.profile !== profile || !user.unitIds.includes(unitId) || workUnitOf(user, date) !== unitId) continue;
        if (onlyId !== undefined && user.id !== onlyId) continue;
        for (let t = hours[0]; t + minutes <= hours[1]; t += 15) {
          const start = dayStart + t;
          if (start <= now) continue;
          if (profile !== 'recepcao' && overlapping(ctx, user.id, start, start + minutes)) continue;
          slots.push({ professionalId: user.id, professionalName: user.name, start: at(date, t), end: dateTimeOfAbs(start + minutes) });
        }
      }
      return slots;
    },
  },
  { method: 'GET', path: '/agenda/:id', run: (ctx) => visitRow(ctx.db, getVisit(ctx)) },
  {
    method: 'POST',
    path: '/agenda',
    profiles: ['gerente', 'recepcao', 'veterinario'],
    async run(ctx) {
      const body = await bodyOf(ctx);
      const unitId = int(body, 'unitId', { label: 'Unidade' });
      if (!ctx.user.unitIds.includes(unitId)) throw invalid('schedule.notYourUnit');
      const pet = ctx.db.c('pets').get(int(body, 'petId', { label: 'Pet' }));
      if (!pet) throw invalid('schedule.petMissing');
      const services = readServices(ctx, ints(body, 'serviceIds', { label: 'Serviços', min: 1 }));
      const professional = ctx.db.c('usuarios').get(int(body, 'professionalId', { label: 'Profissional' }));
      if (!professional) throw invalid('schedule.professionalMissing');
      const start = isoDate(body, 'start', { label: 'Início', time: true });
      if (absMinutes(start) < absMinutes(ctx.server.now()) - 15) throw invalid('schedule.past');
      const end = checkSlot(ctx, unitId, services, professional, start);
      const visit = ctx.db.insert('atendimentos', {
        unitId,
        petId: pet.id,
        serviceIds: services.map((s) => s.id),
        professionalId: professional.id,
        start,
        end,
        status: 'agendado',
        notes: str(body, 'notes', { label: 'Observações', required: false, max: 500 }) ?? '',
        events: [{ at: ctx.server.now(), status: 'agendado', userId: ctx.user.id, note: '' }],
      });
      return created(visitRow(ctx.db, visit));
    },
  },
  {
    method: 'PATCH',
    path: '/agenda/:id',
    async run(ctx) {
      const visit = getVisit(ctx);
      const body = await bodyOf(ctx);
      const moving = body['start'] !== undefined || body['professionalId'] !== undefined || body['serviceIds'] !== undefined;
      let { start, end, professionalId, serviceIds } = visit;
      if (moving) {
        if (visit.status !== 'agendado' && visit.status !== 'confirmado') throw conflict('schedule.moveStatus');
        start = isoDate(body, 'start', { label: 'Início', time: true, required: false }) ?? start;
        professionalId = int(body, 'professionalId', { label: 'Profissional', required: false }) ?? professionalId;
        serviceIds = ints(body, 'serviceIds', { label: 'Serviços', required: false, min: 1 }) ?? serviceIds;
        const professional = ctx.db.c('usuarios').get(professionalId);
        if (!professional) throw invalid('schedule.professionalMissing');
        end = checkSlot(ctx, visit.unitId, readServices(ctx, serviceIds), professional, start, visit.id);
      }
      const notes = str(body, 'notes', { label: 'Observações', required: false, max: 500 }) ?? visit.notes;
      const events = moving && start !== visit.start ? [...visit.events, { at: ctx.server.now(), status: visit.status, userId: ctx.user.id, ...movedNote(visit.start, start) }] : visit.events;
      return visitRow(ctx.db, ctx.db.put('atendimentos', { ...visit, start, end, professionalId, serviceIds, notes, events }));
    },
  },
  {
    method: 'POST',
    path: '/agenda/:id/eventos',
    async run(ctx) {
      const visit = getVisit(ctx);
      const body = await bodyOf(ctx);
      const status = oneOf(body, 'status', VISIT_STATUSES, { label: 'Situação' });
      if (!NEXT_STATUS[visit.status].includes(status)) throw conflict('schedule.transition', { from: visit.status, to: status });
      const note = str(body, 'note', { label: 'Observação', required: false, max: 300 }) ?? '';
      return created(visitRow(ctx.db, ctx.db.put('atendimentos', { ...visit, status, events: [...visit.events, { at: ctx.server.now(), status, userId: ctx.user.id, note }] })));
    },
  },

  { method: 'GET', path: '/servicos/categorias', run: (ctx) => serviceCategories(ctx.i18n.locale) },
  {
    method: 'GET',
    path: '/servicos',
    run(ctx) {
      const category = ctx.query.get('categoria') || undefined;
      return ctx.db.c('servicos').all().filter((s) => !category || s.category === category);
    },
  },
  {
    method: 'POST',
    path: '/servicos',
    profiles: SERVICE_PROFILES,
    async run(ctx) {
      return created(ctx.db.insert('servicos', readService(await bodyOf(ctx))));
    },
  },
  {
    method: 'PUT',
    path: '/servicos/:id',
    profiles: SERVICE_PROFILES,
    async run(ctx) {
      const current = ctx.db.c('servicos').get(idParam(ctx));
      if (!current) throw notFound('service');
      return ctx.db.put('servicos', { ...current, ...readService(await bodyOf(ctx), current) });
    },
  },
  {
    method: 'PATCH',
    path: '/servicos/precos',
    profiles: SERVICE_PROFILES,
    async run(ctx) {
      const list = objects({ list: await listBodyOf(ctx) }, 'list', { label: 'Preços' });
      const updates = list.map((o) => {
        const service = ctx.db.c('servicos').get(int(o, 'id', { label: 'Serviço' }));
        if (!service) throw invalid('schedule.serviceMissing');
        return { ...service, prices: readPrices(o['prices']) };
      });
      return updates.map((s) => ctx.db.put('servicos', s));
    },
  },
];

/** A nota de remarcação, gravada nas três colunas (texto gerado pela API: ver `data/localized.ts`). */
function movedNote(before: string, after: string): { note: string; note_pt: string; note_it: string } {
  const text = (locale: 'en-US' | 'pt-BR' | 'it-IT') => Translator.of(locale).t('schedule.movedNote', { from: before.replace('T', ' '), to: after.replace('T', ' ') });
  return { note: text('en-US'), note_pt: text('pt-BR'), note_it: text('it-IT') };
}
