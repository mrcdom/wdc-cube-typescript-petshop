/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Breed } from 'petshop-shared-api';
import type { BreedCriteria } from './breed_criteria';
import type { SequencedRepository } from '../sequenced_repository';

export type BreedRepository = SequencedRepository<Breed, BreedCriteria>;
