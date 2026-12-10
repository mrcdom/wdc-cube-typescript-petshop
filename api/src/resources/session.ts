/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recurso `/sessao`. O token é sem estado (`demo.<id do usuário>.<aleatório>`): o service worker é
 * encerrado pelo navegador depois de ocioso, e a sessão precisa sobreviver a isso. É uma
 * demonstração: o token não protege nada. A senha é a da demonstração, salvo se o usuário a trocou.
 */
import { DEMO_PASSWORD, type Session, type User } from 'petshop-presentation/domain';
import { HttpError } from '../http';
import { msg } from '../i18n/i18n';
import { bodyOf, type Route } from '../route';
import type { Store } from '../store/store';
import { hashText } from '../util/random';

/** Hash da senha (demonstração: não é criptografia). */
export function passwordHash(password: string): string {
  return `h${hashText(`patas:${password}`).toString(36)}`;
}

/** A senha confere com a do usuário? */
export function checkPassword(db: Store, user: User, password: string): boolean {
  const stored = db.c('senhas').get(user.id);
  return stored ? stored.hash === passwordHash(password) : password === DEMO_PASSWORD;
}

function sessionOf(db: Store, user: User, token: string): Session {
  const { id, name, login, profile, initials, hue, unitIds } = user;
  return {
    token,
    user: { id, name, login, profile, initials, hue, unitIds: [...unitIds] },
    units: unitIds.flatMap((unitId) => {
      const unit = db.c('unidades').get(unitId);
      return unit ? [{ id: unit.id, name: unit.name, city: unit.city, state: unit.state }] : [];
    }),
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
      const user = ctx.db.c('usuarios').all().find((candidate) => candidate.login === login);
      if (!user || !checkPassword(ctx.db, user, body['password'])) throw new HttpError(401, 'credenciais', msg('session.credentialsInvalid'));
      return sessionOf(ctx.db, user, `demo.${user.id}.${Math.random().toString(36).slice(2, 10)}`);
    },
  },
  {
    method: 'GET',
    path: '/sessao',
    run(ctx) {
      const token = (ctx.request.headers.get('Authorization') ?? '').slice('Bearer '.length);
      return sessionOf(ctx.db, ctx.user, token);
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
