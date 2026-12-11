/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';

export class CategoryCriteria extends PetshopCriteria {
  readonly #categoryId = this.comparable<number>('categoryId');
  readonly #parentId = this.comparable<number>('parentId');
  categoryId() {
    return this.#categoryId;
  }
  parentId() {
    return this.#parentId;
  }
}
