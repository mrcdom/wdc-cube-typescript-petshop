/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import type { Pet } from 'petshop-shared-api';
import type { PetCriteria } from './pet_criteria';
import type { SequencedRepository } from '../sequenced_repository';

export type PetRepository = SequencedRepository<Pet, PetCriteria>;
