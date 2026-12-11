/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import type { Service } from './service';

export class ServiceCriteria extends PetshopCriteria<Service> {
  readonly #serviceId = this.comparable<number>('serviceId');
  readonly #category = this.comparable<string>('category');
  serviceId() {
    return this.#serviceId;
  }
  category() {
    return this.#category;
  }
}
