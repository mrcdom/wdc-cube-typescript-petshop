/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { VisitStatus } from 'petshop-shared-api';
import { PetshopCriteria } from '../petshop_criteria';
import type { Visit } from './visit';

/** The provisioned orderings (`withOrderBy`); each breaks ties by the key. */
export const VisitOrderBy = {
  /** By start, then by professional (the schedule's order). */
  BY_START: 'BY_START',
} as const;

export class VisitCriteria extends PetshopCriteria<Visit> {
  readonly #visitId = this.comparable<number>('visitId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #petId = this.comparable<number>('petId');
  readonly #professionalId = this.comparable<number>('professionalId');
  readonly #status = this.comparable<VisitStatus>('status');
  /** Start, `YYYY-MM-DDTHH:MM` (text: compares as a date). */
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
