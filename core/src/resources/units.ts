/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Unidades e usuários (Configurações). Escrita só para gerentes; o próprio usuário pode trocar o nome
 * e a senha.
 */
import { PROFILES, type Unit, type User } from 'petshop-contract';
import { PasswordCriteria, UnitCriteria, UserCriteria, VisitCriteria } from '../data/criteria';
import { conflict, created, forbidden, invalid, notFound } from '../http';
import { assertUnit, bodyOf, idParam, type Ctx, type Route } from '../route';
import { hueOf, initialsOf } from '../seed/users';
import { absMinutes } from '../util/dates';
import { int, ints, isoDate, oneOf, str } from '../validate';
import { passwordHash } from './session';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function readHours(value: unknown): Unit['hours'] {
  if (!Array.isArray(value) || value.length !== 7) throw invalid('units.hoursWeek');
  return value.map((day, i) => {
    if (day === null) return null;
    if (!Array.isArray(day) || day.length !== 2 || !day.every((t) => typeof t === 'string' && TIME.test(t)) || day[0] >= day[1]) {
      throw invalid('units.hoursDay', { day: i });
    }
    return [day[0], day[1]] as [string, string];
  });
}

function readHolidays(value: unknown): string[] {
  if (!Array.isArray(value)) throw invalid('units.holidaysList');
  return [...new Set(value.map((h: unknown) => isoDate({ h }, 'h', { label: 'Feriado' })))].sort();
}

async function getUser(ctx: Ctx): Promise<User> {
  const user = await ctx.data.users.fetchById(idParam(ctx));
  if (!user) throw notFound('user');
  return user;
}

async function readUnitIds(ctx: Ctx, body: Record<string, unknown>): Promise<number[]> {
  const unitIds = [...new Set(ints(body, 'unitIds', { label: 'Unidades', min: 1 }))];
  for (const id of unitIds) if (!(await ctx.data.units.fetchById(id))) throw invalid('units.unitMissing', { id });
  return unitIds;
}

function readPassword(body: Record<string, unknown>): string | undefined {
  return str(body, 'password', { label: 'Senha', required: false, min: 6, max: 64 });
}

export const unitRoutes: Route[] = [
  { method: 'GET', path: '/unidades', run: (ctx) => ctx.data.units.list(new UnitCriteria()) },
  {
    method: 'GET',
    path: '/unidades/:id',
    async run(ctx) {
      const unit = await ctx.data.units.fetchById(idParam(ctx));
      if (!unit) throw notFound('unit');
      return unit;
    },
  },
  {
    method: 'PUT',
    path: '/unidades/:id',
    profiles: ['gerente'],
    async run(ctx) {
      const unit = await ctx.data.units.fetchById(idParam(ctx));
      if (!unit) throw notFound('unit');
      await assertUnit(ctx, unit.id);
      const body = await bodyOf(ctx);
      const holidays = body['holidays'] === undefined ? unit.holidays : readHolidays(body['holidays']);
      return ctx.data.units.save({
        ...unit,
        name: str(body, 'name', { label: 'Nome', required: false, max: 40 }) ?? unit.name,
        hours: body['hours'] === undefined ? unit.hours : readHours(body['hours']),
        holidays,
        monthlyGoal: int(body, 'monthlyGoal', { label: 'Meta mensal', required: false, min: 0 }) ?? unit.monthlyGoal,
      });
    },
  },
  { method: 'GET', path: '/usuarios', run: (ctx) => ctx.data.users.list(new UserCriteria()) },
  { method: 'GET', path: '/usuarios/:id', run: (ctx) => getUser(ctx) },
  {
    method: 'POST',
    path: '/usuarios',
    profiles: ['gerente'],
    async run(ctx) {
      const body = await bodyOf(ctx);
      const name = str(body, 'name', { label: 'Nome', min: 3, max: 60 });
      const login = str(body, 'login', { label: 'Login', min: 3, max: 20, pattern: /^[a-z0-9._-]+$/ }).toLowerCase();
      if ((await ctx.data.users.count(new UserCriteria().login().eq(login))) > 0) throw conflict('units.loginTaken', { login });
      const profile = oneOf(body, 'profile', PROFILES, { label: 'Perfil' });
      const unitIds = await readUnitIds(ctx, body);
      const password = readPassword(body);
      const draft = await ctx.data.users.create({ name, login, profile, unitIds, initials: initialsOf(name), hue: 0 });
      const user = await ctx.data.users.save({ ...draft, hue: hueOf(draft.id) });
      if (password) await ctx.data.passwords.save({ id: user.id, hash: passwordHash(password) });
      return created(user);
    },
  },
  {
    method: 'PUT',
    path: '/usuarios/:id',
    async run(ctx) {
      const user = await getUser(ctx);
      const self = user.id === ctx.user.id;
      if (!self && ctx.user.profile !== 'gerente') throw forbidden();
      const body = await bodyOf(ctx);
      const manager = ctx.user.profile === 'gerente';
      const name = str(body, 'name', { label: 'Nome', required: false, min: 3, max: 60 }) ?? user.name;
      const profile = manager ? (oneOf(body, 'profile', PROFILES, { label: 'Perfil', required: false }) ?? user.profile) : user.profile;
      if (self && profile !== user.profile) throw invalid('units.ownProfile');
      const unitIds = manager && body['unitIds'] !== undefined ? (await readUnitIds(ctx, body)) : user.unitIds;
      const password = readPassword(body);
      if (password) await ctx.data.passwords.save({ id: user.id, hash: passwordHash(password) });
      return ctx.data.users.save({ ...user, name, profile, unitIds, initials: initialsOf(name) });
    },
  },
  {
    method: 'DELETE',
    path: '/usuarios/:id',
    profiles: ['gerente'],
    async run(ctx) {
      const user = await getUser(ctx);
      if (user.id === ctx.user.id) throw conflict('units.deleteSelf');
      const now = absMinutes(ctx.data.context.now());
      const visits = await ctx.data.visits.list(new VisitCriteria().professionalId().eq(user.id).status().ne('cancelado'));
      if (visits.some((v) => absMinutes(v.start) > now)) throw conflict('units.userHasVisits');
      await ctx.data.users.delete(new UserCriteria().userId().eq(user.id));
      await ctx.data.passwords.delete(new PasswordCriteria().userId().eq(user.id));
      return undefined;
    },
  },
];
