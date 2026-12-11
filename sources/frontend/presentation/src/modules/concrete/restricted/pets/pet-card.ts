/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Montagem do cartão do pet: a leitura (espécie, raça, sexo, idade, porte) num lugar só (regra 13).
 */
import type { Scope } from 'wdc-cube';
import { PetCardScope } from './pet-card.scope';
import { ageLabel, SEX_LABELS, SIZE_LABELS, speciesLabel, srdLabel } from './pet-vocabulary';
import { apiUrl } from '../../../../infra/index';
import type { PetRow } from 'petshop-shared-api';

/**
 * Preenche o cartão (reaproveitado, se houver) com TODOS os campos (regra 16). A ação de abrir é
 * ligada só no cartão novo: a identidade é o id do pet, e o cartão reaproveitado é do mesmo pet.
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
