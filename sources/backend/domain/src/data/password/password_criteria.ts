/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';

export class PasswordCriteria extends PetshopCriteria {
  readonly #userId = this.comparable<number>('userId');
  userId() {
    return this.#userId;
  }
}
