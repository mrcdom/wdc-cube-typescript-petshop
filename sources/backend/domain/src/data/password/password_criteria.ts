/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';

export class PasswordCriteria extends PetshopCriteria {
  readonly #userId = this.comparable<number>('userId');
  userId() {
    return this.#userId;
  }
}
