/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import type { Supplier } from './supplier';

export class SupplierCriteria extends PetshopCriteria<Supplier> {
  readonly #supplierId = this.comparable<number>('supplierId');
  readonly #name = this.text('name');
  readonly #cnpj = this.text('cnpj');
  supplierId() {
    return this.#supplierId;
  }
  name() {
    return this.#name;
  }
  cnpj() {
    return this.#cnpj;
  }
}
