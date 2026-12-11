/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Senha e token, as regras comuns do assunto `session` (também usadas pelo roteador, pela guarda do Nest e pelos
 * Resources de usuários). O token é sem estado (`demo.<id do usuário>.<aleatório>`): o service worker é encerrado
 * pelo navegador depois de ocioso, e a sessão precisa sobreviver a isso. É uma demonstração: o token não protege
 * nada. A senha é a da demonstração, salvo se o usuário a trocou.
 */
import { DEMO_PASSWORD, type User } from 'petshop-shared-api';
import type { PetshopData } from 'petshop-backend-domain';
import { hashText } from 'petshop-backend-domain/util/random';

/** Hash da senha (demonstração: não é criptografia). */
export function passwordHash(password: string): string {
  return `h${hashText(`patas:${password}`).toString(36)}`;
}

/** A senha confere com a do usuário? */
export async function checkPassword(data: PetshopData, user: User, password: string): Promise<boolean> {
  const stored = await data.passwords.fetchById(user.id);
  return stored ? stored.hash === passwordHash(password) : password === DEMO_PASSWORD;
}

/** Um token novo para o usuário. */
export function newToken(user: User): string {
  return `demo.${user.id}.${Math.random().toString(36).slice(2, 10)}`;
}

/** O token tem a forma de um token da demonstração? Devolve o id do usuário. */
export function userIdOfToken(authorization: string | null | undefined): number | null {
  const match = /^Bearer demo\.(\d+)\.[a-z0-9]+$/.exec(authorization ?? '');
  return match ? Number(match[1]) : null;
}
