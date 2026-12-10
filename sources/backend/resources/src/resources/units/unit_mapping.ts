/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Leituras e mapeamentos comuns do assunto `units`, usados por mais de um Resource: achar a unidade e o usuário
 * (404), ler horário, feriados, unidades e senha do corpo (422 com as mensagens de sempre). O que é de uma ação só
 * fica no Resource dela.
 */
import { UnitErrors, type Unit, type User } from 'petshop-shared-api';
import { invalid } from '../../http';
import type { Caller } from '../../rest/params';
import { ints, isoDate, str } from '../../validate';
import { fail } from '../../rest/resource';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** A unidade; senão, 404. */
export async function findUnit(caller: Caller, id: number): Promise<Unit> {
  const unit = await caller.data.units.fetchById(id);
  if (!unit) throw fail(UnitErrors.UnitNotFound, 'notFound.unit');
  return unit;
}

/** O usuário; senão, 404. */
export async function findUser(caller: Caller, id: number): Promise<User> {
  const user = await caller.data.users.fetchById(id);
  if (!user) throw fail(UnitErrors.UserNotFound, 'notFound.user');
  return user;
}

/** Horário da semana: 7 dias, cada um `null` (fechado) ou `[início, fim]` com início antes do fim. */
export function readHours(value: unknown): Unit['hours'] {
  if (!Array.isArray(value) || value.length !== 7) throw invalid('units.hoursWeek');
  return value.map((day, i) => {
    if (day === null) return null;
    if (!Array.isArray(day) || day.length !== 2 || !day.every((t) => typeof t === 'string' && TIME.test(t)) || day[0] >= day[1]) {
      throw invalid('units.hoursDay', { day: i });
    }
    return [day[0], day[1]] as [string, string];
  });
}

/** Feriados: datas ISO, sem repetição, em ordem. */
export function readHolidays(value: unknown): string[] {
  if (!Array.isArray(value)) throw invalid('units.holidaysList');
  return [...new Set(value.map((h: unknown) => isoDate({ h }, 'h', { label: 'Feriado' })))].sort();
}

/** As unidades do usuário: ao menos uma, todas existentes, sem repetição. */
export async function readUnitIds(caller: Caller, body: Record<string, unknown>): Promise<number[]> {
  const unitIds = [...new Set(ints(body, 'unitIds', { label: 'Unidades', min: 1 }))];
  for (const id of unitIds) if (!(await caller.data.units.fetchById(id))) throw invalid('units.unitMissing', { id });
  return unitIds;
}

/** Senha opcional (6 a 64 letras). */
export function readPassword(body: Record<string, unknown>): string | undefined {
  return str(body, 'password', { label: 'Senha', required: false, min: 6, max: 64 });
}
