/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Species } from 'petshop-shared-api';
import type { PetshopRepository } from '../petshop_repository';
import type { SpeciesCriteria } from './species_criteria';

/** Species: text key (`dog`, `cat`...). */
export type SpeciesRepository = PetshopRepository<Species, SpeciesCriteria, string>;
