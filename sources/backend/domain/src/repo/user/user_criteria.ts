/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Profile } from 'petshop-shared-api';
import { PetshopCriteria } from '../petshop_criteria';

export class UserCriteria extends PetshopCriteria {
  readonly #userId = this.comparable<number>('userId');
  readonly #login = this.text('login');
  readonly #profile = this.comparable<Profile>('profile');
  /** Works at the unit (`unitIds` contains the value). */
  readonly #unitId = this.comparable<number>('unitId');
  userId() {
    return this.#userId;
  }
  login() {
    return this.#login;
  }
  profile() {
    return this.#profile;
  }
  unitId() {
    return this.#unitId;
  }
}
