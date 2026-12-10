/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import type { PasswordCriteria } from './password_criteria';
import type { PasswordRecord } from './password_record';
import type { PetshopRepository } from '../petshop_repository';

/** Senhas trocadas (chave = id do usuário; sem registro vale a senha da demonstração). */
export type PasswordRepository = PetshopRepository<PasswordRecord, PasswordCriteria, number>;
