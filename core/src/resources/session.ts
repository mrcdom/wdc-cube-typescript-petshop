/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recurso `/sessao`. O token é sem estado (`demo.<id do usuário>.<aleatório>`): o service worker é
 * encerrado pelo navegador depois de ocioso, e a sessão precisa sobreviver a isso. É uma
 * demonstração: o token não protege nada. A senha é a da demonstração, salvo se o usuário a trocou.
 */
import { DEMO_PASSWORD, type Session, type User } from 'petshop-contract';
import { UserCriteria } from '../data/criteria';
import type { PetshopData } from '../data/petshop-data';
import { HttpError } from '../http';
import { msg } from '../i18n/i18n';
import { bodyOf, type Route } from '../route';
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

async function sessionOf(data: PetshopData, user: User, token: string): Promise<Session> {
  const { id, name, login, profile, initials, hue, unitIds } = user;
  const units = await Promise.all(unitIds.map((unitId) => data.units.fetchById(unitId)));
  return {
    token,
    user: { id, name, login, profile, initials, hue, unitIds: [...unitIds] },
    units: units.flatMap((unit) => (unit ? [{ id: unit.id, name: unit.name, city: unit.city, state: unit.state }] : [])),
  };
}

export const sessionRoutes: Route[] = [
  {
    method: 'POST',
    path: '/sessao',
    auth: false,
    async run(ctx) {
      const body = await bodyOf(ctx).catch(() => ({}) as Record<string, unknown>);
      if (typeof body['login'] !== 'string' || typeof body['password'] !== 'string') throw new HttpError(422, 'pedido', msg('session.credentialsRequired'));
      const login = body['login'].trim().toLowerCase();
      const [user] = await ctx.data.users.fetch(new UserCriteria().login().eq(login), 0, 1);
      if (!user || !(await checkPassword(ctx.data, user, body['password']))) throw new HttpError(401, 'credenciais', msg('session.credentialsInvalid'));
      return sessionOf(ctx.data, user, `demo.${user.id}.${Math.random().toString(36).slice(2, 10)}`);
    },
  },
  {
    method: 'GET',
    path: '/sessao',
    run(ctx) {
      const token = (ctx.request.headers.get('Authorization') ?? '').slice('Bearer '.length);
      return sessionOf(ctx.data, ctx.user, token);
    },
  },
  { method: 'DELETE', path: '/sessao', auth: false, run: () => undefined },
  {
    method: 'POST',
    path: '/sessao/recuperar',
    auth: false,
    async run(ctx) {
      const body = await bodyOf(ctx).catch(() => ({}) as Record<string, unknown>);
      if (typeof body['login'] !== 'string' || !body['login'].trim()) throw new HttpError(422, 'pedido', msg('session.loginRequired'));
      return undefined;
    },
  },
];
