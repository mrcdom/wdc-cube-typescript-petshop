/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import type { Unit } from './unit';

export class UnitCriteria extends PetshopCriteria<Unit> {
  readonly #unitId = this.comparable<number>('unitId');
  unitId() {
    return this.#unitId;
  }
}
