/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';

export class UnitCriteria extends PetshopCriteria {
  readonly #unitId = this.comparable<number>('unitId');
  unitId() {
    return this.#unitId;
  }
}
