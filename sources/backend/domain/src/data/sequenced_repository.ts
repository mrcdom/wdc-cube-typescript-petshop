/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Criteria } from 'wdc-framework-domain';
import type { PetshopRepository } from './petshop_repository';

/** Repository with a generated numeric key (the table's sequence). */
export interface SequencedRepository<E extends { id: number }, C extends Criteria> extends PetshopRepository<E, C, number> {
  /** Inserts with the sequence's next id; returns the entity as the context sees it. */
  create(fields: Omit<E, 'id'>): Promise<E>;
}
