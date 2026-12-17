/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Password and token, the common rules of the `session` subject (also used by the router, the Nest guard and the
 * user implementations). The token is stateless (`demo.<user id>.<random>`): the browser shuts the service worker down
 * after it goes idle, and the session must survive that. It is a demo: the token protects nothing. The password is
 * the demo one, unless the user changed it.
 *
 * The address key (`UserSession.addressKey`) seals the session's screen addresses in the browser (the history codec).
 * Stateless like the token: the MAC of the token under the server's secret, so it is random per sign-in (the token
 * carries 128 random bits), the same for the same session whenever it is asked again (`GET /session`), and nobody
 * without the secret can derive it from the token.
 */
import { DEMO_PASSWORD, type User } from 'petshop-shared-api';
import type { PetshopRepo } from 'petshop-backend-domain';
import { hashText } from 'petshop-backend-domain/util/hash';
import type { ServerSecret } from '../../rest/server-secret';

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

/** A new token for the user (`demo.<id>.<32 hex digits>`: 128 random bits). */
export function newToken(user: User): string {
  const random = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `demo.${user.id}.${random}`;
}

/** The address key of the token's session: 32 bytes in base64url (43 characters), what `createHistoryCodec` takes. */
export function addressKeyOf(secret: ServerSecret, token: string): string {
  return secret.mac(`address-key:${token}`);
}

/** Does the token have the shape of a demo token? Returns the user id. */
export function userIdOfToken(authorization: string | null | undefined): number | null {
  const match = /^Bearer demo\.(\d+)\.[a-z0-9]+$/.exec(authorization ?? '');
  return match ? Number(match[1]) : null;
}
