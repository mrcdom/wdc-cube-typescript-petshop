/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { CountGroup } from '../count_each';
import type { PetCriteria } from './pet_criteria';

/**
 * One count of the list's panel under the panel's criteria (`PetListRepository.panelOf`): the count of each case, as
 * `countEach` reads it, the cases the values of the field `group` names.
 */
export interface PetPanelCount {
  readonly cases: { readonly [key: string]: PetCriteria };
  readonly group: CountGroup;
}
