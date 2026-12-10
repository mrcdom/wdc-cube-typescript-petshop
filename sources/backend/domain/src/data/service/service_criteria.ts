/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';

export class ServiceCriteria extends PetshopCriteria {
  readonly #serviceId = this.comparable<number>('serviceId');
  readonly #category = this.comparable<string>('category');
  serviceId() {
    return this.#serviceId;
  }
  category() {
    return this.#category;
  }
}
