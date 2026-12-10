/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import type { Breed } from 'petshop-shared-api';
import type { BreedCriteria } from './breed_criteria';
import type { SequencedRepository } from '../sequenced_repository';

export type BreedRepository = SequencedRepository<Breed, BreedCriteria>;
