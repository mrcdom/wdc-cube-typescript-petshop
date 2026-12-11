/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Nome de um usuário.
 */
import type { PetshopData } from 'petshop-backend-domain';

/** Nome de um usuário (ou vazio). */
export async function userName(data: PetshopData, id: number | null | undefined): Promise<string> {
  return id ? ((await data.users.fetchById(id))?.name ?? '') : '';
}
