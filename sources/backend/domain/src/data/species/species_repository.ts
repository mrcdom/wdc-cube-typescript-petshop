/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Species } from 'petshop-shared-api';
import type { PetshopRepository } from '../petshop_repository';
import type { SpeciesCriteria } from './species_criteria';

/** Espécies: chave textual (`dog`, `cat`...). */
export type SpeciesRepository = PetshopRepository<Species, SpeciesCriteria, string>;
