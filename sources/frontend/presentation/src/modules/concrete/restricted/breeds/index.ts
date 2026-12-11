/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Superfície pública da área `breeds` (subcaminho do pacote).
 */
export type { BreedRow, SpeciesRow } from 'petshop-shared-api';
export type { Taxonomy } from './breeds.presenter';
export { BreedsKeys } from './breeds.key';
export { BreedsPresenter } from './breeds.presenter';
export { BreedsScope, type FactRow, type TaxonNode } from './breeds.scope';
