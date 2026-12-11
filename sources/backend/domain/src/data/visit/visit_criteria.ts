/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { VisitStatus } from 'petshop-shared-api';
import { PetshopCriteria } from '../petshop_criteria';

export class VisitCriteria extends PetshopCriteria {
  readonly #visitId = this.comparable<number>('visitId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #petId = this.comparable<number>('petId');
  readonly #professionalId = this.comparable<number>('professionalId');
  readonly #status = this.comparable<VisitStatus>('status');
  /** Início, `AAAA-MM-DDTHH:MM` (texto: compara como data). */
  readonly #start = this.comparable<string>('start');
  visitId() {
    return this.#visitId;
  }
  unitId() {
    return this.#unitId;
  }
  petId() {
    return this.#petId;
  }
  professionalId() {
    return this.#professionalId;
  }
  status() {
    return this.#status;
  }
  start() {
    return this.#start;
  }
}
