/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { AnimalSize } from 'petshop-shared-api';

/**
 * A pet document as one language reads it (`petEntries(language)`): the species' and the breed's texts of that
 * language under their plain names, as SQL reads the translated columns in the request's language.
 */
export interface PetEntry {
  id?: number;
  name?: string;
  size?: AnimalSize;
  sizeRank?: number;
  sex?: 'M' | 'F';
  birth?: string;
  customerId?: number;
  customerName?: string;
  speciesId?: string;
  breedId?: number;
  speciesName?: string;
  breedName?: string;
  nameSort?: string;
  customerSort?: string;
  speciesSort?: string;
  breedSort?: string;
  nameSearch?: string;
  customerSearch?: string;
  speciesSearch?: string;
  breedSearch?: string;
}
