/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';

export class UnitCriteria extends PetshopCriteria {
  readonly #unitId = this.comparable<number>('unitId');
  unitId() {
    return this.#unitId;
  }
}
