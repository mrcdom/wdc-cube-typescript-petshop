/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Mapeamento comum do assunto `session`: o usuário cadastrado → a `UserSession` que a API devolve (entrar e reler).
 */
import type { User, UserSession } from 'petshop-shared-api';
import type { PetshopData } from 'petshop-backend-domain';

/** A sessão de um usuário com o token dado: o usuário (sem segredos) e as suas unidades, na ordem dele. */
export async function sessionOf(data: PetshopData, user: User, token: string): Promise<UserSession> {
  const { id, name, login, profile, initials, hue, unitIds } = user;
  const units = await Promise.all(unitIds.map((unitId) => data.units.fetchById(unitId)));
  return {
    token,
    user: { id, name, login, profile, initials, hue, unitIds: [...unitIds] },
    units: units.flatMap((unit) => (unit ? [{ id: unit.id, name: unit.name, city: unit.city, state: unit.state }] : [])),
  };
}
