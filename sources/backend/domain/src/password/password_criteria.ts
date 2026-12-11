/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import type { Password } from './password';

export class PasswordCriteria extends PetshopCriteria<Password> {
  readonly #userId = this.comparable<number>('userId');
  userId() {
    return this.#userId;
  }
}
