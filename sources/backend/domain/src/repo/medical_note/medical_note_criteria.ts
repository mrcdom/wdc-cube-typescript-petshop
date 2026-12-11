/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';

export class MedicalNoteCriteria extends PetshopCriteria {
  readonly #noteId = this.comparable<number>('noteId');
  readonly #petId = this.comparable<number>('petId');
  readonly #vetId = this.comparable<number>('vetId');
  readonly #date = this.comparable<string>('date');
  noteId() {
    return this.#noteId;
  }
  petId() {
    return this.#petId;
  }
  vetId() {
    return this.#vetId;
  }
  date() {
    return this.#date;
  }
}
