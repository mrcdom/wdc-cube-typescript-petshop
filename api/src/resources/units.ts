/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Unidades e usuários (Configurações). Escrita só para gerentes; o próprio usuário pode trocar o nome
 * e a senha.
 */
import { PROFILES, type Unit, type User } from 'petshop-presentation/domain';
import { conflict, created, forbidden, invalid, notFound } from '../http';
import { assertUnit, bodyOf, idParam, type Ctx, type Route } from '../route';
import { hueOf, initialsOf } from '../seed/users';
import { absMinutes } from '../util/dates';
import { int, ints, isoDate, oneOf, str } from '../validate';
import { passwordHash } from './session';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function readHours(value: unknown): Unit['hours'] {
  if (!Array.isArray(value) || value.length !== 7) throw invalid('Horários: informe os 7 dias da semana (domingo primeiro).');
  return value.map((day, i) => {
    if (day === null) return null;
    if (!Array.isArray(day) || day.length !== 2 || !day.every((t) => typeof t === 'string' && TIME.test(t)) || day[0] >= day[1]) {
      throw invalid(`Horário do dia ${i} inválido: use ["HH:MM", "HH:MM"] ou null (fechado).`);
    }
    return [day[0], day[1]] as [string, string];
  });
}

function readHolidays(value: unknown): string[] {
  if (!Array.isArray(value)) throw invalid('Feriados deve ser uma lista de datas.');
  return [...new Set(value.map((h: unknown) => isoDate({ h }, 'h', { label: 'Feriado' })))].sort();
}

function getUser(ctx: Ctx): User {
  const user = ctx.db.c('usuarios').get(idParam(ctx));
  if (!user) throw notFound('Usuário');
  return user;
}

function readUnitIds(ctx: Ctx, body: Record<string, unknown>): number[] {
  const unitIds = [...new Set(ints(body, 'unitIds', { label: 'Unidades', min: 1 }))];
  for (const id of unitIds) if (!ctx.db.c('unidades').get(id)) throw invalid(`Unidade ${id} não existe.`);
  return unitIds;
}

function readPassword(body: Record<string, unknown>): string | undefined {
  return str(body, 'password', { label: 'Senha', required: false, min: 6, max: 64 });
}

export const unitRoutes: Route[] = [
  { method: 'GET', path: '/unidades', run: (ctx) => ctx.db.c('unidades').all() },
  {
    method: 'GET',
    path: '/unidades/:id',
    run(ctx) {
      const unit = ctx.db.c('unidades').get(idParam(ctx));
      if (!unit) throw notFound('Unidade');
      return unit;
    },
  },
  {
    method: 'PUT',
    path: '/unidades/:id',
    profiles: ['gerente'],
    async run(ctx) {
      const unit = ctx.db.c('unidades').get(idParam(ctx));
      if (!unit) throw notFound('Unidade');
      assertUnit(ctx, unit.id);
      const body = await bodyOf(ctx);
      const holidays = body['holidays'] === undefined ? unit.holidays : readHolidays(body['holidays']);
      return ctx.db.put('unidades', {
        ...unit,
        name: str(body, 'name', { label: 'Nome', required: false, max: 40 }) ?? unit.name,
        hours: body['hours'] === undefined ? unit.hours : readHours(body['hours']),
        holidays,
        monthlyGoal: int(body, 'monthlyGoal', { label: 'Meta mensal', required: false, min: 0 }) ?? unit.monthlyGoal,
      });
    },
  },
  { method: 'GET', path: '/usuarios', run: (ctx) => ctx.db.c('usuarios').all() },
  { method: 'GET', path: '/usuarios/:id', run: (ctx) => getUser(ctx) },
  {
    method: 'POST',
    path: '/usuarios',
    profiles: ['gerente'],
    async run(ctx) {
      const body = await bodyOf(ctx);
      const name = str(body, 'name', { label: 'Nome', min: 3, max: 60 });
      const login = str(body, 'login', { label: 'Login', min: 3, max: 20, pattern: /^[a-z0-9._-]+$/ }).toLowerCase();
      if (ctx.db.c('usuarios').all().some((u) => u.login === login)) throw conflict(`O login "${login}" já existe.`);
      const profile = oneOf(body, 'profile', PROFILES, { label: 'Perfil' });
      const unitIds = readUnitIds(ctx, body);
      const password = readPassword(body);
      const draft = ctx.db.insert('usuarios', { name, login, profile, unitIds, initials: initialsOf(name), hue: 0 });
      const user = ctx.db.put('usuarios', { ...draft, hue: hueOf(draft.id) });
      if (password) ctx.db.put('senhas', { id: user.id, hash: passwordHash(password) });
      return created(user);
    },
  },
  {
    method: 'PUT',
    path: '/usuarios/:id',
    async run(ctx) {
      const user = getUser(ctx);
      const self = user.id === ctx.user.id;
      if (!self && ctx.user.profile !== 'gerente') throw forbidden();
      const body = await bodyOf(ctx);
      const manager = ctx.user.profile === 'gerente';
      const name = str(body, 'name', { label: 'Nome', required: false, min: 3, max: 60 }) ?? user.name;
      const profile = manager ? (oneOf(body, 'profile', PROFILES, { label: 'Perfil', required: false }) ?? user.profile) : user.profile;
      if (self && profile !== user.profile) throw invalid('Você não pode trocar o próprio perfil.');
      const unitIds = manager && body['unitIds'] !== undefined ? readUnitIds(ctx, body) : user.unitIds;
      const password = readPassword(body);
      if (password) ctx.db.put('senhas', { id: user.id, hash: passwordHash(password) });
      return ctx.db.put('usuarios', { ...user, name, profile, unitIds, initials: initialsOf(name) });
    },
  },
  {
    method: 'DELETE',
    path: '/usuarios/:id',
    profiles: ['gerente'],
    run(ctx) {
      const user = getUser(ctx);
      if (user.id === ctx.user.id) throw conflict('Você não pode excluir o próprio usuário.');
      const now = absMinutes(ctx.server.now());
      const future = ctx.db.c('atendimentos').by('professionalId', user.id).some((v) => v.status !== 'cancelado' && absMinutes(v.start) > now);
      if (future) throw conflict('O usuário tem atendimentos agendados; transfira-os antes de excluir.');
      ctx.db.remove('usuarios', user.id);
      ctx.db.remove('senhas', user.id);
      return undefined;
    },
  },
];
