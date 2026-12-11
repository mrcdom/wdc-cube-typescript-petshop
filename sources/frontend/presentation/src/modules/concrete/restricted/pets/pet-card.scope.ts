/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Card of a pet (pet list and the pets tab of the customer record).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import type { AnimalSize } from '../../../../domain/index';

/** Card of a pet, reused by identity across loads (rule 16). */
@Observable
export class PetCardScope extends Scope {
  @observe() name = '';
  @observe() speciesId = '';
  /** "Cão · Labrador". */
  @observe() kindLabel = '';
  /** "Macho · 3 anos". */
  @observe() detailLabel = '';
  @observe() size: AnimalSize = 'M';
  @observe() sizeLabel = '';
  @observe() customerName = '';
  /** Absolute address of the main photo (or of the generated portrait). */
  @observe() photoUrl = '';
  @observe() neutered = false;

  /** Opens the pet record. */
  onOpen = Scope.ASYNC_ACTION;
}
