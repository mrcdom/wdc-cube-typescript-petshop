/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Assembly of the pet card: the display (species, breed, sex, age, size) in a single place (rule 13).
 */
import type { Scope } from 'wdc-cube';
import { PetCardScope } from './pet-card.scope';
import { ageLabel, SEX_LABELS, SIZE_LABELS, speciesLabel, srdLabel } from './pet-vocabulary';
import { apiUrl } from '../../../../infra/index';
import type { PetRow } from 'petshop-shared-api';

/**
 * Fills the card (reused, if any) with ALL the fields (rule 16). The open action is
 * bound only on the new card: the identity is the pet id, and the reused card is for the same pet.
 */
export function petCardOf(
  row: PetRow,
  reuse: PetCardScope | undefined,
  owner: { update: (scope?: Scope) => void },
  open: (row: PetRow) => () => Promise<void>,
  today?: string,
): PetCardScope {
  const card = reuse ?? new PetCardScope();
  card.identity = row.id;
  card.name = row.name;
  card.speciesId = row.speciesId;
  card.kindLabel = [row.speciesName || speciesLabel(row.speciesId), row.breedName || srdLabel()].join(' · ');
  card.detailLabel = `${SEX_LABELS[row.sex]} · ${ageLabel(row.birth, today)}`;
  card.size = row.size;
  card.sizeLabel = SIZE_LABELS[row.size];
  card.customerName = row.customerName;
  card.photoUrl = apiUrl(row.photoUrl);
  card.neutered = row.neutered;
  if (!reuse) {
    card.onOpen = open(row);
    card.update = owner.update;
  }
  return card;
}
