/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Serviço de sessão. O token é sem estado (`demo.<id do usuário>.<aleatório>`): o service worker é encerrado pelo
 * navegador depois de ocioso, e a sessão precisa sobreviver a isso. É uma demonstração: o token não protege nada. A
 * senha é a da demonstração, salvo se o usuário a trocou.
 *
 * Funções tipadas chamadas pelo roteador neutro (`resources/session.ts`) e pelos controladores do Nest. O corpo de
 * `login`/`recover` chega como veio (`unknown`: JSON malformado ou não-objeto conta como vazio → 422), como sempre foi.
 */
import { DEMO_PASSWORD, type Session, type User } from 'petshop-contract';
import { UserCriteria } from '../data/criteria';
import type { PetshopData } from '../data/petshop-data';
import { HttpError } from '../http';
import { msg } from '../i18n/i18n';
import type { Caller } from '../route';
import { hashText } from '../util/random';

/** Hash da senha (demonstração: não é criptografia). */
export function passwordHash(password: string): string {
  return `h${hashText(`patas:${password}`).toString(36)}`;
}

/** A senha confere com a do usuário? */
export async function checkPassword(data: PetshopData, user: User, password: string): Promise<boolean> {
  const stored = await data.passwords.fetchById(user.id);
  return stored ? stored.hash === passwordHash(password) : password === DEMO_PASSWORD;
}

/** O token tem a forma de um token da demonstração? Devolve o id do usuário. */
export function userIdOfToken(authorization: string | null | undefined): number | null {
  const match = /^Bearer demo\.(\d+)\.[a-z0-9]+$/.exec(authorization ?? '');
  return match ? Number(match[1]) : null;
}

/** A sessão de um usuário com o token dado. */
export async function sessionOf(caller: Caller, token: string): Promise<Session> {
  const { id, name, login, profile, initials, hue, unitIds } = caller.user;
  const units = await Promise.all(unitIds.map((unitId) => caller.data.units.fetchById(unitId)));
  return {
    token,
    user: { id, name, login, profile, initials, hue, unitIds: [...unitIds] },
    units: units.flatMap((unit) => (unit ? [{ id: unit.id, name: unit.name, city: unit.city, state: unit.state }] : [])),
  };
}

const asObject = (body: unknown): Record<string, unknown> =>
  typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : {};

/** Entra com login e senha: a sessão com um token novo; senão, 422 (faltou) ou 401 (não confere). */
export async function login(data: PetshopData, body: unknown): Promise<Session> {
  const input = asObject(body);
  if (typeof input['login'] !== 'string' || typeof input['password'] !== 'string') throw new HttpError(422, 'pedido', msg('session.credentialsRequired'));
  const login = input['login'].trim().toLowerCase();
  const [user] = await data.users.fetch(new UserCriteria().login().eq(login), 0, 1);
  if (!user || !(await checkPassword(data, user, input['password']))) throw new HttpError(401, 'credenciais', msg('session.credentialsInvalid'));
  return sessionOf({ data, user }, `demo.${user.id}.${Math.random().toString(36).slice(2, 10)}`);
}

/** Pede a recuperação da senha (a demonstração só confere o login). */
export function recover(body: unknown): void {
  const input = asObject(body);
  if (typeof input['login'] !== 'string' || !input['login'].trim()) throw new HttpError(422, 'pedido', msg('session.loginRequired'));
}
