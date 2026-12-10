/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Serviço de unidades e usuários (Configurações). Funções tipadas sobre quem chama (`Caller`): o roteador neutro
 * (`resources/units.ts`) e os controladores do Nest chamam as mesmas. Os ids já chegam numéricos (o transporte
 * converte o caminho: não-número é 404); o corpo chega como objeto JSON (`Body`) e os campos são validados aqui, com
 * as mensagens 422 de sempre. Escrita de unidade e de outros usuários só para gerentes (a regra de perfil por rota
 * fica no transporte: `UNIT_PROFILES`); o próprio usuário pode trocar o nome e a senha.
 */
import { PROFILES, type Profile, type Unit, type User } from 'petshop-contract';
import { PasswordCriteria, UnitCriteria, UserCriteria, VisitCriteria } from '../data/criteria';
import { conflict, forbidden, invalid, notFound } from '../http';
import { assertUnit, type Caller } from '../route';
import { hueOf, initialsOf } from '../seed/users';
import { absMinutes } from '../util/dates';
import { int, ints, isoDate, oneOf, str } from '../validate';
import { passwordHash } from './session';

/** Corpo JSON de um pedido, já conferido como objeto. */
export type Body = Record<string, unknown>;

/** Perfis exigidos pelas operações de escrita restritas (o transporte aplica: guarda do Nest, rota do worker). */
export const UNIT_PROFILES = {
  updateUnit: ['gerente'],
  createUser: ['gerente'],
  deleteUser: ['gerente'],
} as const satisfies Record<string, readonly Profile[]>;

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

async function readUnitIds(caller: Caller, body: Body): Promise<number[]> {
  const unitIds = [...new Set(ints(body, 'unitIds', { label: 'Unidades', min: 1 }))];
  for (const id of unitIds) if (!(await caller.data.units.fetchById(id))) throw invalid('units.unitMissing', { id });
  return unitIds;
}

function readPassword(body: Body): string | undefined {
  return str(body, 'password', { label: 'Senha', required: false, min: 6, max: 64 });
}

/** As unidades da rede. */
export function listUnits(caller: Caller): Promise<Unit[]> {
  return caller.data.units.list(new UnitCriteria());
}

/** Uma unidade; senão, 404. */
export async function getUnit(caller: Caller, id: number): Promise<Unit> {
  const unit = await caller.data.units.fetchById(id);
  if (!unit) throw notFound('unit');
  return unit;
}

/** Altera nome, horário, feriados e meta de uma unidade do usuário. */
export async function updateUnit(caller: Caller, id: number, body: Body): Promise<Unit> {
  const unit = await getUnit(caller, id);
  await assertUnit(caller, unit.id);
  const holidays = body['holidays'] === undefined ? unit.holidays : readHolidays(body['holidays']);
  return caller.data.units.save({
    ...unit,
    name: str(body, 'name', { label: 'Nome', required: false, max: 40 }) ?? unit.name,
    hours: body['hours'] === undefined ? unit.hours : readHours(body['hours']),
    holidays,
    monthlyGoal: int(body, 'monthlyGoal', { label: 'Meta mensal', required: false, min: 0 }) ?? unit.monthlyGoal,
  });
}

/** Os usuários. */
export function listUsers(caller: Caller): Promise<User[]> {
  return caller.data.users.list(new UserCriteria());
}

/** Um usuário; senão, 404. */
export async function getUser(caller: Caller, id: number): Promise<User> {
  const user = await caller.data.users.fetchById(id);
  if (!user) throw notFound('user');
  return user;
}

/** Inclui um usuário (login único; senha opcional, senão a da demonstração). */
export async function createUser(caller: Caller, body: Body): Promise<User> {
  const { data } = caller;
  const name = str(body, 'name', { label: 'Nome', min: 3, max: 60 });
  const login = str(body, 'login', { label: 'Login', min: 3, max: 20, pattern: /^[a-z0-9._-]+$/ }).toLowerCase();
  if ((await data.users.count(new UserCriteria().login().eq(login))) > 0) throw conflict('units.loginTaken', { login });
  const profile = oneOf(body, 'profile', PROFILES, { label: 'Perfil' });
  const unitIds = await readUnitIds(caller, body);
  const password = readPassword(body);
  const draft = await data.users.create({ name, login, profile, unitIds, initials: initialsOf(name), hue: 0 });
  const user = await data.users.save({ ...draft, hue: hueOf(draft.id) });
  if (password) await data.passwords.save({ id: user.id, hash: passwordHash(password) });
  return user;
}

/** Altera um usuário: o gerente altera qualquer um; os demais, só a si mesmos (nome e senha). */
export async function updateUser(caller: Caller, id: number, body: Body): Promise<User> {
  const { data } = caller;
  const user = await getUser(caller, id);
  const self = user.id === caller.user.id;
  if (!self && caller.user.profile !== 'gerente') throw forbidden();
  const manager = caller.user.profile === 'gerente';
  const name = str(body, 'name', { label: 'Nome', required: false, min: 3, max: 60 }) ?? user.name;
  const profile = manager ? (oneOf(body, 'profile', PROFILES, { label: 'Perfil', required: false }) ?? user.profile) : user.profile;
  if (self && profile !== user.profile) throw invalid('units.ownProfile');
  const unitIds = manager && body['unitIds'] !== undefined ? await readUnitIds(caller, body) : user.unitIds;
  const password = readPassword(body);
  if (password) await data.passwords.save({ id: user.id, hash: passwordHash(password) });
  return data.users.save({ ...user, name, profile, unitIds, initials: initialsOf(name) });
}

/** Exclui um usuário sem atendimentos futuros (não a si mesmo). */
export async function deleteUser(caller: Caller, id: number): Promise<void> {
  const { data } = caller;
  const user = await getUser(caller, id);
  if (user.id === caller.user.id) throw conflict('units.deleteSelf');
  const now = absMinutes(data.context.now());
  const visits = await data.visits.list(new VisitCriteria().professionalId().eq(user.id).status().ne('cancelado'));
  if (visits.some((v) => absMinutes(v.start) > now)) throw conflict('units.userHasVisits');
  await data.users.delete(new UserCriteria().userId().eq(user.id));
  await data.passwords.delete(new PasswordCriteria().userId().eq(user.id));
}
