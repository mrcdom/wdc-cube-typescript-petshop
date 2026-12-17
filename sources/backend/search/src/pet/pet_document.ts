/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { AnimalSize } from 'petshop-shared-api';

/**
 * A pet as the index stores it (one document per pet, the `pets` index), written from SQL in the three languages
 * (`PetIndexer`): what the list searches, filters and orders by. The species' and the breed's names in each language
 * are read with the fallbacks applied; each text's sort key (`sortKey`) and search text (`Words.fold`) are kept beside
 * it, absent where the text is empty. Each language reads it through its own mapping (`PetEntry`); the rest of the
 * list's row is read by key from SQL.
 */
export interface PetDocument {
  id?: number;
  name?: string;
  size?: AnimalSize;
  /** The size's position in `SIZES` (the list orders by it). */
  sizeRank?: number;
  sex?: 'M' | 'F';
  /** `YYYY-MM-DD`; absent when unknown. */
  birth?: string;
  customerId?: number;
  customerName?: string;
  speciesId?: string;
  breedId?: number;

  speciesNameEn?: string;
  speciesNamePt?: string;
  speciesNameIt?: string;
  breedNameEn?: string;
  breedNamePt?: string;
  breedNameIt?: string;

  nameSort?: string;
  customerSort?: string;
  speciesSortEn?: string;
  speciesSortPt?: string;
  speciesSortIt?: string;
  breedSortEn?: string;
  breedSortPt?: string;
  breedSortIt?: string;

  nameSearch?: string;
  customerSearch?: string;
  speciesSearchEn?: string;
  speciesSearchPt?: string;
  speciesSearchIt?: string;
  breedSearchEn?: string;
  breedSearchPt?: string;
  breedSearchIt?: string;
}
