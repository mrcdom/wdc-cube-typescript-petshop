/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import type { Species } from 'petshop-shared-api';
import type { PetshopRepository } from '../petshop_repository';
import type { SpeciesCriteria } from './species_criteria';

/** Espécies: chave textual (`cao`, `gato`...). */
export type SpeciesRepository = PetshopRepository<Species, SpeciesCriteria, string>;
