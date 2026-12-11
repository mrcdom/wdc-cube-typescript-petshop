/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Password and token, the common rules of the `session` subject (also used by the router, the Nest guard and the
 * user Resources). The token is stateless (`demo.<user id>.<random>`): the browser shuts the service worker down
 * after it goes idle, and the session must survive that. It is a demo: the token protects nothing. The password is
 * the demo one, unless the user changed it.
 */
import { DEMO_PASSWORD, type User } from 'petshop-shared-api';
import type { PetshopRepo } from 'petshop-backend-domain';
import { hashText } from 'petshop-backend-domain/util/hash';

/** Password hash (demo: this is not cryptography). */
export function passwordHash(password: string): string {
  return `h${hashText(`patas:${password}`).toString(36)}`;
}

/** Does the password match the user's? */
export async function checkPassword(repo: PetshopRepo, user: User, password: string): Promise<boolean> {
  // prettier-ignore
  const stored = await repo.passwords.fetchById(user.id);

  return stored ? stored.hash === passwordHash(password) : password === DEMO_PASSWORD;
}

/** A new token for the user. */
export function newToken(user: User): string {
  return `demo.${user.id}.${Math.random().toString(36).slice(2, 10)}`;
}

/** Does the token have the shape of a demo token? Returns the user id. */
export function userIdOfToken(authorization: string | null | undefined): number | null {
  const match = /^Bearer demo\.(\d+)\.[a-z0-9]+$/.exec(authorization ?? '');
  return match ? Number(match[1]) : null;
}
